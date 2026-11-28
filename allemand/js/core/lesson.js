/**
 * Construction des cours.
 *
 * Le cours contextuel est généré à partir des éléments RÉELLEMENT présents
 * dans la phrase : son vocabulaire, ses verbes, ses points de grammaire.
 * Rien d'autre n'est affiché, pour que l'utilisateur retourne vite à sa phrase.
 */
import {
  getWord, getVerb, getGrammar, displayGerman, displayForm, PERSONS, LEXICON, THEMES, VERBS, GRAMMAR,
} from '../../data/index.js';
import { normalizeGerman } from './text.js';

const MAX_EXAMPLES = 4;

/** Tableau de conjugaison complet, avec la personne utilisée mise en évidence. */
export function conjugationTable(verb, highlight = null) {
  return PERSONS.map((person, i) => ({
    pronoun: person.de,
    form: displayForm(verb, i),
    highlight: i === highlight,
  }));
}

function uniqueExamples(examples, exclude) {
  const seen = new Set([normalizeGerman(exclude)]);
  return examples.filter((example) => {
    const key = normalizeGerman(example.de);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function buildSentenceLesson(sentence) {
  const vocabulary = sentence.words
    .map(getWord)
    .filter(Boolean)
    .map((word) => ({ id: word.id, de: displayGerman(word, { withPlural: true }), fr: word.fr }));

  const verbs = sentence.verbs.map(({ id, person }) => {
    const verb = getVerb(id);
    return {
      id: verb.id,
      infinitive: verb.infinitive,
      fr: verb.fr,
      kind: verb.kind,
      note: verb.note,
      // Un verbe à l'infinitif (après möchte…) n'a pas besoin de sa conjugaison complète.
      table: person === null ? null : conjugationTable(verb, person),
    };
  });

  const grammar = sentence.grammar.map(getGrammar).filter(Boolean);

  // Les exemples les plus proches de la phrase d'abord : ses verbes, puis sa règle principale.
  const examples = uniqueExamples([
    ...verbs.flatMap((verb) => getVerb(verb.id).examples.slice(0, 2)),
    ...(grammar[0]?.examples ?? []),
    ...grammar.slice(1).flatMap((point) => point.examples.slice(0, 1)),
  ], sentence.de).slice(0, MAX_EXAMPLES);

  return {
    title: sentence.title,
    subtitle: sentence.subtitle,
    sentence: sentence.de,
    note: sentence.note ?? null,
    vocabulary,
    verbs,
    grammar,
    examples,
  };
}

/* ——— Bibliothèque ————————————————————————————————————————————— */

export function grammarByCategory(category) {
  return Object.values(GRAMMAR).filter((point) => point.category === category);
}

export function verbList() {
  return Object.values(VERBS).sort((a, b) => a.infinitive.localeCompare(b.infinitive, 'de'));
}

export function vocabularyThemes() {
  return THEMES
    .map((theme) => ({ ...theme, words: LEXICON.filter((word) => word.theme === theme.id) }))
    .filter((theme) => theme.words.length > 0);
}

export function vocabularyTheme(themeId) {
  return vocabularyThemes().find((theme) => theme.id === themeId) ?? null;
}
