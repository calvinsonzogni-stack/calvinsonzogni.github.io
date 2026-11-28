/**
 * Session d'entraînement : 5 phrases, puis un mini-contrôle.
 *
 * Phases : 'translate' → 'quiz-intro' → 'quiz' → 'results'.
 * Toute la session est un objet sérialisable : elle est sauvegardée à chaque
 * action, ce qui permet de fermer l'application et de reprendre exactement au même endroit.
 */
import { getSentences, getSentence } from '../../data/index.js';
import { checkTranslation, isSuccess } from './answer-checker.js';
import { shuffle, makeId } from './random.js';

export const SESSION_LENGTH = 5;

/**
 * Choisit les phrases d'une session :
 * 1. les nouvelles phrases, dans l'ordre du parcours ;
 * 2. une phrase à revoir (ratée, ou contenant une difficulté) tant qu'il reste des nouveautés ;
 * 3. une fois le parcours terminé : les phrases à revoir, puis les plus anciennes.
 */
export function pickSentences({ level, progress, difficult = new Set(), previousIds = [], rng = Math.random }) {
  const pool = getSentences(level);
  const seen = progress.sentences;
  const recentlyUsed = new Set(previousIds);

  const fresh = pool.filter((sentence) => !seen[sentence.id]);
  const needsReview = (sentence) => seen[sentence.id]
    && (!isSuccess(seen[sentence.id].lastVerdict)
      || sentence.chunks.some((chunk) => chunk.concepts.some((concept) => difficult.has(concept))));
  const review = pool
    .filter((sentence) => needsReview(sentence) && !recentlyUsed.has(sentence.id))
    .sort((a, b) => seen[a.id].lastSeen - seen[b.id].lastSeen);

  const reviewSlots = fresh.length >= SESSION_LENGTH ? 1 : SESSION_LENGTH - fresh.length;
  const reviewChosen = review.slice(0, reviewSlots);
  const freshChosen = fresh.slice(0, SESSION_LENGTH - reviewChosen.length);
  const selection = [...freshChosen, ...reviewChosen];

  if (selection.length < SESSION_LENGTH) {
    const taken = new Set(selection.map((s) => s.id));
    const oldest = shuffle(pool.filter((s) => !taken.has(s.id)), rng)
      .sort((a, b) => Number(recentlyUsed.has(a.id)) - Number(recentlyUsed.has(b.id))
        || (seen[a.id]?.lastSeen ?? 0) - (seen[b.id]?.lastSeen ?? 0));
    selection.push(...oldest.slice(0, SESSION_LENGTH - selection.length));
  }
  return selection.map((sentence) => sentence.id);
}

export function createSession({ level, sentenceIds, number, now = Date.now(), rng = Math.random }) {
  return {
    id: makeId('session', rng),
    number,
    level,
    startedAt: now,
    phase: 'translate',
    index: 0,
    entries: sentenceIds.map((sentenceId) => ({
      sentenceId,
      draft: '',
      view: 'answer', // 'answer' | 'feedback'
      attempts: [],
      openedLesson: false,
    })),
    quiz: null,
  };
}

export function currentEntry(session) {
  return session.entries[session.index];
}

export function currentSentence(session) {
  return getSentence(currentEntry(session).sentenceId);
}

/**
 * Corrige la réponse de la phrase en cours.
 * Renvoie { result, isFirstAttempt } ; l'appelant enregistre la progression
 * seulement pour la première tentative.
 */
export function submitAnswer(session, answer) {
  const entry = currentEntry(session);
  const result = checkTranslation(getSentence(entry.sentenceId), answer);
  if (result.verdict === 'empty') return { result, isFirstAttempt: false };
  const isFirstAttempt = entry.attempts.length === 0;
  entry.attempts.push({ answer: result.answer, verdict: result.verdict, result });
  entry.draft = result.answer;
  entry.view = 'feedback';
  return { result, isFirstAttempt };
}

export function lastResult(entry) {
  return entry.attempts.at(-1)?.result ?? null;
}

export function retry(session) {
  const entry = currentEntry(session);
  entry.view = 'answer';
}

export function isLastSentence(session) {
  return session.index >= session.entries.length - 1;
}

/** Passe à la phrase suivante, ou au mini-contrôle après la dernière. */
export function goToNext(session) {
  if (isLastSentence(session)) {
    session.phase = 'quiz-intro';
  } else {
    session.index += 1;
  }
}

export function markLessonOpened(session) {
  currentEntry(session).openedLesson = true;
}

/** Bilan des traductions (premières tentatives, phrases passées sans réponse comptées comme ratées). */
export function translationSummary(session) {
  const summary = { correct: 0, almost: 0, incorrect: 0 };
  for (const entry of session.entries) {
    const verdict = entry.attempts[0]?.verdict ?? 'incorrect';
    summary[verdict] += 1;
  }
  return summary;
}
