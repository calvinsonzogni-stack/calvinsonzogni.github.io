/**
 * Services : stockage local et moteur de conversation (avec une fausse API).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, DEFAULT_SETTINGS } from '../../js/services/store.js';
import { createChatEngine } from '../../js/services/chat.js';
import { createApi, ApiError } from '../../js/services/api.js';
import { MAX_ANALYSIS_ATTEMPTS } from '../../js/core/conversation.js';

function memoryStorage({ quota = Infinity } = {}) {
  const data = new Map();
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      if (value.length > quota) throw new DOMException('full', 'QuotaExceededError');
      data.set(key, String(value));
    },
    removeItem: (key) => data.delete(key),
  };
}

const FAST = { opening: 0, debounce: 5, betweenBubbles: 0, typingScale: 0, analysisRetry: 1 };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(condition, timeout = 1000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeout) throw new Error('délai dépassé');
    await wait(5);
  }
}

/* ——— Stockage ————————————————————————————————————————————————————— */

test('stockage : une clé par conversation, rechargement fidèle', () => {
  const storage = memoryStorage();
  const store = createStore({ storage });
  store.update((state) => {
    state.settings.level = 'B1';
  });
  store.addConversation({ id: 'c1', createdAt: 1, messages: [{ id: 'm', role: 'user', text: 'Hallo', at: 1 }] });
  store.flush();
  assert.ok(storage.data.has('sprich:v1:conversation:c1'));
  assert.equal(JSON.parse(storage.data.get('sprich:v1:conversations'))[0], 'c1');

  const reloaded = createStore({ storage });
  assert.equal(reloaded.state.settings.level, 'B1');
  assert.equal(reloaded.state.conversations.c1.messages[0].text, 'Hallo');
  assert.deepEqual(reloaded.state.conversations.c1.analyses, [], 'champs manquants complétés');

  reloaded.deleteConversation('c1');
  reloaded.flush();
  assert.ok(!storage.data.has('sprich:v1:conversation:c1'));
});

test('stockage : réglages invalides remplacés, données illisibles ignorées', () => {
  const storage = memoryStorage();
  storage.setItem('sprich:v1:settings', JSON.stringify({ level: 'Z9', speechRate: 3, theme: 'pink', autoTranslate: 'yes' }));
  storage.setItem('sprich:v1:vocabulary', '{cassé');
  const store = createStore({ storage });
  assert.equal(store.state.settings.level, DEFAULT_SETTINGS.level);
  assert.equal(store.state.settings.speechRate, 1);
  assert.equal(store.state.settings.theme, 'system');
  assert.equal(store.state.settings.autoTranslate, false);
  assert.deepEqual(store.state.vocabulary, {});
});

test('stockage : plein → erreur signalée une seule fois, l’app continue', () => {
  const errors = [];
  const store = createStore({ storage: memoryStorage({ quota: 400 }), onError: (error) => errors.push(error) });
  store.addConversation({ id: 'big', createdAt: 1, messages: [{ id: 'm', role: 'user', text: 'x'.repeat(1000), at: 1 }] });
  store.flush();
  store.flush();
  assert.equal(errors.length, 1);
  assert.equal(store.state.conversations.big.messages.length, 1);
});

test('stockage : export / import et sauvegardes refusées', () => {
  const store = createStore({ storage: memoryStorage() });
  store.addConversation({ id: 'c1', createdAt: 1, messages: [] });
  const backup = JSON.parse(JSON.stringify(store.exportData()));
  const other = createStore({ storage: memoryStorage() });
  other.importData(backup);
  assert.ok(other.state.conversations.c1);
  assert.throws(() => other.importData({ hello: 'world' }), /sauvegarde/);
});

test('stockage : sans localStorage, tout fonctionne en mémoire', () => {
  const store = createStore({ storage: null });
  store.addConversation({ id: 'c1', createdAt: 1, messages: [] });
  store.flush();
  assert.equal(store.persistent, false);
  assert.ok(store.state.conversations.c1);
});

