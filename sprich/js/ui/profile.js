/**
 * Fiche d'un personnage (feuille), ouverte depuis « Choisir quelqu'un » ou
 * depuis l'en-tête d'une discussion.
 */
import { html } from './dom.js';
import { avatar, characterMeta, levelRange, openSheet } from './components.js';
import { scenariosForCharacter } from '../../data/index.js';

/**
 * @param {object} options
 * @param {string[]|null} options.memory  ce que le personnage a retenu de l'utilisateur (discussion en cours)
 * @param {boolean} options.startable     affiche le bouton « Discuter avec … »
 */
export function openProfile(ctx, character, { memory = null, startable = true } = {}) {
  const scenarios = scenariosForCharacter(character.id);
  openSheet({
    title: character.name,
    content: html`
      <div class="profile">
        <div class="profile__top">
          ${avatar(character, { size: 'xl' })}
          <div>
            <p class="profile__name">${character.name}</p>
            <p class="person-card__meta">${characterMeta(character)}</p>
            <p class="person-card__meta">${character.occupation}</p>
          </div>
        </div>
        <div>
          <p class="person-card__tagline">${character.tagline}</p>
          <p class="person-card__description">${character.description}</p>
        </div>
        <div>
          <p class="profile__label">Personnalité</p>
          <div class="cluster">${character.traits.map((trait) => html`<span class="chip">${trait}</span>`)}</div>
        </div>
        <div>
          <p class="profile__label">Ce qu’${character.gender === 'f' ? 'elle' : 'il'} aime</p>
          <div class="cluster">${character.interests.map((interest) => html`<span class="chip chip--outline">${interest}</span>`)}</div>
        </div>
        ${memory ? html`
          <div>
            <p class="profile__label">Ce que ${character.name} sait de toi</p>
            ${memory.length
              ? html`<div class="cluster">${memory.map((fact) => html`<span class="chip chip--blue">${fact}</span>`)}</div>`
              : html`<p class="person-card__meta">Pas encore grand-chose : parle-lui un peu de toi !</p>`}
          </div>` : ''}
        <div>
          <p class="profile__label">Où la rencontrer · niveau conseillé ${levelRange(character)}</p>
          <div class="cluster">${scenarios.map((scenario) => html`<span class="chip">${scenario.emoji} ${scenario.title}</span>`)}</div>
        </div>
        ${startable ? html`<a class="btn btn--primary btn--lg btn--block" href="#/nouvelle/${character.id}" data-sheet-close>Discuter avec ${character.name}</a>` : ''}
      </div>`,
  });
}
