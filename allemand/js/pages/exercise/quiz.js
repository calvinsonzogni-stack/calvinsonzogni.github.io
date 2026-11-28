/**
 * Mini-contrôle : introduction, questions (sans accès au cours), puis résultats.
 */
import { QUIZ_CATEGORIES } from '../../../data/index.js';
import { html, cx, pluralize } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { pageHeader, progressBar, speakButton } from '../../ui/components.js';
import { translationSummary } from '../../core/session.js';
import { scoreQuiz, QUIZ_PLAN } from '../../core/quiz.js';
import { describeConcept } from '../../core/progress.js';

const QUIZ_SIZE = Object.values(QUIZ_PLAN).reduce((a, b) => a + b, 0);
const GERMAN_KEYS = ['ä', 'ö', 'ü', 'ß'];

/* ——— Introduction ——————————————————————————————————————————— */

export function renderQuizIntro(session) {
  const summary = translationSummary(session);
  const succeeded = summary.correct + summary.almost;
  return html`
    <section class="card quiz-intro animate-in" aria-labelledby="quiz-intro-title">
      <span class="quiz-intro__icon">${icon('cap')}</span>
      <h1 id="quiz-intro-title" tabindex="-1" data-page-title>Mini-contrôle</h1>
      <p class="quiz-intro__lead">Tu viens de terminer ${session.entries.length} phrases.<br>
        Teste maintenant ce que tu viens d’apprendre.</p>
      <p class="badge">${icon('check')} ${succeeded} sur ${session.entries.length} phrases réussies</p>
      <ul class="quiz-intro__facts" role="list">
        <li>${icon('target')} ${QUIZ_SIZE} questions : vocabulaire, verbes et grammaire</li>
        <li>${icon('lock')} Pas de cours pendant le contrôle : c’est le moment de vérifier ce que tu as retenu</li>
      </ul>
      <button type="button" class="btn btn--primary btn--lg" data-action="start-quiz">
        Commencer le mini-contrôle ${icon('arrow-right')}
      </button>
    </section>`;
}

/* ——— Question ———————————————————————————————————————————————— */

function choiceInput(question, answer, revealed) {
  return html`
    <fieldset class="choices" aria-labelledby="q-prompt" ${revealed ? html`disabled` : ''}>
      ${question.options.map((option, i) => {
        const isAnswer = option === question.answer;
        const isPicked = answer?.value === option;
        const state = revealed && (isAnswer ? 'is-correct' : isPicked ? 'is-wrong' : '');
        return html`
          <label class="${cx('choice', state)}">
            <input type="radio" name="choice" value="${option}" ${isPicked ? html`checked` : ''}>
            <span ${question.optionsLang ? html`lang="${question.optionsLang}"` : ''}>${option}</span>
            ${state === 'is-correct' ? html`<span class="choice__mark">${icon('check-circle', { label: 'Bonne réponse' })}</span>` : ''}
            ${state === 'is-wrong' ? html`<span class="choice__mark">${icon('x-circle', { label: 'Ta réponse' })}</span>` : ''}
          </label>`;
      })}
    </fieldset>`;
}

function fillInput(question, answer, revealed) {
  const state = revealed && (answer?.correct ? 'is-correct' : 'is-wrong');
  return html`
    <div class="fill">
      <p class="fill__sentence" lang="de">
        ${question.before ? html`<span>${question.before}</span>` : ''}
        <input id="q-input" class="${cx('input', 'fill__input', state)}" name="fill" type="text"
          value="${answer?.value ?? ''}" autocomplete="off" autocapitalize="off" autocorrect="off"
          spellcheck="false" enterkeyhint="done" aria-label="Forme conjuguée du verbe" aria-describedby="q-person"
          ${revealed ? html`readonly` : ''}>
        ${question.after ? html`<span>${question.after}</span>` : ''}
      </p>
      <p class="field-hint" id="q-person">${icon('info')} Sujet : ${question.personLabel}</p>
      ${revealed ? '' : html`
        <div class="special-keys" aria-label="Caractères allemands">
          ${GERMAN_KEYS.map((key) => html`
            <button type="button" class="special-key" data-action="insert" data-char="${key}"
              aria-label="Insérer ${key}">${key}</button>`)}
        </div>`}
    </div>`;
}

