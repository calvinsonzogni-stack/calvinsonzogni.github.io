/**
 * Serveur : prompts, appel au modèle (avec un faux client SDK) et API HTTP.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Anthropic from '@anthropic-ai/sdk';
import { getCharacter, getScenario, getSituation } from '../../data/index.js';
import { buildCharacterMessages, buildCharacterSystemPrompt, historyWindow, HISTORY_MAX, OPENING_CUE, RESUMED_CUE } from '../../server/prompts/character.js';
import { buildAnalysisSystemPrompt, buildAnalysisUserMessage } from '../../server/prompts/analysis.js';
import { createClaude, UpstreamError } from '../../server/claude.js';
import { createHandler } from '../../server/handler.js';
import { readConfig } from '../../server/config.js';
import { ANALYSIS_SCHEMA, REPLY_SCHEMA } from '../../server/schemas.js';

const anna = getCharacter('anna');
const cafe = getScenario('cafe');
const situation = getSituation('cafe', 'shared-table');

/* ——— Prompts ——————————————————————————————————————————————————————— */

test('prompt du personnage : identité, situation, niveau et règle « jamais professeur »', () => {
  const prompt = buildCharacterSystemPrompt({ character: anna, scenario: cafe, situation, level: 'A1', learner: { gender: 'f' } });
  assert.match(prompt, /You are Anna, a real person living in Heidelberg/);
  assert.match(prompt, /Language level A1/);
  assert.match(prompt, /Never correct the other person/);
  assert.match(prompt, /never comment on or praise their German/);
  assert.match(prompt, /Heidelberg/);
  assert.match(prompt, /feminine agreement/);
  assert.doesNotMatch(prompt, /\{(name|city|home|workplace)\}/);
});

test('prompt du personnage : vouvoiement pour Günter, tutoiement au travail', () => {
  const guenter = getCharacter('guenter');
  const train = getScenario('train');
  assert.match(buildCharacterSystemPrompt({ character: guenter, scenario: train, situation: train.situations[0], level: 'A2' }), /"Sie"/);
  const jonas = getCharacter('jonas');
  const work = getScenario('work');
  assert.match(buildCharacterSystemPrompt({ character: jonas, scenario: work, situation: work.situations[0], level: 'A2' }), /carpentry workshop/);
});

test('messages du personnage : ouverture, alternance, cache et note de mémoire', () => {
  const opening = buildCharacterMessages({ character: anna, level: 'A1', messages: [] });
  assert.equal(opening[0].role, 'user');
  assert.equal(opening[0].content[0].text, OPENING_CUE);
  assert.equal(opening.at(-1).role, 'system');

  const messages = buildCharacterMessages({
    character: anna,
    level: 'A1',
    memory: ['Tu viens de France'],
    messages: [
      { role: 'character', text: 'Hey!' },
      { role: 'character', text: 'Bist du neu hier?' },
      { role: 'user', text: 'Ja.' },
      { role: 'user', text: 'Ich komme aus Frankreich.' },
    ],
  });
  assert.deepEqual(messages.map((message) => message.role), ['user', 'assistant', 'user', 'system']);
  assert.equal(messages[1].content[0].text, 'Hey!\nBist du neu hier?');
  assert.equal(messages[2].content[0].text, 'Ja.\nIch komme aus Frankreich.');
  assert.deepEqual(messages[2].content[0].cache_control, { type: 'ephemeral' });
  assert.equal(messages[1].content[0].cache_control, undefined);
  assert.match(messages[3].content, /Tu viens de France/);
  assert.match(messages[3].content, /never correct or teach/);
});

test('fenêtre d’historique : coupe par paliers stables et commence par le personnage', () => {
  const make = (count) => Array.from({ length: count }, (_, i) => ({ role: i % 2 ? 'user' : 'character', text: `m${i}` }));
  assert.equal(historyWindow(make(HISTORY_MAX)).truncated, false);
  const a = historyWindow(make(HISTORY_MAX + 1));
  const b = historyWindow(make(HISTORY_MAX + 15));
  assert.equal(a.truncated, true);
  assert.equal(a.messages[0].text, b.messages[0].text, 'même début pendant tout un palier');
  assert.equal(a.messages[0].role, 'character');
  const long = buildCharacterMessages({ character: anna, level: 'B1', messages: make(HISTORY_MAX + 2) });
  assert.equal(long[0].content[0].text, RESUMED_CUE);
});

