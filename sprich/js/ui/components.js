/**
 * Composants d'interface réutilisables (rendu HTML échappé).
 */
import { html, render, cx } from './dom.js';
import { icon } from './icons.js';
import { initials } from '../core/text.js';
import { LEVELS } from '../../data/index.js';

/* ——— Personnages ——————————————————————————————————————————————————— */

export function avatar(character, { size = '', status = false, className = '' } = {}) {
  const [from, to] = character.avatar.gradient;
  const content = character.avatar.photo
    ? html`<img src="${character.avatar.photo}" alt="" loading="lazy">`
    : initials(character.name);
  return html`<span class="${cx('avatar', size && `avatar--${size}`, className)}" style="--from:${from};--to:${to}" aria-hidden="true">${content}${status ? html`<span class="avatar__status"></span>` : ''}</span>`;
}

export function levelRange(character) {
  const [min, max] = character.levelRange;
  return `${min} → ${max}`;
}

export function characterMeta(character) {
  return `${character.age} ans · 🇩🇪 ${character.city}`;
}

/** Vitesses de lecture audio (🐢 0,75× · ▶ 1× · ⚡ 1,25×). */
export const SPEEDS = [
  { value: '0.75', label: '🐢 Lent' },
  { value: '1', label: '▶ Normal' },
  { value: '1.25', label: '⚡ Rapide' },
];

/* ——— Contrôles ———————————————————————————————————————————————————— */

/**
 * Contrôle segmenté accessible (radiogroup).
 * options : [{ value, label }] — `action` : nom de l'action déclenchée au clic.
 */
export function segmented({ name, label, options, value, action, block = false }) {
  return html`
    <div class="${cx('segmented', block && 'segmented--block')}" role="radiogroup" aria-label="${label}" data-group="${name}">
      ${options.map((option) => html`
        <button type="button" class="segmented__option" role="radio" aria-checked="${String(option.value === value)}"
          data-action="${action}" data-value="${option.value}" ${option.title ? html`title="${option.title}"` : ''}>${option.label}</button>`)}
    </div>`;
}

/** Met à jour l'option sélectionnée d'un contrôle segmenté sans tout redessiner. */
export function selectSegment(root, name, value) {
  root.querySelectorAll(`[data-group="${name}"] [role="radio"]`).forEach((option) => {
    option.setAttribute('aria-checked', String(option.dataset.value === String(value)));
  });
}

export function levelSegmented(value, { action = 'set-level', name = 'level', block = false } = {}) {
  return segmented({
    name,
    label: 'Niveau',
    action,
    value,
    block,
    options: LEVELS.map((level) => ({ value: level.id, label: level.id, title: level.name })),
  });
}

export function toggle({ checked, action, label }) {
  return html`<button type="button" class="switch" role="switch" aria-checked="${String(checked)}" aria-label="${label}" data-action="${action}"></button>`;
}

/* ——— États ——————————————————————————————————————————————————————— */

export function emptyState({ emoji, title, text, action = null }) {
  return html`
    <div class="empty">
      <div class="empty__emoji" aria-hidden="true">${emoji}</div>
      <h2 class="empty__title">${title}</h2>
      <p class="empty__text">${text}</p>
      ${action ? html`<a class="btn btn--primary" href="${action.href}">${action.label}</a>` : ''}
    </div>`;
}

export function pageHeader({ title, subtitle = '', eyebrow = '', back = null, actions = '' }) {
  return html`
    <header class="page-header">
      <div>
        ${back ? html`<a class="page-header__back" href="${back.href}">${icon('arrow-left')}<span>${back.label}</span></a>` : ''}
        ${eyebrow ? html`<p class="page-header__eyebrow">${eyebrow}</p>` : ''}
        <h1 class="page-header__title" tabindex="-1" data-page-title>${title}</h1>
        ${subtitle ? html`<p class="page-header__subtitle">${subtitle}</p>` : ''}
      </div>
      ${actions}
    </header>`;
}

/* ——— Feuilles (dialogues) ————————————————————————————————————————— */

/**
 * Ouvre une feuille : en bas de l'écran sur mobile, centrée sur ordinateur.
 * `onMount(body, close)` peut renvoyer une fonction de nettoyage.
 */
export function openSheet({ title, content, onMount = null, className = '' }) {
  const dialog = document.createElement('dialog');
  dialog.className = cx('sheet', className);
  const titleId = `sheet-title-${Math.random().toString(36).slice(2, 8)}`;
  dialog.setAttribute('aria-labelledby', titleId);
  render(dialog, html`
    <div class="sheet__grabber" aria-hidden="true"></div>
    <header class="sheet__header">
      <h2 class="sheet__title" id="${titleId}">${title}</h2>
      <button type="button" class="icon-btn" data-sheet-close aria-label="Fermer">${icon('x')}</button>
    </header>
    <div class="sheet__body">${content}</div>`);
  document.body.append(dialog);

  let cleanup = null;
  const close = () => {
    if (dialog.open) dialog.close();
  };
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest('[data-sheet-close]')) close();
  });
  dialog.addEventListener('close', () => {
    cleanup?.();
    dialog.remove();
  });
  dialog.showModal();
  cleanup = onMount?.(dialog.querySelector('.sheet__body'), close) ?? null;
  return { close, element: dialog };
}

/** Demande de confirmation. Renvoie une promesse : true si confirmé. */
export function confirmDialog({ title, message, confirmLabel = 'Confirmer', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    openSheet({
      title,
      content: html`
        <p style="color: var(--text-2)">${message}</p>
        <div class="cluster" style="justify-content: flex-end; margin-top: var(--space-6)">
          <button type="button" class="btn btn--ghost" data-sheet-close>Annuler</button>
          <button type="button" class="${cx('btn', danger ? 'btn--danger' : 'btn--primary')}" data-confirm>${confirmLabel}</button>
        </div>`,
      onMount(body, close) {
        body.querySelector('[data-confirm]').addEventListener('click', () => {
          answered = true;
          resolve(true);
          close();
        });
        return () => {
          if (!answered) resolve(false);
        };
      },
    });
  });
}

/* ——— Divers ——————————————————————————————————————————————————————— */

export function speakButton({ text, id, gender = '', label = 'Écouter', className = 'icon-btn icon-btn--sm' }) {
  return html`<button type="button" class="${className}" data-speak="${text}" data-speak-id="${id}" data-gender="${gender}" aria-label="${label}" title="${label}">${icon('volume')}</button>`;
}

export function starButton({ key, favorite }) {
  const label = favorite ? 'Retirer des favoris' : 'Ajouter aux favoris';
  return html`<button type="button" class="icon-btn icon-btn--sm star-btn" data-action="favorite" data-key="${key}" aria-pressed="${String(favorite)}" aria-label="${label}" title="${label}">${icon('star')}</button>`;
}
