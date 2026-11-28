/**
 * Niveaux de difficulté (CECRL).
 *
 * - `name`, `summary` : affichés dans l'interface (français).
 * - `guidance` : consignes envoyées au modèle pour régler la façon de parler
 *   du personnage (anglais : c'est la langue la plus fiable pour les consignes).
 */

export const LEVELS = [
  {
    id: 'A1',
    name: 'Débutant',
    summary: 'Phrases courtes, vocabulaire simple, rythme tranquille.',
    guidance: [
      'Very short sentences (about 3 to 8 words), one idea per sentence.',
      'Present tense almost only; Perfekt only with very common verbs (gemacht, gegessen, gewesen).',
      'Only very frequent everyday words. Avoid idioms and slang, except universal ones (Cool!, Super!, Na?, Echt?).',
      'Usually one bubble, two at most, 1 or 2 sentences in total.',
      'Ask simple questions that can be answered with a few words.',
    ].join(' '),
  },
  {
    id: 'A2',
    name: 'Élémentaire',
    summary: 'Phrases plus naturelles, quelques expressions courantes.',
    guidance: [
      'Short natural sentences (up to about 12 words).',
      'Present, Perfekt and modal verbs; simple connectors (und, aber, weil, dann).',
      'Common colloquial forms are fine (hab, gibt\'s, mal, nee) and a few frequent expressions (Keine Ahnung, Na klar, Kein Problem, Lust auf ...?).',
      'One or two bubbles, 1 to 3 sentences in total.',
    ].join(' '),
  },
  {
    id: 'B1',
    name: 'Intermédiaire',
    summary: 'Conversation normale, expressions familières, vocabulaire varié.',
    guidance: [
      'Normal relaxed conversational German, as you would really talk with someone new.',
      'Subordinate clauses, Präteritum of sein/haben/modals, varied vocabulary, colloquial expressions and the occasional idiom.',
      'One to three bubbles, usually under 40 words in total.',
    ].join(' '),
  },
  {
    id: 'B2',
    name: 'Avancé',
    summary: 'Presque comme entre natifs : idiomes, argot léger, réponses plus longues.',
    guidance: [
      'Fully natural native-speaker German: idioms, light slang that fits your personality, irony, cultural references.',
      'Sentence length varies naturally; you may sometimes write longer replies (up to about 70 words) when you are telling something.',
      'One to three bubbles.',
    ].join(' '),
  },
];

export const LEVEL_IDS = LEVELS.map((level) => level.id);
export const DEFAULT_LEVEL = 'A1';

export function getLevel(id) {
  return LEVELS.find((level) => level.id === id) ?? null;
}

/** Position d'un niveau (A1 = 0 … B2 = 3), ou -1 s'il est inconnu. */
export function levelIndex(id) {
  return LEVEL_IDS.indexOf(id);
}

/** Vrai si `level` est dans l'intervalle recommandé `[min, max]`. */
export function isLevelInRange(level, [min, max]) {
  const index = levelIndex(level);
  return index >= levelIndex(min) && index <= levelIndex(max);
}