test('prompt d’analyse : catégories, faits connus et message d’ouverture', () => {
  const system = buildAnalysisSystemPrompt({ character: anna, level: 'A2' });
  assert.match(system, /preposition/);
  assert.match(system, /Chat style is NOT an error/);
  const opening = buildAnalysisUserMessage({ character: anna, context: [], userText: '', replyTexts: ['Hallo!'], knownFacts: [] });
  assert.match(opening, /opening/);
  const exchange = buildAnalysisUserMessage({ character: anna, context: [{ role: 'character', text: 'Woher kommst du?' }], userText: 'Ich komme von Frankreich.', replyTexts: ['Cool!'], knownFacts: ['Tu as 25 ans'] });
  assert.match(exchange, /<learner_message>\nIch komme von Frankreich\.\n<\/learner_message>/);
  assert.match(exchange, /Anna: Woher kommst du\?/);
  assert.match(exchange, /Tu as 25 ans/);
});

test('schémas JSON compatibles avec les sorties structurées (objets fermés)', () => {
  const check = (schema) => {
    if (schema.type === 'object') {
      assert.equal(schema.additionalProperties, false);
      assert.deepEqual(schema.required.sort(), Object.keys(schema.properties).sort());
      Object.values(schema.properties).forEach(check);
    }
    if (schema.type === 'array') check(schema.items);
  };
  check(REPLY_SCHEMA);
  check(ANALYSIS_SCHEMA);
});

/* ——— Appel au modèle ——————————————————————————————————————————————— */

function fakeSdk(response) {
  const calls = [];
  return {
    calls,
    beta: {
      messages: {
        create: async (params) => {
          calls.push(params);
          if (response instanceof Error) throw response;
          return response;
        },
      },
    },
  };
}

const textResponse = (data, stop = 'end_turn') => ({ stop_reason: stop, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(data) }] });
const OPTIONS = { chatModel: 'claude-opus-5-5', analysisModel: 'claude-opus-5-5', chatEffort: 'low', analysisEffort: 'medium' };
const REPLY_REQUEST = { character: anna, scenario: cafe, situation, level: 'A1', messages: [], memory: [], learner: {} };

test('réponse : paramètres envoyés au SDK et réponse normalisée', async () => {
  const sdk = fakeSdk(textResponse({ messages: [{ de: 'Hallo!', fr: 'Salut !' }], leaving: false }));
  const claude = createClaude({ ...OPTIONS, client: sdk });
  const reply = await claude.reply(REPLY_REQUEST);
  assert.deepEqual(reply, { messages: [{ de: 'Hallo!', fr: 'Salut !' }], leaving: false });
  const [params] = sdk.calls;
  assert.equal(params.model, 'claude-opus-5-5');
  assert.equal(params.fallbacks, 'default');
  assert.deepEqual(params.betas, ['server-side-fallback-2026-07-01']);
  assert.equal(params.output_config.effort, 'low');
  assert.equal(params.output_config.format.type, 'json_schema');
  assert.equal(params.thinking, undefined, 'la réflexion est réglée par l’effort, pas désactivée');
  assert.deepEqual(params.system[0].cache_control, { type: 'ephemeral' });
});

test('réponse : refus, coupure, JSON illisible et réponse vide deviennent des erreurs claires', async () => {
  const cases = [
    [{ stop_reason: 'refusal', content: [] }, 'refused'],
    [textResponse({ messages: [] }, 'max_tokens'), 'truncated'],
    [{ stop_reason: 'end_turn', content: [{ type: 'text', text: '{oops' }] }, 'invalid_output'],
    [textResponse({ messages: [], leaving: false }), 'empty_reply'],
  ];
  for (const [response, code] of cases) {
    const claude = createClaude({ ...OPTIONS, client: fakeSdk(response) });
    await assert.rejects(claude.reply(REPLY_REQUEST), (error) => error instanceof UpstreamError && error.code === code);
  }
});

test('erreurs du SDK traduites (limite de débit, connexion)', async () => {
  const rateLimit = new Anthropic.RateLimitError(429, { type: 'error' }, 'rate limited', new Headers());
  const claude = createClaude({ ...OPTIONS, client: fakeSdk(rateLimit) });
  await assert.rejects(claude.reply(REPLY_REQUEST), (error) => error.code === 'busy' && error.status === 503);
  const offline = createClaude({ ...OPTIONS, client: fakeSdk(new Anthropic.APIConnectionError({ message: 'down' })) });
  await assert.rejects(offline.reply(REPLY_REQUEST), (error) => error.code === 'upstream_unavailable');
});

/* ——— API HTTP ————————————————————————————————————————————————————— */

const BODY = { characterId: 'anna', scenarioId: 'cafe', situationId: 'shared-table', level: 'A1', messages: [] };

