/**
 * Vocabulaire personnel : mots et expressions rencontrés dans les conversations.
 *
 * Entrée : { key, de, fr, type: 'word' | 'expression', example, exampleFr, forms,
 *            occurrences: [{ conversationId, messageId, at }], firstSeenAt,
 *            lastSeenAt, firstConversationId, characterId, favorite }
 *
 * Une « occurrence » = un message du personnage où l'élément apparaît. Elles
 * sont dédoublonnées : rejouer une analyse ne fausse pas les compteurs.
 */
import { containsForm, vocabularyKey, withoutArticle } from './text.js';

function matchForms(entry) {
  return [...new Set([...entry.forms, withoutArticle(entry.de)].filter(Boolean))];
}

function addOccurrence(entry, { conversationId, messageId, at }) {
  if (entry.occurrences.some((occurrence) => occurrence.messageId === messageId)) return false;
  entry.occurrences.push({ conversationId, messageId, at });
  entry.lastSeenAt = Math.max(entry.lastSeenAt, at);
  return true;
}

/**
 * Intègre les éléments repérés par l'analyse d'une réponse du personnage.
 * `replyMessages` : les bulles de cette réponse (pour savoir où l'élément apparaît).
 */
export function mergeVocabulary(vocabulary, items, { conversationId, characterId, replyMessages, now = Date.now() }) {
  for (const item of items) {
    const key = vocabularyKey(item.de);
    if (!key) continue;
    let entry = vocabulary[key];
    if (!entry) {
      entry = {
        key,
        de: item.de,
        fr: item.fr,
        type: item.type,
        example: item.example,
        exampleFr: item.exampleFr,
        forms: [],
        occurrences: [],
        firstSeenAt: now,
        lastSeenAt: now,
        firstConversationId: conversationId,
        characterId,
        favorite: false,
      };
      vocabulary[key] = entry;
    }
    entry.forms = [...new Set([...entry.forms, ...item.forms])].slice(0, 12);
    const container = replyMessages.find((message) => item.forms.some((form) => containsForm(message.text, form))
      || containsForm(message.text, withoutArticle(item.de))) ?? replyMessages[0];
    if (container) addOccurrence(entry, { conversationId, messageId: container.id, at: container.at ?? now });
  }
}

/** Repère, dans un nouveau message du personnage, les éléments déjà connus. */
export function recordSightings(vocabulary, message, conversationId) {
  for (const entry of Object.values(vocabulary)) {
    if (matchForms(entry).some((form) => containsForm(message.text, form))) {
      addOccurrence(entry, { conversationId, messageId: message.id, at: message.at });
    }
  }
}

export function occurrenceCount(entry) {
  return Math.max(entry.occurrences.length, 1);
}

export const VOCABULARY_FILTERS = [
  { id: 'all', label: 'Tout' },
  { id: 'expression', label: 'Expressions' },
  { id: 'word', label: 'Mots' },
  { id: 'favorite', label: 'Favoris' },
];

export const VOCABULARY_SORTS = [
  { id: 'recent', label: 'Récents' },
  { id: 'frequent', label: 'Fréquents' },
  { id: 'alpha', label: 'A → Z' },
];

const collator = new Intl.Collator('de', { sensitivity: 'base' });

export function listVocabulary(vocabulary, { filter = 'all', sort = 'recent', query = '' } = {}) {
  const needle = query.trim().toLowerCase();
  const entries = Object.values(vocabulary).filter((entry) => {
    if (filter === 'favorite' && !entry.favorite) return false;
    if ((filter === 'word' || filter === 'expression') && entry.type !== filter) return false;
    if (needle && !`${entry.de} ${entry.fr}`.toLowerCase().includes(needle)) return false;
    return true;
  });
  const sorters = {
    recent: (a, b) => b.lastSeenAt - a.lastSeenAt,
    frequent: (a, b) => occurrenceCount(b) - occurrenceCount(a) || b.lastSeenAt - a.lastSeenAt,
    alpha: (a, b) => collator.compare(withoutArticle(a.de), withoutArticle(b.de)),
  };
  return entries.sort(sorters[sort] ?? sorters.recent);
}
