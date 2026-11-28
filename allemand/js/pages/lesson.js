/**
 * Cours contextuel : ouvert depuis « Voir le cours » pendant un exercice.
 * Il n'explique que ce dont la phrase a besoin, puis ramène à la phrase exacte.
 */
import { getSentence } from '../../data/index.js';
import { html } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { germanPhrase, vocabularyTable, grammarCard } from '../ui/components.js';
import { explanationCard, conjugationCard, examplesCard, quizLock } from '../ui/lesson-blocks.js';
import { buildSentenceLesson } from '../core/lesson.js';
import { currentEntry } from '../core/session.js';

function backButton(extraClass = '') {
  return html`<a class="btn-back ${extraClass}" href="#/exercice">${icon('arrow-left')} Retour à la phrase</a>`;
}

export default {
  nav: 'library',
  practice: true,

  title({ state }) {
    if (state.session?.phase !== 'translate') return 'Cours';
    return `Cours : ${getSentence(currentEntry(state.session).sentenceId).title}`;
  },

  prepare({ state, practice }) {
    const phase = state.session?.phase;
    if (phase === 'quiz') return null; // affiche le message de verrouillage
    if (phase !== 'translate') return { redirect: '/exercice' };
    practice.openLesson();
    return null;
  },

  render({ state }) {
    if (state.session.phase === 'quiz') return quizLock();

    const sentence = getSentence(currentEntry(state.session).sentenceId);
    const lesson = buildSentenceLesson(sentence);
    const notes = [...lesson.verbs.map((v) => v.note), lesson.note].filter(Boolean);

    return html`
      <div class="lesson">
        <nav class="lesson__back" aria-label="Retour">${backButton()}</nav>

        <header class="lesson__header">
          <div class="page-header__title">
            ${icon('book')}
            <h1 tabindex="-1" data-page-title>${lesson.title}
              ${lesson.subtitle ? html`<span class="lesson__subtitle">(${lesson.subtitle})</span>` : ''}</h1>
          </div>
          <p class="page-header__subtitle">Ce cours t’aide à comprendre et à traduire la phrase :</p>
        </header>

        ${germanPhrase(lesson.sentence)}

        <div class="lesson-grid">
          <div class="lesson-grid__col">
            <section class="card" aria-labelledby="vocab-title">
              <h2 class="card-title" id="vocab-title">${icon('type')} Vocabulaire</h2>
              ${vocabularyTable(lesson.vocabulary)}
            </section>
            ${explanationCard({
              lines: lesson.verbs.map((v) => ({ de: v.infinitive, fr: v.fr })),
              notes,
            })}
            ${lesson.verbs.filter((v) => v.table).map((verb) => conjugationCard(verb, verb.table))}
          </div>
          <div class="lesson-grid__col">
            ${lesson.grammar.map((point, i) => grammarCard(point, { compact: i > 0 }))}
            ${examplesCard(lesson.examples)}
          </div>
        </div>

        <div class="lesson__footer">
          <a class="btn btn--primary btn--lg" href="#/exercice">${icon('arrow-left')} Retour à la phrase</a>
        </div>
      </div>`;
  },
};
