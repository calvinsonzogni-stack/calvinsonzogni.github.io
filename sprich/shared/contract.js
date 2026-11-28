/**
 * Contrat entre l'application et le serveur.
 *
 * Partagé par les deux côtés : le serveur valide les requêtes avec les
 * fonctions `parse…Request`, et les deux côtés nettoient les réponses du
 * modèle avec `normalize…` (le serveur avant d'envoyer, l'application par
 * précaution). Aucune dépendance au DOM ni à Node.
 *
 *   GET  /api/health   → { ok: true }
 *   POST /api/reply    → { messages: [{ de, fr }], leaving }
 *   POST /api/analyze  → { errors, vocabulary, facts, estimatedLevel }
 */
import {
  getCharacter, getScenario, getSituation, LEVEL_IDS,
  ERROR_CATEGORY_IDS, IMPORTANCE_LEVELS, VOCABULARY_TYPES, ESTIMATED_LEVELS,
} from '../data/index.js';

export const API_ROUTES = Object.freeze({
  health: '/api/health',
  reply: '/api/reply',
  analyze: '/api/analyze',
});

export const LIMITS = Object.freeze({
  maxBodyBytes: 120_000,
  maxMessages: 400,
  maxTextLength: 1200,
  maxMemoryFacts: 40,
  maxFactLength: 200,
  maxContextMessages: 8,
  maxReplyBubbles: 3,
  maxErrors: 6,
  maxVocabulary: 4,
  maxNewFacts: 5,
});

export const ROLES = Object.freeze(['user', 'character']);

/** Requête invalide : le serveur répond 400 avec ce message. */
export class ContractError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ContractError';
  }
}

/* ——— Utilitaires ——————————————————————————————————————————————— */

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

function requireText(value, field, maxLength = LIMITS.maxTextLength) {
  if (typeof value !== 'string') throw new ContractError(`${field} doit être un texte.`);
  if (value.length > maxLength) throw new ContractError(`${field} est trop long (${maxLength} caractères maximum).`);
  return cleanText(value, maxLength);
}

function requireLevel(value) {
  if (!LEVEL_IDS.includes(value)) throw new ContractError(`Niveau inconnu : ${value}`);
  return value;
}

function parseMessages(value, { field = 'messages', max = LIMITS.maxMessages } = {}) {
  if (!Array.isArray(value)) throw new ContractError(`${field} doit être une liste.`);
  if (value.length > max) throw new ContractError(`${field} : ${max} messages maximum.`);
  return value.map((message, index) => {
    if (!isObject(message) || !ROLES.includes(message.role)) {
      throw new ContractError(`${field}[${index}] : rôle invalide.`);
    }
    const text = requireText(message.text, `${field}[${index}].text`);
    if (!text) throw new ContractError(`${field}[${index}] est vide.`);
    return { role: message.role, text };
  });
}

function parseFacts(value, field) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new ContractError(`${field} doit être une liste.`);
  return value
    .slice(0, LIMITS.maxMemoryFacts)
    .map((fact) => cleanText(fact, LIMITS.maxFactLength))
    .filter(Boolean);
}

/* ——— Requêtes (validées par le serveur) ——————————————————————— */

/**
 * Réponse du personnage.
 * `messages` : toute la conversation (vide pour le premier message du personnage).
 */
export function parseReplyRequest(body) {
  if (!isObject(body)) throw new ContractError('Corps de requête invalide.');
  const character = getCharacter(body.characterId);
  if (!character) throw new ContractError('Personnage inconnu.');
  const scenario = getScenario(body.scenarioId);
  if (!scenario || !character.scenarios.includes(scenario.id)) throw new ContractError('Scénario inconnu pour ce personnage.');
  const situation = getSituation(scenario.id, body.situationId);
  if (!situation) throw new ContractError('Situation inconnue.');
  const messages = parseMessages(body.messages ?? []);
  if (messages.length && messages[messages.length - 1].role !== 'user') {
    throw new ContractError('Le dernier message doit venir de l’utilisateur.');
  }
  const gender = body.learner?.gender;
  return {
    character,
    scenario,
    situation,
    level: requireLevel(body.level),
    messages,
    memory: parseFacts(body.memory, 'memory'),
    learner: { gender: gender === 'f' || gender === 'm' ? gender : null },
  };
}

