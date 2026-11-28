/**
 * Progression et mémoire des difficultés.
 *
 * Chaque notion (« word:gehen », « verb:gehen », « grammar:accusatif ») garde
 * ses derniers résultats. La maîtrise est calculée sur cette fenêtre récente :
 * elle remonte quand l'utilisateur progresse, au lieu de traîner ses erreurs passées.
 */
import { getWord, getGrammar, getVerb, displayGerman, LEXICON, SKILLS } from '../../data/index.js';
import { isSuccess } from './answer-checker.js';
import { toDayKey, shiftDayKey } from './dates.js';

export const RECENT_WINDOW = 5;

export function createProgress() {
  return {
    sentences: {},
    concepts: {},
    history: [],
    totals: { translations: 0, translationSuccesses: 0, quizAnswers: 0, quizCorrect: 0 },
    days: {},
  };
}

/* ——— Enregistrement ——————————————————————————————————————————— */

function touchDay(progress, now, { actions = 0, seconds = 0 } = {}) {
  const key = toDayKey(new Date(now));
  const day = progress.days[key] ?? (progress.days[key] = { actions: 0, seconds: 0 });
  day.actions += actions;
  day.seconds += seconds;
}

export function recordConcept(progress, conceptId, ok, now = Date.now()) {
  const concept = progress.concepts[conceptId]
    ?? (progress.concepts[conceptId] = { ok: 0, ko: 0, recent: [], last: 0 });
  if (ok) concept.ok += 1;
  else concept.ko += 1;
  concept.recent = [...concept.recent, ok ? 1 : 0].slice(-RECENT_WINDOW);
  concept.last = now;
}

/**
 * Déduit, à partir d'une correction, quelles notions sont acquises ou à revoir.
 * - segment trouvé → notions du segment réussies ; segment manquant → échouées ;
 * - mots hors segments (ich, und…) → réussis seulement si la phrase est réussie ;
 * - sens inversé (négation oubliée ou ajoutée) → la négation est à revoir.
 */
export function conceptOutcomes(sentence, result) {
  const outcomes = new Map();
  const set = (id, ok) => outcomes.set(id, outcomes.has(id) ? outcomes.get(id) && ok : ok);

  for (const chunk of result.chunks) {
    for (const concept of chunk.concepts) set(concept, chunk.status !== 'missing');
  }
  if (result.polarityMismatch && sentence.grammar.includes('negation')) set('grammar:negation', false);
  if (isSuccess(result.verdict)) {
    for (const wordId of sentence.words) {
      if (!outcomes.has(`word:${wordId}`)) set(`word:${wordId}`, true);
    }
  }
  return outcomes;
}

/** Enregistre la PREMIÈRE tentative sur une phrase (les nouvelles tentatives servent à apprendre). */
export function recordTranslation(progress, sentence, result, { usedLesson = false, now = Date.now() } = {}) {
  const success = isSuccess(result.verdict);
  const record = progress.sentences[sentence.id]
    ?? (progress.sentences[sentence.id] = { attempts: 0, successes: 0, lastVerdict: null, lastSeen: 0 });
  record.attempts += 1;
  if (success) record.successes += 1;
  record.lastVerdict = result.verdict;
  record.lastSeen = now;
  record.usedLesson = usedLesson;

  progress.totals.translations += 1;
  if (success) progress.totals.translationSuccesses += 1;

  for (const [conceptId, ok] of conceptOutcomes(sentence, result)) recordConcept(progress, conceptId, ok, now);
  touchDay(progress, now, { actions: 1 });
}

export function recordQuizAnswer(progress, question, correct, now = Date.now()) {
  progress.totals.quizAnswers += 1;
  if (correct) progress.totals.quizCorrect += 1;
  if (question.concept) recordConcept(progress, question.concept, correct, now);
  touchDay(progress, now, { actions: 1 });
}

export function recordSession(progress, entry) {
  progress.history.push(entry);
}

export function addPracticeTime(progress, seconds, now = Date.now()) {
  touchDay(progress, now, { seconds });
}

/* ——— Lecture ———————————————————————————————————————————————— */