function post(handler, body, headers = {}, path = '/api/reply') {
  return handler(new Request(`http://app.test${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }), { clientIp: headers['x-ip'] ?? '1.2.3.4' });
}

function makeHandler(env = {}, claude = { reply: async () => ({ messages: [{ de: 'Hi', fr: 'Salut' }], leaving: false }), analyze: async () => ({ errors: [] }) }) {
  return createHandler({ config: readConfig({ ANTHROPIC_API_KEY: 'test', ...env }), claude, logger: { warn() {}, error() {} } });
}

test('API : santé, réponse et route inconnue', async () => {
  const handler = makeHandler();
  const health = await handler(new Request('http://app.test/api/health'));
  assert.deepEqual(await health.json(), { ok: true, ready: true, accessCodeRequired: false });
  const reply = await post(handler, BODY);
  assert.equal(reply.status, 200);
  assert.equal((await reply.json()).messages[0].de, 'Hi');
  assert.equal(reply.headers.get('cache-control'), 'no-store');
  assert.equal((await handler(new Request('http://app.test/api/nope'))).status, 404);
  assert.equal((await handler(new Request('http://app.test/api/reply'))).status, 405);
});

test('API : requêtes invalides → 400 avec message', async () => {
  const handler = makeHandler();
  assert.equal((await post(handler, '{oops')).status, 400);
  assert.equal((await post(handler, { ...BODY, characterId: 'x' })).status, 400);
  const response = await handler(new Request('http://app.test/api/reply', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' }));
  assert.equal(response.status, 400);
  assert.equal((await post(handler, { ...BODY, messages: [{ role: 'user', text: 'x'.repeat(130_000) }] })).status, 400);
});

test('API : origines autorisées (CORS)', async () => {
  const handler = makeHandler({ ALLOWED_ORIGINS: 'https://moi.github.io/' });
  assert.equal((await post(handler, BODY, { origin: 'https://evil.example' })).status, 403);
  const allowed = await post(handler, BODY, { origin: 'https://moi.github.io' });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://moi.github.io');
  assert.equal((await post(handler, BODY, { origin: 'http://app.test' })).status, 200, 'même origine toujours autorisée');
  const preflight = await handler(new Request('http://app.test/api/reply', { method: 'OPTIONS', headers: { origin: 'https://moi.github.io' } }));
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get('access-control-allow-headers'), /X-Access-Code/);
});

test('API : code d’accès', async () => {
  const handler = makeHandler({ ACCESS_CODE: 'sesam' });
  assert.equal((await post(handler, BODY)).status, 401);
  assert.equal((await post(handler, BODY, { 'x-access-code': 'falsch' })).status, 401);
  assert.equal((await post(handler, BODY, { 'x-access-code': 'sesam' })).status, 200);
  assert.equal((await (await handler(new Request('http://app.test/api/health'))).json()).accessCodeRequired, true);
});

test('API : limite de requêtes par client', async () => {
  const handler = makeHandler({ RATE_LIMIT_PER_MINUTE: '2' });
  assert.equal((await post(handler, BODY, { 'x-ip': '9.9.9.9' })).status, 200);
  assert.equal((await post(handler, BODY, { 'x-ip': '9.9.9.9' })).status, 200);
  const limited = await post(handler, BODY, { 'x-ip': '9.9.9.9' });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal((await post(handler, BODY, { 'x-ip': '8.8.8.8' })).status, 200, 'les autres clients ne sont pas bloqués');
});

test('API : serveur sans clé et erreurs du modèle', async () => {
  const unconfigured = createHandler({ config: readConfig({}), claude: null, logger: { warn() {}, error() {} } });
  assert.equal((await (await unconfigured(new Request('http://app.test/api/health'))).json()).ready, false);
  assert.equal((await post(unconfigured, BODY)).status, 503);

  const failing = makeHandler({}, { reply: async () => { throw new UpstreamError('busy', 'Occupé', { status: 503 }); } });
  const response = await post(failing, BODY);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: { code: 'busy', message: 'Occupé' } });
});

test('configuration : valeurs par défaut et nettoyage', () => {
  const config = readConfig({ ANTHROPIC_API_KEY: ' key ', ALLOWED_ORIGINS: ' https://a.io/, ,https://b.io ', CHAT_EFFORT: 'turbo' });
  assert.equal(config.apiKey, 'key');
  assert.equal(config.chatModel, 'claude-opus-5-5');
  assert.equal(config.chatEffort, 'low');
  assert.equal(config.analysisEffort, 'medium');
  assert.deepEqual(config.allowedOrigins, ['https://a.io', 'https://b.io']);
  assert.equal(readConfig({}).apiKey, null);
});

/* ——— Adaptateur Netlify ——————————————————————————————————————————— */

test('Netlify : la fonction route /api/* vers la même API', async () => {
  const previous = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = 'sk-ant-test';
  try {
    const { default: handler, config } = await import('../../netlify/functions/api.mjs');
    assert.deepEqual(config, { path: '/api/*' });
    const health = await handler(new Request('https://sprich.netlify.app/api/health'), { ip: '203.0.113.7' });
    assert.deepEqual(await health.json(), { ok: true, ready: true, accessCodeRequired: false });
    const invalid = await handler(new Request('https://sprich.netlify.app/api/reply', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }), {});
    assert.equal(invalid.status, 400);
  } finally {
    if (previous === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = previous;
  }
});