/* ——— Moteur de conversation ——————————————————————————————————————— */

function fakeApi() {
  const calls = { reply: [], analyze: [] };
  let replyHandler = async (payload) => ({
    messages: payload.messages.length ? [{ de: 'Echt?', fr: 'Vraiment ?' }, { de: 'Erzähl!', fr: 'Raconte !' }] : [{ de: 'Hey!', fr: 'Salut !' }],
    leaving: false,
  });
  let analyzeHandler = async (payload) => ({
    errors: payload.userText ? [{ original: 'von', correction: 'aus', category: 'preposition', explanation: '', importance: 'high' }] : [],
    vocabulary: [{ de: 'Echt', fr: 'Vraiment', type: 'word', example: 'Echt?', exampleFr: '', forms: ['Echt'] }],
    facts: payload.userText ? ['Tu viens de France'] : [],
    estimatedLevel: payload.userText ? 'A2' : null,
  });
  return {
    calls,
    setReply(handler) {
      replyHandler = handler;
    },
    setAnalyze(handler) {
      analyzeHandler = handler;
    },
    reply: (payload, options) => {
      calls.reply.push(payload);
      return replyHandler(payload, options);
    },
    analyze: (payload) => {
      calls.analyze.push(payload);
      return analyzeHandler(payload);
    },
  };
}

function setup() {
  const store = createStore({ storage: null });
  const api = fakeApi();
  const chat = createChatEngine({ store, api, delays: FAST });
  return { store, api, chat };
}

test('moteur : ouverture, réponse en plusieurs bulles, analyse, mémoire et vocabulaire', async () => {
  const { store, api, chat } = setup();
  const id = chat.start({ characterId: 'anna', scenarioId: 'cafe', level: 'A1' });
  const conversation = () => store.state.conversations[id];
  await until(() => conversation().messages.length === 1);
  chat.send(id, '  Ich komme von Frankreich.  ');
  await until(() => conversation().messages.length === 4 && conversation().analyses.every((a) => a.status === 'done'));

  assert.deepEqual(conversation().messages.map((m) => [m.role, m.text]), [
    ['character', 'Hey!'], ['user', 'Ich komme von Frankreich.'], ['character', 'Echt?'], ['character', 'Erzähl!'],
  ]);
  assert.equal(conversation().messages[2].fr, 'Vraiment ?');
  assert.deepEqual(api.calls.reply[1].messages.at(-1), { role: 'user', text: 'Ich komme von Frankreich.' });
  assert.deepEqual(conversation().memory, ['Tu viens de France']);
  assert.equal(api.calls.reply.length, 2);
  assert.equal(api.calls.analyze.length, 2);
  assert.equal(api.calls.analyze[1].userText, 'Ich komme von Frankreich.');
  assert.ok(store.state.vocabulary.echt);
  assert.equal(chat.status(id).typing, false);
});

test('moteur : un nouveau message pendant la « réflexion » relance une seule réponse complète', async () => {
  const { store, api, chat } = setup();
  const id = chat.start({ characterId: 'anna', scenarioId: 'cafe', level: 'A1' });
  await until(() => store.state.conversations[id].messages.length === 1);
  await until(() => store.state.conversations[id].analyses.length === 1);

  let release;
  api.setReply((payload, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    release = () => resolve({ messages: [{ de: `Antwort auf ${payload.messages.filter((m) => m.role === 'user').length}`, fr: '' }], leaving: false });
  }));
  chat.send(id, 'Erste Nachricht');
  await until(() => api.calls.reply.length === 2);
  chat.send(id, 'Zweite Nachricht');
  await until(() => api.calls.reply.length === 3);
  release();
  await until(() => store.state.conversations[id].messages.length === 4);
  await wait(30);
  const texts = store.state.conversations[id].messages.map((m) => m.text);
  assert.deepEqual(texts, ['Hey!', 'Erste Nachricht', 'Zweite Nachricht', 'Antwort auf 2']);
  const last = store.state.conversations[id].analyses.at(-1);
  assert.equal(last.userMessageIds.length, 2, 'l’échange regroupe les deux messages');
});

