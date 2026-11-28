/**
 * Vue « traduction » : une phrase, une tentative, une correction.
 * Parcours : écrire → Valider (ou Voir le cours) → correction → phrase suivante.
 */
import { getSentence } from '../../../data/index.js';
import { html, cx } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { pageHeader, stepper, germanPhrase, takeaway } from '../../ui/components.js';
import { currentEntry, lastResult, isLastSentence } from '../../core/session.js';

const EMPTY_ERROR = 'Écris ta traduction avant de valider. Si tu bloques, ouvre le cours : ta phrase t’attendra ici.';

function diffText(parts, markClass) {
  return parts.map((part) => (part.ok ? part.text : html`<mark class="${markClass}">${part.text}</mark>`));
}

function answerLines(result) {
  return html`
    <div class="answer-line">
      <span class="answer-line__label">Ta réponse</span>
      <p class="answer-line__text">« ${diffText(result.diff.answer, 'diff-wrong')} »</p>
    </div>
    <div class="answer-line">
      <span class="answer-line__label">Réponse attendue</span>
      <p class="answer-line__text">« ${diffText(result.diff.expected, 'diff-missing')} »</p>
    </div>`;
}

function answerForm(entry) {
  const retrying = entry.attempts.length > 0;
  return html`
    <form class="card exercise__form animate-in" data-form="translate" novalidate>
      <label class="field-label" for="answer">Traduis la phrase en français :</label>
      <textarea id="answer" class="textarea" name="answer" lang="fr" rows="3"
        placeholder="Écris ta traduction…" autocomplete="off" autocapitalize="sentences"
        spellcheck="true" enterkeyhint="done" aria-describedby="answer-hint">${entry.draft}</textarea>
      <p id="answer-error" class="field-error" role="alert" hidden>${icon('alert')}<span></span></p>
      <p id="answer-hint" class="field-hint">
        ${retrying
          ? 'Nouvel essai : corrige ta réponse, puis valide.'
          : 'Tu bloques ? Consulte le cours, puis reviens : ta réponse sera conservée.'}
      </p>
      <div class="actions actions--between actions--stack exercise__actions">
        <a class="btn btn--secondary" href="#/exercice/cours">${icon('book')} Voir le cours</a>
        <button class="btn btn--primary" type="submit">${icon('check')} Valider</button>
      </div>
    </form>`;
}

function feedback(sentence, entry, session) {
  const result = lastResult(entry);
  const retried = entry.attempts.length > 1;
  const nextLabel = isLastSentence(session) ? 'Passer au mini-contrôle' : 'Phrase suivante';
  const nextButton = html`
    <button type="button" class="btn btn--primary" data-action="next">${nextLabel} ${icon('arrow-right')}</button>`;

  if (result.verdict === 'correct') {
    return html`
      <section class="callout callout--success feedback animate-pop" aria-labelledby="feedback-title">
        <h2 class="callout__title" id="feedback-title" tabindex="-1" data-feedback>
          ${icon('check-circle')} ${retried ? 'Correct, bien rattrapé !' : 'Correct !'}
        </h2>
        <div class="callout__body">
          <p class="answer-line__text"><span class="strong-de" lang="de">${sentence.de}</span><br>→ ${result.expected}</p>
          ${takeaway(sentence.chunks)}
        </div>
      </section>
      <div class="actions actions--end actions--stack">${nextButton}</div>`;
  }

  if (result.verdict === 'almost') {
    const typos = result.chunks.filter((chunk) => chunk.status === 'typo');
    return html`
      <section class="callout callout--warning feedback animate-pop" aria-labelledby="feedback-title">
        <h2 class="callout__title" id="feedback-title" tabindex="-1" data-feedback>${icon('sparkle')} Presque !</h2>
        <div class="callout__body">
          <p>${result.hasTypo
            ? 'Le sens est juste, attention seulement à l’orthographe.'
            : 'Le sens est juste ! Voici la formulation la plus naturelle.'}</p>
          ${answerLines(result)}
          ${takeaway(typos.length ? typos : sentence.chunks)}
        </div>
      </section>
      <div class="actions actions--between actions--stack">
        <button type="button" class="btn btn--secondary" data-action="retry">${icon('retry')} Réessayer</button>
        ${nextButton}
      </div>`;
  }

  const missing = result.chunks.filter((chunk) => chunk.status === 'missing');
  const negative = /\b(nicht|kein\w*)\b/i.test(sentence.de);
  return html`
    <section class="callout callout--error feedback animate-pop" aria-labelledby="feedback-title">
      <h2 class="callout__title" id="feedback-title" tabindex="-1" data-feedback>${icon('x-circle')} Pas tout à fait.</h2>
      <div class="callout__body">
        ${answerLines(result)}
        ${result.polarityMismatch ? html`
          <p class="feedback__warning">${icon('alert')}
            ${negative ? 'Attention au sens : la phrase allemande est négative.' : 'Attention au sens : la phrase allemande n’est pas négative.'}
          </p>` : ''}
        ${takeaway(missing.map(({ de, fr }) => ({ de, fr: `« ${fr} »` })))}
      </div>
    </section>
    <div class="actions actions--between feedback__actions">
      <div class="actions">
        <button type="button" class="btn btn--secondary" data-action="retry">${icon('retry')} Réessayer</button>
        <a class="btn btn--secondary" href="#/exercice/cours">${icon('book')} Voir le cours</a>
      </div>
      ${nextButton}
    </div>`;
}

