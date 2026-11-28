/**
 * Logique pure de l'application : conversations, vocabulaire, statistiques,
 * niveau estimé, bilan, rencontres aléatoires.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activeDuration, addMessage, awaitsReply, createAnalysis, createConversation, errorsForMessage,
  FIRST_MESSAGE_MS, historyForApi, MAX_ACTIVE_GAP_MS, mergeMemory, pendingAnalyses, unansweredUserMessages,
} from '../../js/core/conversation.js';
import { containsForm, tokenize, vocabularyKey, withoutArticle } from '../../js/core/text.js';
import { listVocabulary, mergeVocabulary, occurrenceCount, recordSightings } from '../../js/core/vocabulary.js';
import { computeStats, currentStreak, streakOf } from '../../js/core/stats.js';
import { estimateLevel, MIN_SAMPLES } from '../../js/core/level-estimate.js';
import { buildDebrief } from '../../js/core/debrief.js';
import { pickEncounter } from '../../js/core/encounter.js';
import { dayKey, formatDuration } from '../../js/core/dates.js';
import { getCharacter } from '../../data/index.js';

const T0 = new Date(2026, 10, 20, 18, 0).getTime();
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

function conversation(overrides = {}) {
  return { ...createConversation({ characterId: 'anna', scenarioId: 'cafe', situationId: 'shared-table', level: 'A1', now: T0 }), ...overrides };
}

function done(conversationValue, { userMessageIds = [], replyMessageIds = [], errors = [], vocabulary = [], facts = [], estimatedLevel = null, at = T0 }) {
  const analysis = createAnalysis(conversationValue, { userMessageIds, replyMessageIds, now: at });
  analysis.status = 'done';
  analysis.result = { errors, vocabulary, facts, estimatedLevel };
  return analysis;
}

/* ——— Texte ———————————————————————————————————————————————————————— */

test('texte : mots, clés et formes', () => {
  assert.deepEqual(tokenize('Hey :) Gibt’s hier 2 Brötchen? 😅'), ['hey', 'gibt’s', 'hier', 'brötchen']);
  assert.equal(vocabularyKey('  Keine   Ahnung! '), 'keine ahnung');
  assert.equal(withoutArticle('das Brötchen'), 'Brötchen');
  assert.ok(containsForm('Na, keine Ahnung!', 'Keine Ahnung'));
  assert.ok(!containsForm('Ahnungslos', 'Ahnung'), 'mot entier seulement');
  assert.ok(containsForm('Gehst du heute Abend aus?', 'gehst … aus'), 'verbe à particule');
  assert.ok(!containsForm('Gehst du heute? Ich gehe aus.', 'gehst … aus'), 'pas au-delà de la phrase');
});

/* ——— Conversation ——————————————————————————————————————————————— */

test('messages sans réponse : y compris ceux envoyés pendant la frappe du personnage', () => {
  const c = conversation();
  assert.ok(awaitsReply(c), 'conversation vide : le personnage parle en premier');
  const opening = addMessage(c, { role: 'character', text: 'Hey!', at: T0 });
  done(c, { replyMessageIds: [opening.id] });
  assert.ok(!awaitsReply(c));
  const first = addMessage(c, { role: 'user', text: 'Hallo', at: T0 + 1 });
  const bubble1 = addMessage(c, { role: 'character', text: 'Wie geht’s?', at: T0 + 2 });
  const late = addMessage(c, { role: 'user', text: 'Und dir?', at: T0 + 3 }); // envoyé entre deux bulles
  const bubble2 = addMessage(c, { role: 'character', text: 'Woher kommst du?', at: T0 + 4 });
  done(c, { userMessageIds: [first.id], replyMessageIds: [bubble1.id, bubble2.id] });
  assert.deepEqual(unansweredUserMessages(c).map((m) => m.id), [late.id]);
  assert.ok(awaitsReply(c));
  const history = historyForApi(c);
  assert.equal(history.at(-1).text, 'Und dir?', 'le message en attente est envoyé en dernier');
  assert.equal(history.length, 5);
});

test('temps de conversation : écarts plafonnés', () => {
  const c = conversation();
  addMessage(c, { role: 'character', text: 'Hey', at: T0 });
  assert.equal(activeDuration(c), 0, 'rien écrit : pas de temps compté');
  addMessage(c, { role: 'user', text: 'Hi', at: T0 + 2 * MINUTE });
  addMessage(c, { role: 'character', text: 'Na?', at: T0 + 2 * MINUTE + 5000 });
  addMessage(c, { role: 'user', text: 'Gut', at: T0 + 60 * MINUTE }); // pause d'une heure
  assert.equal(activeDuration(c), FIRST_MESSAGE_MS + 2 * MINUTE + 5000 + MAX_ACTIVE_GAP_MS);
});

test('mémoire : faits ajoutés sans doublon', () => {
  const c = conversation();
  mergeMemory(c, ['Tu viens de France', 'Tu habites à Nîmes']);
  mergeMemory(c, ['tu viens de France.', 'Tu as 25 ans']);
  assert.deepEqual(c.memory, ['Tu viens de France', 'Tu habites à Nîmes', 'Tu as 25 ans']);
});