test('moteur : erreur affichée puis nouvel essai réussi', async () => {
  const { store, api, chat } = setup();
  const statuses = [];
  chat.subscribe((conversationId, status) => statuses.push(status));
  api.setReply(async () => {
    throw new ApiError('busy', 'Occupé');
  });
  const id = chat.start({ characterId: 'lena', scenarioId: 'cafe', level: 'A1' });
  await until(() => chat.status(id).error);
  assert.equal(chat.status(id).error.code, 'busy');
  assert.equal(store.state.conversations[id].messages.length, 0);

  api.setReply(async () => ({ messages: [{ de: 'Servus!', fr: 'Salut !' }], leaving: false }));
  chat.retry(id);
  await until(() => store.state.conversations[id].messages.length === 1);
  assert.equal(chat.status(id).error, null);
  assert.ok(statuses.some((status) => status.typing));
});

test('moteur : analyse en échec réessayée, puis abandonnée après plusieurs essais', async () => {
  const { store, api, chat } = setup();
  let failures = 0;
  api.setAnalyze(async () => {
    failures += 1;
    throw new ApiError('busy', 'Occupé');
  });
  const id = chat.start({ characterId: 'anna', scenarioId: 'cafe', level: 'A1' });
  await until(() => failures === MAX_ANALYSIS_ATTEMPTS);
  await wait(30);
  const [analysis] = store.state.conversations[id].analyses;
  assert.equal(analysis.status, 'failed');
  assert.equal(failures, MAX_ANALYSIS_ATTEMPTS);

  api.setAnalyze(async () => ({ errors: [], vocabulary: [], facts: [], estimatedLevel: null }));
  chat.retryFailedAnalyses(id);
  await until(() => store.state.conversations[id].analyses[0].status === 'done');
});

test('moteur : fin de conversation, reprise et suppression', async () => {
  const { store, chat } = setup();
  const id = chat.start({ characterId: 'anna', scenarioId: 'bar', level: 'B1' });
  await until(() => store.state.conversations[id].messages.length === 1);
  chat.end(id);
  assert.equal(store.state.conversations[id].status, 'ended');
  chat.send(id, 'Noch eine Frage!');
  assert.equal(store.state.conversations[id].status, 'active', 'écrire reprend la conversation');
  chat.setLevel(id, 'A2');
  assert.equal(store.state.conversations[id].level, 'A2');
  chat.remove(id);
  assert.equal(store.state.conversations[id], undefined);
});

/* ——— Client HTTP ——————————————————————————————————————————————————— */

test('client API : code d’accès, erreurs du serveur et serveur absent', async () => {
  const requests = [];
  const fetchImpl = async (url, options) => {
    requests.push({ url, options });
    if (url.endsWith('/api/health')) return new Response('<html>404</html>', { status: 404 });
    return new Response(JSON.stringify({ error: { code: 'rate_limited', message: 'Pause' } }), { status: 429, headers: { 'retry-after': '12' } });
  };
  const api = createApi({ getBaseUrl: () => 'https://api.example/', getAccessCode: () => 'sesam', fetchImpl });
  await assert.rejects(api.reply({}), (error) => error.code === 'rate_limited' && error.retryAfter === 12 && error.retryable);
  assert.equal(requests[0].url, 'https://api.example/api/reply');
  assert.equal(requests[0].options.headers['X-Access-Code'], 'sesam');
  await assert.rejects(api.health(), (error) => error.code === 'no_server' && !error.retryable);

  const offline = createApi({ getBaseUrl: () => '', fetchImpl: async () => { throw new TypeError('Failed to fetch'); } });
  await assert.rejects(offline.analyze({}), (error) => error.code === 'unreachable' || error.code === 'offline');
});
