/**
 * Point d'entrée unique du contenu pédagogique.
 * L'application ne lit jamais les fichiers de données directement :
 * elle passe par ces fonctions, ce qui permet d'ajouter un niveau sans toucher à la logique.
 */
import { SENTENCES_A1 } from './sentences/a1.js';

export { LEVELS, DEFAULT_LEVEL, getLevel } from './levels.js';
export { SKILLS, QUIZ_CATEGORIES } from './skills.js';
export { LEXICON, THEMES, ARTICLES, getWord, displayGerman } from './lexicon.js';
export { VERBS, PERSONS, PERSON_INDEX, getVerb, displayForm } from './verbs.js';
export { GRAMMAR, getGrammar } from './grammar.js';

const SENTENCES_BY_LEVEL = {
  A1: SENTENCES_A1,
};

const SENTENCE_INDEX = new Map(
  Object.values(SENTENCES_BY_LEVEL).flat().map((sentence) => [sentence.id, sentence]),
);

export function getSentences(level) {
  return SENTENCES_BY_LEVEL[level] ?? [];
}

export function getSentence(id) {
  return SENTENCE_INDEX.get(id);
}

/** Rubriques de la bibliothèque de cours. */
export const LIBRARY_CATEGORIES = [
  { id: 'verbes', title: 'Les verbes', description: 'Conjugaison, terminaisons, exemples', icon: 'play' },
  { id: 'grammaire', title: 'La grammaire', description: 'Ordre des mots, négation, questions', icon: 'layers' },
  { id: 'vocabulaire', title: 'Le vocabulaire', description: 'Les mots du quotidien, par thème', icon: 'type' },
  { id: 'articles', title: 'Les articles', description: 'der, die, das, ein, kein…', icon: 'tag' },
  { id: 'pronoms', title: 'Les pronoms', description: 'ich, du, er, mein, Sie…', icon: 'users' },
  { id: 'prepositions', title: 'Les prépositions', description: 'zu, in, mit, um, aus…', icon: 'map-pin' },
];
