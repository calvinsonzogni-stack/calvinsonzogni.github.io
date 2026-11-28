/**
 * Bulles de conversation, partagées par la discussion et l'aperçu de l'accueil.
 */
import { html, cx } from './dom.js';
import { icon } from './icons.js';
import { avatar } from './components.js';

function translateLabel(shown) {
  return shown ? '🇩🇪 Masquer' : '🇫🇷 Traduire';
}

/** Message du personnage : texte allemand, 🔊 et traduction cachée par défaut. */
export function characterMessage({ id, text, fr, character, first = true, last = true, translated = false }) {
  return html`
    <div class="${cx('msg msg--them', first && 'is-first', last && 'is-last')}" data-message-id="${id}" data-role="character">
      <div class="msg__avatar">${first ? avatar(character, { size: 'xs' }) : ''}</div>
      <div class="msg__body">
        <div class="bubble"><p class="bubble__text" lang="de">${text}</p>${fr ? html`<p class="bubble__translation" lang="fr" ${translated ? '' : 'hidden'}>${fr}</p>` : ''}</div>
        <div class="msg__actions">
          <button type="button" class="msg-action" data-speak="${text}" data-speak-id="${id}" data-gender="${character.gender}" aria-label="Écouter le message" title="Écouter">${icon('volume')}</button>
          ${fr ? html`<button type="button" class="msg-action" data-action="translate" aria-expanded="${String(translated)}">${translateLabel(translated)}</button>` : ''}
        </div>
      </div>
    </div>`;
}

/** Message de l'utilisateur, à droite. `flagged` : petit repère de correction (option). */
export function userMessage({ id, text, first = true, last = true, time = '', flagged = false }) {
  return html`
    <div class="${cx('msg msg--me', first && 'is-first', last && 'is-last')}" data-message-id="${id}" data-role="user">
      ${flagged ? flagButton(id) : ''}
      <div class="msg__body">
        <div class="bubble"><p class="bubble__text" lang="de">${text}</p></div>
        ${last && time ? html`<div class="msg__meta">${time}</div>` : ''}
      </div>
    </div>`;
}

export function flagButton(id) {
  return html`<button type="button" class="msg__flag" data-action="show-correction" data-id="${id}" aria-label="Voir une suggestion pour ce message" title="Une suggestion"></button>`;
}

/** `continued` : le personnage enchaîne une bulle de plus (pas d'avatar, bulles groupées). */
export function typingIndicator(character, { continued = false } = {}) {
  return html`
    <div class="${cx('msg msg--them is-last', !continued && 'is-first')}" data-typing>
      <div class="msg__avatar">${continued ? '' : avatar(character, { size: 'xs' })}</div>
      <div class="msg__body">
        <div class="bubble" role="status" aria-label="${character.name} écrit…"><span class="typing" aria-hidden="true"><span></span><span></span><span></span></span></div>
      </div>
    </div>`;
}

/** Affiche ou masque la traduction d'un message (bouton « Traduire »). Renvoie le nouvel état. */
export function toggleTranslation(button) {
  const message = button.closest('.msg');
  const translation = message?.querySelector('.bubble__translation');
  if (!translation) return false;
  const shown = translation.hidden;
  translation.hidden = !shown;
  button.setAttribute('aria-expanded', String(shown));
  button.textContent = translateLabel(shown);
  return shown;
}