function questionFeedback(question, answer) {
  return html`
    <div class="${cx('callout', answer.correct ? 'callout--success' : 'callout--error', 'quiz-feedback', 'animate-pop')}">
      <p class="callout__title" tabindex="-1" data-feedback>
        ${answer.correct ? html`${icon('check-circle')} Bonne réponse !` : html`${icon('x-circle')} Pas tout à fait.`}
      </p>
      <div class="callout__body">
        ${answer.correct ? '' : html`<p>Réponse attendue : <strong lang="de">${question.answer}</strong></p>`}
        <p class="muted">${question.explain}</p>
      </div>
    </div>`;
}

export function renderQuiz(session) {
  const { questions, index, answers, revealed } = session.quiz;
  const question = questions[index];
  const answer = answers[index];
  const total = questions.length;
  const isLast = index === total - 1;
  const done = index + (revealed ? 1 : 0);

  return html`
    <div class="page-narrow">
      ${pageHeader({
        icon: 'trophy',
        title: 'Mini-contrôle',
        subtitle: `Révision des ${session.entries.length} dernières phrases`,
        meta: `Question ${index + 1} sur ${total}`,
      })}
      <div class="quiz">
        ${progressBar((done / total) * 100, { label: `Mini-contrôle : ${done} questions sur ${total} terminées` })}
        <form class="card quiz-card animate-in" data-form="quiz" novalidate>
          <div class="quiz-card__head">
            <span class="badge badge--primary">${QUIZ_CATEGORIES[question.category].label}</span>
          </div>
          <div class="quiz-card__prompt-row">
            <h2 class="quiz-card__prompt" id="q-prompt">${question.prompt}</h2>
            ${question.speak ? speakButton(question.speak) : ''}
          </div>
          ${question.kind === 'choice' ? choiceInput(question, answer, revealed) : fillInput(question, answer, revealed)}
          ${revealed ? questionFeedback(question, answer) : ''}
          <div class="actions actions--end actions--stack">
            ${revealed
              ? html`<button type="button" class="btn btn--primary" data-action="next-question">
                  ${isLast ? 'Voir mon résultat' : 'Suivant'} ${icon('arrow-right')}</button>`
              : html`<button type="submit" class="btn btn--primary" data-submit disabled>${icon('check')} Valider</button>`}
          </div>
        </form>
      </div>
    </div>`;
}

export function mountQuiz(root, { practice, rerender }) {
  const form = root.querySelector('[data-form="quiz"]');
  if (!form) return () => {};
  const submit = form.querySelector('[data-submit]');
  const input = form.querySelector('#q-input');

  const currentValue = () => {
    if (input) return input.value.trim();
    return form.querySelector('input[name="choice"]:checked')?.value ?? '';
  };

  const refreshSubmit = () => {
    if (submit) submit.disabled = !currentValue();
  };

  const onInput = () => refreshSubmit();

  const onClick = (event) => {
    const trigger = event.target.closest('[data-action]');
    if (!trigger) return;
    if (trigger.dataset.action === 'insert' && input) {
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      input.setRangeText(trigger.dataset.char, start, end, 'end');
      input.focus();
      refreshSubmit();
    } else if (trigger.dataset.action === 'next-question') {
      practice.nextQuestion();
      rerender({ focus: '[data-page-title]', scrollTop: true });
    }
  };

  const onSubmit = (event) => {
    event.preventDefault();
    const value = currentValue();
    if (!value) return;
    practice.answerQuestion(value);
    rerender({ focus: '[data-feedback]' });
  };

  form.addEventListener('input', onInput);
  form.addEventListener('change', onInput);
  form.addEventListener('submit', onSubmit);
  root.addEventListener('click', onClick);
  refreshSubmit();
  if (input && !input.readOnly && window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });

  return () => {
    form.removeEventListener('input', onInput);
    form.removeEventListener('change', onInput);
    form.removeEventListener('submit', onSubmit);
    root.removeEventListener('click', onClick);
  };
}