test('erreurs rattachées au bon message d’un échange', () => {
  const c = conversation();
  const a = addMessage(c, { role: 'user', text: 'Ich komme von Frankreich.', at: T0 });
  const b = addMessage(c, { role: 'user', text: 'Ich habe gegangen nach Berlin.', at: T0 + 1 });
  const reply = addMessage(c, { role: 'character', text: 'Echt?', at: T0 + 2 });
  done(c, {
    userMessageIds: [a.id, b.id],
    replyMessageIds: [reply.id],
    errors: [
      { original: 'habe gegangen', correction: 'Ich bin nach Berlin gegangen.', category: 'auxiliary', importance: 'high', explanation: '' },
      { original: 'von Frankreich', correction: 'Ich komme aus Frankreich.', category: 'preposition', importance: 'high', explanation: '' },
    ],
  });
  assert.deepEqual(errorsForMessage(c, a.id).map((e) => e.category), ['preposition']);
  assert.deepEqual(errorsForMessage(c, b.id).map((e) => e.category), ['auxiliary']);
});

test('analyses à relancer : en attente, ou échouées avec des essais restants', () => {
  const c = conversation();
  const pending = createAnalysis(c, { userMessageIds: [], replyMessageIds: [] });
  const failedOnce = createAnalysis(c, { userMessageIds: [], replyMessageIds: [] });
  failedOnce.status = 'failed';
  failedOnce.attempts = 1;
  const exhausted = createAnalysis(c, { userMessageIds: [], replyMessageIds: [] });
  exhausted.status = 'failed';
  exhausted.attempts = 3;
  assert.deepEqual(pendingAnalyses(c).map((analysis) => analysis.id), [pending.id, failedOnce.id]);
});

/* ——— Vocabulaire ————————————————————————————————————————————————— */

test('vocabulaire : fusion idempotente, rencontres comptées une fois par message', () => {
  const vocabulary = {};
  const reply = { id: 'm1', text: 'Keine Ahnung, ehrlich!', at: T0 };
  const item = { de: 'Keine Ahnung', fr: 'Aucune idée', type: 'expression', example: 'Keine Ahnung, ehrlich!', exampleFr: '', forms: ['Keine Ahnung'] };
  mergeVocabulary(vocabulary, [item], { conversationId: 'c1', characterId: 'anna', replyMessages: [reply], now: T0 });
  mergeVocabulary(vocabulary, [item], { conversationId: 'c1', characterId: 'anna', replyMessages: [reply], now: T0 });
  const entry = vocabulary['keine ahnung'];
  assert.equal(occurrenceCount(entry), 1);
  assert.equal(entry.firstConversationId, 'c1');

  recordSightings(vocabulary, { id: 'm2', text: 'Ach, keine Ahnung.', at: T0 + DAY }, 'c2');
  recordSightings(vocabulary, { id: 'm2', text: 'Ach, keine Ahnung.', at: T0 + DAY }, 'c2');
  recordSightings(vocabulary, { id: 'm3', text: 'Ich habe Ahnung.', at: T0 + DAY }, 'c2');
  assert.equal(occurrenceCount(entry), 2);
  assert.equal(entry.lastSeenAt, T0 + DAY);
});

test('vocabulaire : filtres, recherche et tris', () => {
  const vocabulary = {};
  const reply = (id, text) => ({ id, text, at: T0 });
  mergeVocabulary(vocabulary, [{ de: 'das Brötchen', fr: 'le petit pain', type: 'word', example: '', exampleFr: '', forms: ['Brötchen'] }], { conversationId: 'c', characterId: 'anna', replyMessages: [reply('a', 'Ein Brötchen')], now: T0 });
  mergeVocabulary(vocabulary, [{ de: 'Na klar', fr: 'Bien sûr', type: 'expression', example: '', exampleFr: '', forms: ['Na klar'] }], { conversationId: 'c', characterId: 'anna', replyMessages: [reply('b', 'Na klar!')], now: T0 + 1 });
  vocabulary['na klar'].favorite = true;
  assert.deepEqual(listVocabulary(vocabulary).map((e) => e.de), ['Na klar', 'das Brötchen']);
  assert.deepEqual(listVocabulary(vocabulary, { sort: 'alpha' }).map((e) => e.de), ['das Brötchen', 'Na klar']);
  assert.deepEqual(listVocabulary(vocabulary, { filter: 'favorite' }).map((e) => e.de), ['Na klar']);
  assert.deepEqual(listVocabulary(vocabulary, { filter: 'word' }).map((e) => e.de), ['das Brötchen']);
  assert.deepEqual(listVocabulary(vocabulary, { query: 'pain' }).map((e) => e.de), ['das Brötchen']);
});

/* ——— Statistiques, niveau ———————————————————————————————————————— */

