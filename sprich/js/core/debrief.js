/**
 * Bilan d'une conversation (« Deine Unterhaltung ») : ce que l'on peut retenir
 * et les erreurs importantes. Volontairement court : ce n'est pas un cours.
 */
import { activeDuration, pendingAnalyses, userMessages } from './conversation.js';
import { countWords, vocabularyKey } from './text.js';

const IMPORTANCE_ORDER = { high: 0, medium: 1, low: 2 };
const MAX_ITEMS = 8;
const MAX_ERRORS = 6;

export function buildDebrief(conversation, vocabulary) {
  const done = conversation.analyses.filter((analysis) => analysis.status === 'done');

  // Ce que l'on peut retenir : expressions d'abord, puis les mots, sans doublon.
  const seen = new Set();
  const items = [];
  for (const analysis of done) {
    for (const item of analysis.result.vocabulary) {
      const key = vocabularyKey(item.de);
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = vocabulary[key];
      items.push({ ...item, key, isNew: entry?.firstConversationId === conversation.id, favorite: Boolean(entry?.favorite) });
    }
  }
  items.sort((a, b) => (a.type === b.type ? 0 : a.type === 'expression' ? -1 : 1));

  // Erreurs : une seule fois chaque correction, les plus importantes d'abord.
  const corrections = new Set();
  const errors = [];
  for (const analysis of done) {
    for (const error of analysis.result.errors) {
      const key = vocabularyKey(error.correction);
      if (corrections.has(key)) continue;
      corrections.add(key);
      errors.push(error);
    }
  }
  errors.sort((a, b) => IMPORTANCE_ORDER[a.importance] - IMPORTANCE_ORDER[b.importance]);
  const important = errors.filter((error) => error.importance !== 'low');

  const written = userMessages(conversation);
  return {
    pending: pendingAnalyses(conversation).length,
    items: items.slice(0, MAX_ITEMS),
    newCount: items.filter((item) => item.isNew).length,
    expressionCount: items.filter((item) => item.type === 'expression').length,
    errors: important.slice(0, MAX_ERRORS),
    minorErrors: errors.filter((error) => error.importance === 'low'),
    hiddenErrors: Math.max(important.length - MAX_ERRORS, 0),
    facts: conversation.memory,
    stats: {
      duration: activeDuration(conversation),
      messages: written.length,
      words: written.reduce((sum, message) => sum + countWords(message.text), 0),
    },
  };
}