export function conceptSkill(conceptId) {
  const [kind, id] = conceptId.split(':');
  if (kind === 'word') return 'vocabulaire';
  if (kind === 'verb') return 'conjugaison';
  return getGrammar(id)?.skill ?? 'expressions';
}

function accuracy(concept) {
  if (!concept.recent.length) return null;
  return concept.recent.reduce((sum, value) => sum + value, 0) / concept.recent.length;
}

/** Libellé lisible d'une notion, et lien vers le cours correspondant. */
export function describeConcept(conceptId) {
  const [kind, id] = conceptId.split(':');
  if (kind === 'word') {
    const word = getWord(id);
    if (!word) return null;
    return { label: `${displayGerman(word)} = ${word.fr}`, href: `#/cours/vocabulaire/${word.theme}` };
  }
  if (kind === 'verb') {
    const verb = getVerb(id);
    if (!verb) return null;
    return { label: `Conjugaison de ${verb.infinitive}`, href: `#/cours/verbes/${verb.id}` };
  }
  const point = getGrammar(id);
  if (!point) return null;
  return { label: point.title, href: `#/cours/${point.category}/${point.id}` };
}

/** Maîtrise par compétence (sur les résultats récents), de la plus faible à la plus forte. */
export function skillMastery(progress) {
  const totals = {};
  for (const [conceptId, concept] of Object.entries(progress.concepts)) {
    const skill = conceptSkill(conceptId);
    const bucket = totals[skill] ?? (totals[skill] = { success: 0, count: 0 });
    bucket.success += concept.recent.reduce((sum, value) => sum + value, 0);
    bucket.count += concept.recent.length;
  }
  return Object.entries(totals)
    .filter(([, bucket]) => bucket.count > 0)
    .map(([skill, bucket]) => ({
      skill,
      label: SKILLS[skill]?.label ?? skill,
      percent: Math.round((bucket.success / bucket.count) * 100),
      count: bucket.count,
    }))
    .sort((a, b) => a.percent - b.percent || b.count - a.count);
}

/**
 * Notions considérées comme des difficultés :
 * au moins deux erreurs récentes et moins de 60 % de réussite récente.
 */
export function difficulties(progress, limit = 6) {
  return Object.entries(progress.concepts)
    .map(([id, concept]) => ({ id, concept, rate: accuracy(concept) }))
    .filter(({ concept, rate }) => rate !== null && rate < 0.6
      && concept.recent.filter((value) => value === 0).length >= 2)
    .sort((a, b) => a.rate - b.rate || b.concept.last - a.concept.last)
    .slice(0, limit)
    .map(({ id, rate }) => ({ id, percent: Math.round(rate * 100), ...describeConcept(id) }))
    .filter((item) => item.label);
}

export function difficultConceptIds(progress) {
  return new Set(difficulties(progress, Infinity).map((item) => item.id));
}

/** Mots dont la dernière utilisation est réussie. */
export function wordsLearned(progress) {
  return LEXICON.filter((word) => {
    const concept = progress.concepts[`word:${word.id}`];
    return concept && concept.recent.at(-1) === 1;
  }).length;
}

export function successRate(progress) {
  const { translations, translationSuccesses, quizAnswers, quizCorrect } = progress.totals;
  const attempts = translations + quizAnswers;
  if (!attempts) return null;
  return Math.round(((translationSuccesses + quizCorrect) / attempts) * 100);
}

/** Jours consécutifs d'entraînement. La série continue tant qu'hier compte encore. */
export function streak(progress, today = toDayKey()) {
  const active = (key) => (progress.days[key]?.actions ?? 0) > 0;
  let cursor = active(today) ? today : shiftDayKey(today, -1);
  let count = 0;
  while (active(cursor)) {
    count += 1;
    cursor = shiftDayKey(cursor, -1);
  }
  return count;
}

export function secondsToday(progress, today = toDayKey()) {
  return progress.days[today]?.seconds ?? 0;
}

/** Points du graphique d'évolution : score de chaque session terminée. */
export function sessionScores(progress, limit = 8) {
  return progress.history.slice(-limit).map((entry) => ({
    number: entry.number,
    percent: entry.quiz.total ? Math.round((entry.quiz.score / entry.quiz.total) * 100) : 0,
    date: entry.finishedAt,
  }));
}