/* ——— Résultats ——————————————————————————————————————————————— */

function verdictMessage(ratio) {
  if (ratio >= 0.9) return 'Excellent !';
  if (ratio >= 0.7) return 'Très bien !';
  if (ratio >= 0.5) return 'Pas mal, continue comme ça !';
  return 'Courage : c’est en pratiquant qu’on progresse.';
}

/** Notions ratées pendant la session (contrôle + traductions), avec un lien vers le cours. */
function notionsToReview(session) {
  const ids = new Set();
  session.quiz.questions.forEach((question, i) => {
    if (!session.quiz.answers[i]?.correct) ids.add(question.concept);
  });
  for (const entry of session.entries) {
    const first = entry.attempts[0]?.result;
    first?.chunks.filter((c) => c.status === 'missing').forEach((c) => c.concepts.forEach((id) => ids.add(id)));
  }
  return [...ids].map(describeConcept).filter(Boolean)
    .filter((item, i, list) => list.findIndex((other) => other.label === item.label) === i)
    .slice(0, 6);
}

export function renderResults(session) {
  const { score, total, byCategory } = scoreQuiz(session.quiz.questions, session.quiz.answers);
  const summary = translationSummary(session);
  const review = notionsToReview(session);

  return html`
    <section class="card results animate-in" aria-labelledby="results-title">
      <div class="results__head">
        <span class="results__icon">${icon('trophy')}</span>
        <h1 id="results-title" tabindex="-1" data-page-title>Mini-contrôle terminé !</h1>
        <p class="results__score"><strong>${score}</strong> / ${total}</p>
        <p class="results__message">${verdictMessage(score / total)}</p>
      </div>

      <ul class="results__categories" role="list">
        ${Object.values(QUIZ_CATEGORIES).filter((c) => byCategory[c.id]).map((category) => {
          const { correct, total: count } = byCategory[category.id];
          const percent = Math.round((correct / count) * 100);
          const good = percent >= 70;
          return html`
            <li class="result-row">
              <span class="${cx('result-row__icon', good ? 'is-good' : 'is-weak')}">
                ${icon(good ? 'check-circle' : 'alert', { label: good ? 'Maîtrisé' : 'À retravailler' })}
              </span>
              <span class="result-row__label">${category.label}</span>
              <span class="result-row__value">${percent} %</span>
              <span class="result-row__bar">${progressBar(percent, { label: `${category.label} : ${percent} %`, tone: good ? 'success' : 'amber' })}</span>
            </li>`;
        })}
      </ul>

      <p class="results__translations muted">
        Traductions : ${pluralize(summary.correct, 'correcte')}, ${summary.almost} presque juste${summary.almost > 1 ? 's' : ''},
        ${summary.incorrect} à revoir.
      </p>

      ${review.length ? html`
        <div class="results__review">
          <h2 class="card-title">${icon('bulb')} À revoir</h2>
          <ul class="link-list" role="list">
            ${review.map((item) => html`
              <li><a class="link-list__item" href="${item.href}">${item.label} ${icon('chevron-right')}</a></li>`)}
          </ul>
        </div>` : ''}

      <div class="actions actions--between actions--stack">
        <button type="button" class="btn btn--secondary" data-action="new-session">${icon('retry')} Nouvelle série</button>
        <button type="button" class="btn btn--primary btn--lg" data-action="continue">Continuer ${icon('arrow-right')}</button>
      </div>
    </section>`;
}

export function mountResults(root, { practice, navigate, rerender }) {
  const onClick = (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'continue') {
      practice.closeSession();
      navigate('/progression');
    } else if (action === 'new-session') {
      practice.closeSession();
      practice.ensureSession();
      rerender({ focus: '[data-page-title]', scrollTop: true });
    }
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
