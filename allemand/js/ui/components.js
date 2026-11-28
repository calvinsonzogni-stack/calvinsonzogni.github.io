/**
 * Composants d'interface partagés par tous les écrans.
 * Ce sont des fonctions pures qui renvoient du HTML échappé.
 */
import { html, cx } from './dom.js';
import { icon } from './icons.js';
import { pronounce } from '../core/pronunciation.js';
import { LEGEND } from '../../data/pronunciation.js';

export function pageHeader({ icon: iconName, title, subtitle = null, meta = null, aside = null }) {
  return html`
    <header class="page-header">
      <div>
        <div class="page-header__title">
          ${iconName ? icon(iconName) : ''}
          <h1 tabindex="-1" data-page-title>${title}</h1>
        </div>
        ${subtitle ? html`<p class="page-header__subtitle">${subtitle}</p>` : ''}
      </div>
      ${meta ? html`<p class="page-header__meta">${meta}</p>` : ''}
      ${aside ?? ''}
    </header>`;
}

/** Bouton « écouter » : la lecture est gérée globalement par l'application. */
export function speakButton(text, { small = false } = {}) {
  return html`
    <button type="button" class="${cx('icon-btn', small && 'icon-btn--sm')}" data-speak="${text}"
      aria-label="Écouter la prononciation : ${text}" title="Écouter">
      ${icon('volume')}
    </button>`;
}

/** Prononciation « à la française » sous un texte allemand (masquée aux lecteurs d'écran : le bouton 🔊 fait mieux). */
export function phonetic(text, { small = false } = {}) {
  const figure = pronounce(text);
  if (!figure) return '';
  return html`<p class="${cx('phonetic', small && 'phonetic--sm')}" aria-hidden="true">${figure}</p>`;
}

/** Légende repliable expliquant les notations de la prononciation. */
export function phoneticHelp() {
  return html`
    <details class="phonetic phonetic__help">
      <summary>Comment lire la prononciation ?</summary>
      <dl class="phonetic__legend">
        ${LEGEND.map((item) => html`<dt>${item.symbol}</dt><dd>${item.text}</dd>`)}
      </dl>
    </details>`;
}

export function germanPhrase(text, { audio = true } = {}) {
  const figure = pronounce(text);
  return html`
    <div class="phrase">
      <div class="phrase__row">
        <span class="phrase__flag" aria-hidden="true"></span>
        <div class="phrase__body">
          <p class="phrase__text" lang="de">${text}</p>
          ${phonetic(text)}
        </div>
        ${audio ? speakButton(text) : ''}
      </div>
      ${figure ? phoneticHelp() : ''}
    </div>`;
}

/**
 * Indicateur d'étapes « Phrase 2 sur 5 ».
 * `states` : tableau de 'done' | 'current' | 'todo'.
 */
export function stepper(states, label) {
  return html`
    <ol class="stepper" aria-label="${label}">
      ${states.map((state, i) => html`
        <li class="${cx('stepper__item', `is-${state}`)}" ${state === 'current' ? html`aria-current="step"` : ''}>
          <span class="stepper__dot">
            ${state === 'done' ? icon('check') : i + 1}
            <span class="visually-hidden">${state === 'done' ? ' (terminée)' : state === 'current' ? ' (en cours)' : ''}</span>
          </span>
          ${i < states.length - 1 ? html`<span class="stepper__line" aria-hidden="true"></span>` : ''}
        </li>`)}
    </ol>`;
}

export function progressBar(percent, { label, tone = '' } = {}) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return html`
    <div class="${cx('progress', tone && `progress--${tone}`)}" role="progressbar"
      aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}" aria-label="${label}">
      <div class="progress__bar" style="width: ${value}%"></div>
    </div>`;
}

export function emptyState({ icon: iconName = 'info', title, text, action = null }) {
  return html`
    <div class="empty">
      ${icon(iconName)}
      <strong>${title}</strong>
      ${text ? html`<p>${text}</p>` : ''}
      ${action ?? ''}
    </div>`;
}

export function takeaway(items, { title = 'À retenir' } = {}) {
  if (!items.length) return '';
  return html`
    <div class="takeaway">
      <p class="takeaway__title">${icon('bulb')} ${title}</p>
      <ul class="takeaway__list">
        ${items.map(({ de, fr }) => html`
          <li><span class="strong-de" lang="de">${de}</span><span class="takeaway__eq">=</span><span>${fr}</span></li>`)}
      </ul>
    </div>`;
}

/* ——— Blocs de cours (cours contextuel et bibliothèque) ——— */

export function vocabularyTable(rows, { caption = 'Vocabulaire' } = {}) {
  return html`
    <table class="table">
      <caption class="visually-hidden">${caption}</caption>
      <thead><tr><th scope="col">Allemand</th><th scope="col">Français</th><th scope="col"><span class="visually-hidden">Écouter</span></th></tr></thead>
      <tbody>
        ${rows.map((row) => html`
          <tr>
            <td><span class="strong-de" lang="de">${row.de}</span>${phonetic(row.de, { small: true })}</td>
            <td>${row.fr}</td>
            <td class="table__audio">${speakButton(row.de, { small: true })}</td>
          </tr>`)}
      </tbody>
    </table>`;
}

export function conjugationTable(verb, rows) {
  return html`
    <table class="table table--conjugation">
      <caption class="visually-hidden">Conjugaison de ${verb.infinitive} au présent</caption>
      <tbody>
        ${rows.map((row) => html`
          <tr class="${row.highlight ? 'is-highlight' : ''}">
            <td lang="de">${row.pronoun}</td>
            <td class="strong-de" lang="de">${row.form}</td>
          </tr>`)}
      </tbody>
    </table>`;
}

export function dataTable(table) {
  return html`
    <div class="table-scroll">
      <table class="table">
        <thead><tr>${table.head.map((cell) => html`<th scope="col">${cell}</th>`)}</tr></thead>
        <tbody>${table.rows.map((row) => html`<tr>${row.map((cell) => html`<td>${cell}</td>`)}</tr>`)}</tbody>
      </table>
    </div>`;
}

export function examplesList(examples) {
  return html`
    <ul class="examples" role="list">
      ${examples.map((example) => html`
        <li class="example">
          <div class="example__text">
            <p class="strong-de" lang="de">${example.de}</p>
            ${phonetic(example.de, { small: true })}
            <p class="muted">→ ${example.fr}</p>
          </div>
          ${speakButton(example.de, { small: true })}
        </li>`)}
    </ul>`;
}

/** Fiche complète d'un point de grammaire. */
export function grammarCard(point, { compact = false } = {}) {
  return html`
    <section class="card card--tint-blue grammar-card" aria-labelledby="g-${point.id}">
      <h2 class="card-title" id="g-${point.id}">${icon('layers')} ${point.title}</h2>
      <p class="grammar-card__summary">${point.summary}</p>
      <div class="grammar-card__text">
        ${point.explanation.map((paragraph) => html`<p>${paragraph}</p>`)}
      </div>
      ${!compact && point.table ? html`<div class="grammar-card__table">${dataTable(point.table)}</div>` : ''}
    </section>`;
}
