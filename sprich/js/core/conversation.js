/**
 * Modèle d'une conversation (logique pure, sans DOM ni réseau).
 *
 * Conversation :
 *   { id, characterId, scenarioId, situationId, level, mode: 'chosen' | 'random',
 *     status: 'active' | 'ended', createdAt, updatedAt, endedAt,
 *     messages: [Message], analyses: [Analysis], memory: [string], leaving }
 *
 * Message : { id, role: 'user' | 'character', text, fr?, at }
 *
 * Analysis (une par échange « messages de l'utilisateur → réponse ») :
 *   { id, userMessageIds, replyMessageIds, status: 'pending' | 'done' | 'failed',
 *     attempts, at, result?: { errors, vocabulary, facts, estimatedLevel } }
 */
import { LIMITS } from '../../shared/contract.js';
import { fillTemplate, getCharacter, getScenario, getSituation } from '../../data/index.js';
import { vocabularyKey } from './text.js';

/** Au-delà de cet écart, le temps entre deux messages ne compte pas comme du temps de conversation. */
export const MAX_ACTIVE_GAP_MS = 3 * 60_000;
/** Temps compté pour le premier message (lecture de la situation, première réponse). */
export const FIRST_MESSAGE_MS = 20_000;
export const MAX_ANALYSIS_ATTEMPTS = 3;

export function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createConversation({ characterId, scenarioId, situationId, level, mode = 'chosen', now = Date.now() }) {
  return {
    id: createId(),
    characterId,
    scenarioId,
    situationId,
    level,
    mode,
    status: 'active',
    createdAt: now,
    updatedAt: now,
    endedAt: null,
    messages: [],
    analyses: [],
    memory: [],
    leaving: false,
  };
}

export function addMessage(conversation, { role, text, fr = null, at = Date.now() }) {
  const message = { id: createId(), role, text, at };
  if (fr) message.fr = fr;
  conversation.messages.push(message);
  conversation.updatedAt = at;
  return message;
}

/** Contexte de la conversation : personnage, scénario, situation, texte de la scène. */
export function describe(conversation) {
  const character = getCharacter(conversation.characterId);
  const scenario = getScenario(conversation.scenarioId);
  const situation = getSituation(conversation.scenarioId, conversation.situationId);
  return {
    character,
    scenario,
    situation,
    scene: character && situation ? fillTemplate(situation.scene, character) : '',
  };
}

/**
 * Messages de l'utilisateur qui n'ont pas encore reçu de réponse. Chaque
 * réponse du personnage enregistre (dans son analyse) les messages auxquels
 * elle répond : un message envoyé pendant que le personnage tapait sa
 * deuxième bulle reste donc bien « en attente ».
 */
export function unansweredUserMessages(conversation) {
  const answered = new Set(conversation.analyses.flatMap((analysis) => analysis.userMessageIds));
  return conversation.messages.filter((message) => message.role === 'user' && !answered.has(message.id));
}

export function awaitsReply(conversation) {
  return conversation.messages.length === 0 || unansweredUserMessages(conversation).length > 0;
}

/**
 * Historique envoyé au serveur : les messages en attente de réponse sont
 * placés à la fin (le personnage les lit après avoir envoyé ses bulles).
 * Très longue conversation : on garde la fin, coupée par paliers de 100 (pour
 * que le début reste stable d'un tour à l'autre), en commençant par un message
 * du personnage.
 */
export function historyForApi(conversation) {
  const waiting = new Set(unansweredUserMessages(conversation).map((message) => message.id));
  const ordered = [
    ...conversation.messages.filter((message) => !waiting.has(message.id)),
    ...conversation.messages.filter((message) => waiting.has(message.id)),
  ];
  const all = ordered.map(({ role, text }) => ({ role, text: text.slice(0, LIMITS.maxTextLength) }));
  if (all.length <= LIMITS.maxMessages) return all;
  let start = Math.ceil((all.length - LIMITS.maxMessages + 100) / 100) * 100;
  while (start < all.length && all[start].role !== 'character') start += 1;
  return all.slice(start);
}

/** Temps de conversation : somme des écarts entre messages, plafonnés. */
export function activeDuration(conversation) {
  const { messages } = conversation;
  if (!messages.some((message) => message.role === 'user')) return 0;
  let total = FIRST_MESSAGE_MS;
  for (let i = 1; i < messages.length; i += 1) {
    total += Math.min(Math.max(messages[i].at - messages[i - 1].at, 0), MAX_ACTIVE_GAP_MS);
  }
  return total;
}

export function userMessages(conversation) {
  return conversation.messages.filter((message) => message.role === 'user');
}

export function isStarted(conversation) {
  return conversation.messages.some((message) => message.role === 'user');
}

/** Durée simulée de frappe d'une bulle, pour un rythme naturel. */
export function typingDuration(text) {
  return Math.min(Math.max(450 + text.length * 26, 900), 3200);
}

/* ——— Analyses —————————————————————————————————————————————————— */

export function createAnalysis(conversation, { userMessageIds, replyMessageIds, now = Date.now() }) {
  const analysis = { id: createId(), userMessageIds, replyMessageIds, status: 'pending', attempts: 0, at: now };
  conversation.analyses.push(analysis);
  return analysis;
}

/** Ajoute à la mémoire du personnage les faits nouveaux (sans doublon). */
export function mergeMemory(conversation, facts) {
  const known = new Set(conversation.memory.map(vocabularyKey));
  for (const fact of facts) {
    const key = vocabularyKey(fact);
    if (key && !known.has(key)) {
      conversation.memory.push(fact);
      known.add(key);
    }
  }
  conversation.memory = conversation.memory.slice(-LIMITS.maxMemoryFacts);
}

export function pendingAnalyses(conversation) {
  return conversation.analyses.filter((analysis) => analysis.status === 'pending'
    || (analysis.status === 'failed' && analysis.attempts < MAX_ANALYSIS_ATTEMPTS));
}

/**
 * Rattache chaque erreur d'une analyse au message de l'utilisateur qui la
 * contient (un échange peut regrouper plusieurs messages envoyés d'affilée) ;
 * à défaut, au dernier message de l'échange.
 */
function assignErrors(conversation, analysis) {
  const byMessage = new Map(analysis.userMessageIds.map((id) => [id, []]));
  const texts = analysis.userMessageIds.map((id) => [id, conversation.messages.find((m) => m.id === id)?.text.toLowerCase() ?? '']);
  for (const error of analysis.result?.errors ?? []) {
    const needle = error.original.toLowerCase().slice(0, 40);
    const owner = texts.find(([, text]) => text.includes(needle))?.[0] ?? analysis.userMessageIds.at(-1);
    byMessage.get(owner)?.push(error);
  }
  return byMessage;
}

/** Erreurs relevées dans un message précis de l'utilisateur. */
export function errorsForMessage(conversation, messageId) {
  const analysis = conversation.analyses.find((candidate) => candidate.status === 'done' && candidate.userMessageIds.includes(messageId));
  return analysis ? assignErrors(conversation, analysis).get(messageId) ?? [] : [];
}
