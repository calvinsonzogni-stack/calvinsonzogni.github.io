/**
 * « Choisir quelqu'un » : les personnes avec qui discuter.
 */
import { html, onAction } from '../ui/dom.js';
import { avatar, characterMeta, levelRange, pageHeader } from '../ui/components.js';
import { openProfile } from '../ui/profile.js';
import { CHARACTERS, getCharacter, isLevelInRange } from '../../data/index.js';

export default {
  nav: 'home',
  title: 'Choisir quelqu’un',

  render(ctx) {
    const { level } = ctx.state.settings;
    return html`
      <div class="page">
        ${pageHeader({
          title: 'Choisir quelqu’un',
          subtitle: 'Chacun a sa vie, sa ville et sa façon de parler. Avec qui as-tu envie de discuter ?',
        })}
        <div class="grid grid--2">
          ${CHARACTERS.map((character) => html`
            <article class="card person-card">
              <button type="button" class="person-card__top" data-action="profile" data-id="${character.id}" style="text-align:left">
                ${avatar(character, { size: 'lg', status: true })}
                <span>
                  <span class="person-card__name" style="display:block; font-weight:700">${character.name}</span>
                  <span class="person-card__meta" style="display:block">${characterMeta(character)}</span>
                  <span class="person-card__meta" style="display:block">${character.occupation}</span>
                </span>
              </button>
              <div>
                <p class="person-card__tagline">${character.tagline}</p>
                <p class="person-card__description">${character.description}</p>
              </div>
              <div class="cluster">${character.traits.map((trait) => html`<span class="chip">${trait}</span>`)}</div>
              <div class="person-card__footer">
                <span class="${isLevelInRange(level, character.levelRange) ? 'chip chip--green' : 'chip'}">Niveau ${levelRange(character)}</span>
                <span class="cluster">
                  <button type="button" class="btn btn--ghost btn--sm" data-action="profile" data-id="${character.id}">Profil</button>
                  <a class="btn btn--primary btn--sm" href="#/nouvelle/${character.id}">Discuter</a>
                </span>
              </div>
            </article>`)}
        </div>
      </div>`;
  },

  mount(view, ctx) {
    return onAction(view, 'click', {
      profile: (event, button) => openProfile(ctx, getCharacter(button.dataset.id)),
    });
  },
};
