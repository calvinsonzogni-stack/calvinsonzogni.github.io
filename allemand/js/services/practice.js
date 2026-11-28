/**
 * Actions du parcours d'entraînement.
 *
 * Fait le lien entre la logique pure (core/) et l'état sauvegardé (store) :
 * chaque action modifie la session ET la progression, puis tout est enregistré.
 * Les écrans n'appellent que ces fonctions.
 */
import { getSentence } from '../../data/index.js';
import {
  pickSentences, createSession, submitAnswer, retry, goToNext, markLessonOpened, currentEntry, translationSummary,
} from '../core/session.js';
import { buildQuiz, checkQuizAnswer, scoreQuiz } from '../core/quiz.js';
import {
  recordTranslation, recordQuizAnswer, recordSession, difficultConceptIds,
} from '../core/progress.js';

export function createPractice(store) {
  const update = (mutator) => store.update(mutator);

  return {
    get session() {
      return store.state.session;
    },

    /** Crée une session si aucune n'est en cours. */
    ensureSession() {
      if (store.state.session) return store.state.session;
      update((state) => {
        const previousIds = state.progress.history.at(-1)?.sentenceIds ?? [];
        const sentenceIds = pickSentences({
          level: state.settings.level,
          progress: state.progress,
          difficult: difficultConceptIds(state.progress),
          previousIds,
        });
        state.sessionsStarted += 1;
        state.session = createSession({ level: state.settings.level, sentenceIds, number: state.sessionsStarted });
      });
      return store.state.session;
    },

    saveDraft(text) {
      store.update((state) => {
        if (state.session?.phase === 'translate') currentEntry(state.session).draft = text;
      }, { silent: true });
    },

    /** Corrige la phrase en cours. Seule la première tentative compte pour la progression. */
    submit(answer) {
      let outcome = null;
      update((state) => {
        const session = state.session;
        outcome = submitAnswer(session, answer);
        if (outcome.isFirstAttempt) {
          const entry = currentEntry(session);
          recordTranslation(state.progress, getSentence(entry.sentenceId), outcome.result, {
            usedLesson: entry.openedLesson,
          });
        }
      });
      return outcome.result;
    },

    retry() {
      update((state) => retry(state.session));
    },

    next() {
      update((state) => goToNext(state.session));
    },

    openLesson() {
      update((state) => {
        if (state.session?.phase === 'translate') markLessonOpened(state.session);
      });
    },

    startQuiz() {
      update((state) => {
        const session = state.session;
        session.quiz = {
          questions: buildQuiz({ sentenceIds: session.entries.map((e) => e.sentenceId), progress: state.progress }),
          index: 0,
          answers: [],
          revealed: false,
        };
        session.phase = 'quiz';
      });
    },

    answerQuestion(value) {
      let correct = false;
      update((state) => {
        const quiz = state.session.quiz;
        const question = quiz.questions[quiz.index];
        correct = checkQuizAnswer(question, value);
        quiz.answers[quiz.index] = { value, correct };
        quiz.revealed = true;
        recordQuizAnswer(state.progress, question, correct);
      });
      return correct;
    },

    /** Question suivante ; après la dernière, la session est enregistrée dans l'historique. */
    nextQuestion() {
      update((state) => {
        const session = state.session;
        const quiz = session.quiz;
        if (quiz.index < quiz.questions.length - 1) {
          quiz.index += 1;
          quiz.revealed = false;
          return;
        }
        const result = scoreQuiz(quiz.questions, quiz.answers);
        recordSession(state.progress, {
          id: session.id,
          number: state.progress.history.length + 1,
          finishedAt: Date.now(),
          level: session.level,
          sentenceIds: session.entries.map((e) => e.sentenceId),
          translations: translationSummary(session),
          quiz: result,
        });
        session.phase = 'results';
      });
    },

    /** Ferme la session terminée (bouton « Continuer »). */
    closeSession() {
      update((state) => {
        state.session = null;
      });
    },
  };
}
