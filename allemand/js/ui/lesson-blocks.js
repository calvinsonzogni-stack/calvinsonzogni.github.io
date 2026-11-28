/**
 * Blocs de cours partagés entre le cours contextuel (depuis un exercice)
 * et la bibliothèque de cours.
 */
import { html } from './dom.js';
import { icon } from './icons.js';
import { conjugationTable, examplesList } from './components.js';

/** Carte « Explication » : sens des verbes et remarques utiles. */
export function explanationCard({ lines = [], notes = [] }) {
  if (!lines.length && !notes.length) return '';
  return html`
    <section class="card card--tint-amber" aria-labelledby="explanation-title">
      <h2 class="card-title" id="explanation-title">${icon('bulb')} Explication</h2>
      ${lines.length ? html`
        <ul class="meaning-list" role="list">
          ${lines.map(({ de, fr }) => html`<li><strong lang="de">${de}</strong> = ${fr}</li>`)}
        </ul>` : ''}
      ${notes.map((note) => html`<p class="lesson-note">${note}</p>`)}
    </section>`;
}

/** Carte de conjugaison d'un verbe au présent. */
export function conjugationCard(verb, rows) {
  return html`
    <section class="card card--tint-red" aria-labelledby="conj-${verb.id}">
      <h2 class="card-title" id="conj-${verb.id}">
        ${icon('star')} <span>Conjugaison – <span lang="de">${verb.infinitive}</span> (présent)</span>
      </h2>
      ${conjugationTable(verb, rows)}
      ${verb.kind && verb.kind !== 'régulier' ? html`<p class="field-hint">Verbe ${verb.kind}.</p>` : ''}
    </section>`;
}

export function examplesCard(examples) {
  if (!examples.length) return '';
  return html`
    <section class="card" aria-labelledby="examples-title">
      <h2 class="card-title" id="examples-title">${icon('message')} Exemples</h2>
      ${examplesList(examples)}
    </section>`;
}

/** Message affiché si l'on tente d'ouvrir un cours pendant le mini-contrôle. */
export function quizLock() {
  return html`
    <section class="card lock animate-in" aria-labelledby="lock-title">
      <span class="lock__icon">${icon('lock')}</span>
      <h1 id="lock-title" tabindex="-1" data-page-title>Cours disponibles après le mini-contrôle</h1>
      <p class="muted">Pendant le mini-contrôle, on vérifie ce que tu as retenu, sans aide.
        Les cours seront de nouveau accessibles dès la dernière question terminée.</p>
      <a class="btn btn--primary" href="#/exercice">Reprendre le mini-contrôle ${icon('arrow-right')}</a>
    </section>`;
}