export function renderTranslate(session) {
  const entry = currentEntry(session);
  const sentence = getSentence(entry.sentenceId);
  const position = session.index + 1;
  const total = session.entries.length;
  const states = session.entries.map((_, i) => {
    if (i < session.index) return 'done';
    return i === session.index ? 'current' : 'todo';
  });

  return html`
    <div class="page-narrow">
      ${pageHeader({ icon: 'target', title: 'Exercice de traduction', meta: `Phrase ${position} sur ${total}` })}
      <div class="${cx('exercise', `exercise--${entry.view}`)}">
        ${stepper(states, `Progression : phrase ${position} sur ${total}`)}
        ${germanPhrase(sentence.de)}
        ${entry.view === 'answer' ? answerForm(entry) : feedback(sentence, entry, session)}
      </div>
    </div>`;
}

export function mountTranslate(root, { practice, rerender }) {
  const form = root.querySelector('[data-form="translate"]');
  const cleanups = [];

  const on = (target, type, handler) => {
    target.addEventListener(type, handler);
    cleanups.push(() => target.removeEventListener(type, handler));
  };

  on(root, 'click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'retry') {
      practice.retry();
      rerender({ focus: '#answer', caretToEnd: true });
    } else if (action === 'next') {
      practice.next();
      rerender({ focus: '[data-page-title]', scrollTop: true });
    }
  });

  if (form) {
    const textarea = form.querySelector('#answer');
    const error = form.querySelector('#answer-error');

    const showError = (message) => {
      error.querySelector('span').textContent = message;
      error.hidden = !message;
      textarea.setAttribute('aria-invalid', message ? 'true' : 'false');
      textarea.setAttribute('aria-describedby', message ? 'answer-error answer-hint' : 'answer-hint');
    };

    on(textarea, 'input', () => {
      practice.saveDraft(textarea.value);
      if (!error.hidden) showError('');
    });

    // Entrée valide ; Maj + Entrée garde un retour à la ligne.
    on(textarea, 'keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
    });

    on(form, 'submit', (event) => {
      event.preventDefault();
      const value = textarea.value;
      if (!value.trim()) {
        showError(EMPTY_ERROR);
        textarea.focus();
        return;
      }
      practice.submit(value);
      rerender({ focus: '[data-feedback]' });
    });

    // Sur ordinateur, le curseur est directement dans le champ ;
    // sur mobile, on évite d'ouvrir le clavier par-dessus la phrase.
    if (window.matchMedia('(pointer: fine)').matches) {
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    }
  }

  return () => cleanups.forEach((cleanup) => cleanup());
}
