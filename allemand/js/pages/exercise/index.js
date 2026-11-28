/**
 * Écran « Exercices » : affiche la bonne étape de la session en cours.
 * Une session est créée automatiquement s'il n'y en a pas.
 */
import { renderTranslate, mountTranslate } from './translate.js';
import { renderQuizIntro, renderQuiz, mountQuiz, renderResults, mountResults } from './quiz.js';

const VIEWS = {
  translate: { title: 'Exercice de traduction', render: renderTranslate, mount: mountTranslate },
  'quiz-intro': { title: 'Mini-contrôle', render: renderQuizIntro, mount: mountQuizIntro },
  quiz: { title: 'Mini-contrôle', render: renderQuiz, mount: mountQuiz },
  results: { title: 'Résultats du mini-contrôle', render: renderResults, mount: mountResults },
};

function mountQuizIntro(root, { practice, rerender }) {
  const onClick = (event) => {
    if (event.target.closest('[data-action="start-quiz"]')) {
      practice.startQuiz();
      rerender({ focus: '[data-page-title]', scrollTop: true });
    }
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}

export default {
  nav: 'exercise',
  practice: true,

  title({ state }) {
    return VIEWS[state.session?.phase]?.title ?? 'Exercices';
  },

  prepare({ practice }) {
    practice.ensureSession();
  },

  render({ state }) {
    return VIEWS[state.session.phase].render(state.session);
  },

  mount(root, ctx) {
    return VIEWS[ctx.state.session.phase].mount(root, ctx);
  },
};
