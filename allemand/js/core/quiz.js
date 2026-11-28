/**
 * Mini-contrôle : 10 questions construites à partir des 5 phrases de la session.
 *
 * - Vocabulaire : sens d'un mot (allemand → français, puis français → allemand) ;
 * - Verbes      : conjuguer un verbe de la session à une AUTRE personne que dans la phrase ;
 * - Grammaire   : question de compréhension sur un point de grammaire rencontré.
 *
 * Les notions les plus fragiles de l'utilisateur sont interrogées en priorité.
 * Les questions sont des objets sérialisables, sauvegardés avec la session.
 */
import {
  getSentence, getWord, getVerb, getGrammar, LEXICON, PERSONS, PERSON_INDEX, displayGerman,
} from '../../data/index.js';
import { normalizeGerman } from './text.js';
import { shuffle } from './random.js';

export const QUIZ_PLAN = { vocabulaire: 4, verbes: 3, grammaire: 3 };
const QUIZ_SIZE = Object.values(QUIZ_PLAN).reduce((a, b) => a + b, 0);

/** Natures de mots pertinentes pour une question de vocabulaire. */
const VOCAB_TYPES = new Set(['nom', 'verbe', 'adverbe', 'adjectif', 'expression', 'langue', 'interrogatif', 'nom propre']);

/** Fragilité d'une notion : 0 = jamais réussie, 1 = parfaitement maîtrisée, 0.5 = inconnue. */
function strength(progress, conceptId) {
  const recent = progress.concepts[conceptId]?.recent;
  if (!recent?.length) return 0.5;
  return recent.reduce((a, b) => a + b, 0) / recent.length;
}

/** Trie par fragilité croissante, avec un mélange pour départager les égalités. */
function byWeakness(ids, toConcept, progress, rng) {
  return shuffle(ids, rng).sort((a, b) => strength(progress, toConcept(a)) - strength(progress, toConcept(b)));
}

function unique(values) {
  return [...new Set(values)];
}

/* ——— Vocabulaire ————————————————————————————————————————————— */

function vocabularyQuestion(word, direction, rng) {
  const sameType = LEXICON.filter((w) => w.id !== word.id && w.type === word.type && w.fr !== word.fr);
  const fallback = LEXICON.filter((w) => w.id !== word.id && VOCAB_TYPES.has(w.type) && w.fr !== word.fr);
  const pool = sameType.length >= 3 ? sameType : [...sameType, ...fallback.filter((w) => !sameType.includes(w))];
  const distractors = shuffle(pool, rng).slice(0, 3);

  const germanToFrench = direction === 'de-fr';
  const shown = displayGerman(word);
  const prompt = germanToFrench
    ? (word.type === 'verbe' ? `Que signifie le verbe « ${shown} » ?` : `Que signifie « ${shown} » ?`)
    : `Comment dit-on « ${word.fr} » en allemand ?`;
  const toOption = (w) => (germanToFrench ? w.fr : displayGerman(w));
  const answer = toOption(word);

  return {
    category: 'vocabulaire',
    kind: 'choice',
    concept: `word:${word.id}`,
    prompt,
    speak: germanToFrench ? shown : null,
    options: shuffle([answer, ...distractors.map(toOption)], rng),
    optionsLang: germanToFrench ? 'fr' : 'de',
    answer,
    explain: `${shown} = ${word.fr}`,
  };
}

/* ——— Verbes —————————————————————————————————————————————————— */

function fillFrame(frame, subject) {
  return frame.replace('{S}', subject).replace('{s}', subject.toLowerCase());
}

/** Traduction du sujet utilisé dans les phrases à trous. */
const SUBJECT_FR = { ich: 'je', du: 'tu', er: 'il', wir: 'nous', ihr: 'vous', sie: 'ils / elles' };

function verbQuestion(verb, usedPersons, rng) {
  // On interroge de préférence une personne qui n'apparaissait pas dans les phrases.
  const allowed = verb.quiz.persons;
  const unseen = allowed.filter((p) => !usedPersons.has(PERSON_INDEX[p]));
  const choices = unseen.length ? unseen : allowed;
  const personId = choices[Math.floor(rng() * choices.length)];
  const index = PERSON_INDEX[personId];
  const subject = PERSONS[index].subject;
  const answer = verb.present[index];
  const [before, after] = fillFrame(verb.quiz.frame, subject).split('___').map((part) => part.trim());
  const accepted = verb.particle ? [answer, `${answer} ${verb.particle}`] : [answer];

  return {
    category: 'verbes',
    kind: 'input',
    concept: `verb:${verb.id}`,
    prompt: `Conjugue le verbe « ${verb.infinitive} » (${verb.fr}) :`,
    before,
    after,
    personLabel: `${subject.toLowerCase()} = ${SUBJECT_FR[personId]}`,
    answer,
    accepted,
    explain: `${verb.infinitive} avec « ${subject.toLowerCase()} » → ${answer}${verb.particle ? ` … ${verb.particle}` : ''}`,
  };
}