test('série : jours consécutifs, aujourd’hui ou hier', () => {
  const days = [T0, T0 - DAY, T0 - 2 * DAY, T0 - 4 * DAY].map(dayKey);
  assert.equal(currentStreak(days, T0), 3);
  assert.equal(currentStreak(days, T0 + DAY), 3, 'pas encore de message aujourd’hui : la série tient');
  assert.equal(currentStreak(days, T0 + 2 * DAY), 0);
});

test('statistiques calculées à partir des données', () => {
  const c = conversation();
  addMessage(c, { role: 'character', text: 'Hey! Bist du neu hier? Hey!', at: T0 });
  const u = addMessage(c, { role: 'user', text: 'Ja, ich bin neu.', at: T0 + MINUTE });
  done(c, { userMessageIds: [u.id], errors: [{ original: 'x', correction: 'y', category: 'preposition', importance: 'high', explanation: '' }] });
  const empty = conversation({ id: 'empty' });
  const stats = computeStats({ conversations: [c, empty], vocabulary: { 'na klar': { type: 'expression', firstSeenAt: T0 } }, now: T0 + 2 * MINUTE });
  assert.equal(stats.conversations, 1, 'une conversation sans message de l’utilisateur ne compte pas');
  assert.equal(stats.wordsEncountered, 5); // hey, bist, du, neu, hier : « hey » n'est compté qu'une fois
  assert.equal(stats.expressions, 1);
  assert.equal(stats.streak, 1);
  assert.equal(streakOf([c, empty], T0 + 2 * MINUTE), stats.streak, 'calcul rapide identique');
  assert.equal(stats.lastSevenDays.length, 7);
  assert.equal(stats.lastSevenDays.at(-1).messages, 1);
  assert.deepEqual(stats.focusAreas.map((area) => [area.category, area.count]), [['preposition', 1]]);
});

test('niveau estimé : progressif, et seulement après assez de messages', () => {
  const c = conversation();
  const add = (level, i) => done(c, { estimatedLevel: level, at: T0 + i });
  for (let i = 0; i < MIN_SAMPLES - 1; i += 1) add('A2', i);
  assert.equal(estimateLevel([c]).level, null);
  assert.equal(estimateLevel([c]).needed, 1);
  add('A2', 10);
  assert.equal(estimateLevel([c]).level, 'A2');
  add('B2', 11); // un seul très bon message ne fait pas changer de niveau
  const estimate = estimateLevel([c]);
  assert.equal(estimate.level, 'A2');
  assert.equal(estimate.next, 'B1');
  assert.ok(estimate.progress > 0 && estimate.progress < 1);
  for (let i = 0; i < 30; i += 1) add('B1', 20 + i);
  assert.equal(estimateLevel([c]).level, 'B1', 'mais une progression régulière, oui');
});

/* ——— Bilan, rencontres ———————————————————————————————————————————— */

test('bilan : expressions d’abord, erreurs importantes dédoublonnées', () => {
  const c = conversation();
  const reply = addMessage(c, { role: 'character', text: 'Keine Ahnung', at: T0 });
  const vocabulary = {};
  const items = [
    { de: 'der Kaffee', fr: 'le café', type: 'word', example: '', exampleFr: '', forms: [] },
    { de: 'Keine Ahnung', fr: 'Aucune idée', type: 'expression', example: '', exampleFr: '', forms: [] },
  ];
  mergeVocabulary(vocabulary, items, { conversationId: c.id, characterId: 'anna', replyMessages: [reply], now: T0 });
  const error = (importance, correction) => ({ original: 'x', correction, category: 'case', explanation: '', importance });
  done(c, { vocabulary: items, errors: [error('low', 'A'), error('medium', 'B'), error('high', 'C')] });
  done(c, { errors: [error('high', 'C')] });
  const debrief = buildDebrief(c, vocabulary);
  assert.deepEqual(debrief.items.map((item) => item.de), ['Keine Ahnung', 'der Kaffee']);
  assert.equal(debrief.newCount, 2);
  assert.deepEqual(debrief.errors.map((e) => e.correction), ['C', 'B']);
  assert.deepEqual(debrief.minorErrors.map((e) => e.correction), ['A']);
  assert.equal(debrief.pending, 0);
});

test('rencontre aléatoire : combinaison toujours valide, déterministe avec le même hasard', () => {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 300; i += 1) {
    const encounter = pickEncounter({ level: ['A1', 'A2', 'B1', 'B2'][i % 4], random });
    const character = getCharacter(encounter.characterId);
    assert.ok(character.scenarios.includes(encounter.scenarioId), JSON.stringify(encounter));
    assert.ok(encounter.situationId);
  }
  const fixed = () => 0.5;
  assert.deepEqual(pickEncounter({ level: 'A1', random: fixed }), pickEncounter({ level: 'A1', random: fixed }));
});

test('durées en français', () => {
  assert.equal(formatDuration(0), '0 min');
  assert.equal(formatDuration(30_000), '< 1 min');
  assert.equal(formatDuration(12 * MINUTE), '12 min');
  assert.equal(formatDuration(272 * MINUTE), '4 h 32');
  assert.equal(formatDuration(120 * MINUTE), '2 h');
});