/**
 * Analyse discrète d'un échange : le(s) message(s) de l'utilisateur et la
 * réponse du personnage qui a suivi. `userText` est vide pour le premier
 * message du personnage (on n'analyse alors que le vocabulaire).
 */
export function parseAnalyzeRequest(body) {
  if (!isObject(body)) throw new ContractError('Corps de requête invalide.');
  const character = getCharacter(body.characterId);
  if (!character) throw new ContractError('Personnage inconnu.');
  const replyTexts = Array.isArray(body.replyTexts)
    ? body.replyTexts.slice(0, LIMITS.maxReplyBubbles).map((text, i) => requireText(text, `replyTexts[${i}]`)).filter(Boolean)
    : [];
  if (!replyTexts.length) throw new ContractError('replyTexts est vide.');
  return {
    character,
    level: requireLevel(body.level),
    context: parseMessages(body.context ?? [], { field: 'context', max: LIMITS.maxContextMessages }),
    userText: body.userText ? requireText(body.userText, 'userText', LIMITS.maxTextLength * 3) : '',
    replyTexts,
    knownFacts: parseFacts(body.knownFacts, 'knownFacts'),
  };
}

/* ——— Réponses du modèle (nettoyées des deux côtés) ———————————— */

export function normalizeReply(raw) {
  const messages = (Array.isArray(raw?.messages) ? raw.messages : [])
    .map((message) => ({ de: cleanText(message?.de, LIMITS.maxTextLength), fr: cleanText(message?.fr, LIMITS.maxTextLength) }))
    .filter((message) => message.de)
    .slice(0, LIMITS.maxReplyBubbles);
  return { messages, leaving: raw?.leaving === true };
}

const normalizeForCompare = (text) => text.toLowerCase().replace(/[.,!?;:…"'’«»\s]+/g, ' ').trim();

export function normalizeAnalysis(raw) {
  const errors = (Array.isArray(raw?.errors) ? raw.errors : [])
    .map((error) => ({
      original: cleanText(error?.original, 300),
      correction: cleanText(error?.correction, 300),
      category: ERROR_CATEGORY_IDS.includes(error?.category) ? error.category : 'phrasing',
      explanation: cleanText(error?.explanation, 400),
      importance: IMPORTANCE_LEVELS.includes(error?.importance) ? error.importance : 'medium',
    }))
    .filter((error) => error.original && error.correction && normalizeForCompare(error.original) !== normalizeForCompare(error.correction))
    .slice(0, LIMITS.maxErrors);

  const vocabulary = (Array.isArray(raw?.vocabulary) ? raw.vocabulary : [])
    .map((item) => ({
      de: cleanText(item?.de, 120),
      fr: cleanText(item?.fr, 160),
      type: VOCABULARY_TYPES.includes(item?.type) ? item.type : 'word',
      example: cleanText(item?.example, 300),
      exampleFr: cleanText(item?.exampleFr, 300),
      forms: (Array.isArray(item?.forms) ? item.forms : []).map((form) => cleanText(form, 80)).filter(Boolean).slice(0, 6),
    }))
    .filter((item) => item.de && item.fr)
    .slice(0, LIMITS.maxVocabulary);

  const facts = (Array.isArray(raw?.facts) ? raw.facts : [])
    .map((fact) => cleanText(fact, LIMITS.maxFactLength))
    .filter(Boolean)
    .slice(0, LIMITS.maxNewFacts);

  const estimatedLevel = ESTIMATED_LEVELS.includes(raw?.estimatedLevel) && raw.estimatedLevel !== 'unknown'
    ? raw.estimatedLevel
    : null;

  return { errors, vocabulary, facts, estimatedLevel };
}