/* ——— Grammaire ———————————————————————————————————————————————— */

function grammarQuestion(point, itemIndex, rng) {
  const item = point.quiz[itemIndex];
  const answer = item.options[0];
  return {
    category: 'grammaire',
    kind: 'choice',
    concept: `grammar:${point.id}`,
    prompt: item.prompt,
    options: shuffle(item.options, rng),
    answer,
    explain: item.explain,
    topic: point.title,
  };
}

/* ——— Assemblage ——————————————————————————————————————————————— */

/** Alterne les catégories pour varier le rythme : V, Vb, G, V, Vb, G… */
function interleave(groups) {
  const result = [];
  const queues = groups.map((group) => [...group]);
  while (queues.some((queue) => queue.length)) {
    for (const queue of queues) if (queue.length) result.push(queue.shift());
  }
  return result;
}

export function buildQuiz({ sentenceIds, progress, rng = Math.random }) {
  const sentences = sentenceIds.map(getSentence).filter(Boolean);

  // Vocabulaire
  const wordIds = unique(sentences.flatMap((s) => s.words))
    .filter((id) => VOCAB_TYPES.has(getWord(id)?.type));
  const vocabulary = byWeakness(wordIds, (id) => `word:${id}`, progress, rng)
    .map((id, i) => vocabularyQuestion(getWord(id), i % 2 === 0 ? 'de-fr' : 'fr-de', rng));

  // Verbes (personnes déjà vues dans les phrases, pour interroger une forme nouvelle)
  const usedPersons = new Map();
  for (const sentence of sentences) {
    for (const { id, person } of sentence.verbs) {
      if (!usedPersons.has(id)) usedPersons.set(id, new Set());
      if (person !== null) usedPersons.get(id).add(person);
    }
  }
  const verbIds = byWeakness([...usedPersons.keys()], (id) => `verb:${id}`, progress, rng);
  const verbs = verbIds.map((id) => verbQuestion(getVerb(id), usedPersons.get(id), rng));

  // Grammaire : une question par point, puis une seconde question si besoin
  const grammarIds = byWeakness(unique(sentences.flatMap((s) => s.grammar)), (id) => `grammar:${id}`, progress, rng);
  const grammarFirst = [];
  const grammarExtra = [];
  for (const id of grammarIds) {
    const point = getGrammar(id);
    const order = shuffle(point.quiz.map((_, i) => i), rng);
    grammarFirst.push(grammarQuestion(point, order[0], rng));
    order.slice(1).forEach((i) => grammarExtra.push(grammarQuestion(point, i, rng)));
  }

  const take = (list, count) => list.splice(0, count);
  const groups = {
    vocabulaire: take(vocabulary, QUIZ_PLAN.vocabulaire),
    verbes: take(verbs, QUIZ_PLAN.verbes),
    grammaire: take(grammarFirst, QUIZ_PLAN.grammaire),
  };

  // Compléter si une catégorie manque de matière (ex. phrase sans verbe conjugué)
  const spare = [...grammarFirst, ...grammarExtra, ...vocabulary, ...verbs];
  let missing = QUIZ_SIZE - Object.values(groups).reduce((n, g) => n + g.length, 0);
  while (missing > 0 && spare.length) {
    const question = spare.shift();
    groups[question.category].push(question);
    missing -= 1;
  }

  return interleave([groups.vocabulaire, groups.verbes, groups.grammaire])
    .map((question, i) => ({ ...question, id: `q${i + 1}` }));
}

export function checkQuizAnswer(question, value) {
  if (question.kind === 'choice') return value === question.answer;
  const typed = normalizeGerman(value);
  return Boolean(typed) && question.accepted.some((form) => normalizeGerman(form) === typed);
}

/** Score global et par catégorie. */
export function scoreQuiz(questions, answers) {
  const byCategory = {};
  let score = 0;
  questions.forEach((question, i) => {
    const bucket = byCategory[question.category] ?? (byCategory[question.category] = { correct: 0, total: 0 });
    bucket.total += 1;
    if (answers[i]?.correct) {
      bucket.correct += 1;
      score += 1;
    }
  });
  return { score, total: questions.length, byCategory };
}
