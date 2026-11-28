/**
 * Mon vocabulaire : les mots et expressions rencontrés en conversation.
 */
import { html, onAction, render, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { emptyState, pageHeader, speakButton, starButton } from '../ui/components.js';
import { listVocabulary, occurrenceCount, VOCABULARY_FILTERS, VOCABULARY_SORTS } from '../core/vocabulary.js';
import { formatRelative } from '../core/dates.js';
import { getCharacter } from '../../data/index.js';

const view = { filter: 'all', sort: 'recent', query: '' }; // conservé pendant la session

function item(entry) {
  const character = getCharacter(entry.characterId);
  const count = occurrenceCount(entry);
  return html`
    <article class="learn-item">
      <div class="learn-item__main">
        <p class="learn-item__de" lang="de">${entry.de}</p>
        <p class="learn-item__fr">${entry.fr}</p>
        ${entry.example ? html`<p class="learn-item__example" lang="de">« ${entry.example} »</p>` : ''}
        ${entry.exampleFr ? html`<p class="person-card__meta">${entry.exampleFr}</p>` : ''}
        <div class="vocab-item__meta">
          <span class="chip">${entry.type === 'expression' ? 'Expression' : 'Mot'}</span>
          <span>${[
            `Rencontré ${count > 1 ? `${count} fois` : 'une fois'}`,
            character ? `avec ${character.name}` : '',
            formatRelative(entry.lastSeenAt),
          ].filter(Boolean).join(' · ')}</span>
        </div>
      </div>
      <div class="learn-item__tools">
        ${speakButton({ text: entry.de, id: `vocab-${entry.key}`, gender: character?.gender ?? '' })}
        ${starButton({ key: entry.key, favorite: entry.favorite })}
      </div>
    </article>`;
}

function listHtml(ctx) {
  const all = Object.keys(ctx.state.vocabulary).length;
  const entries = listVocabulary(ctx.state.vocabulary, view);
  if (!entries.length) {
    return html`<p class="notice">${icon('search')} ${view.filter === 'favorite' && !view.query ? 'Aucun favori pour l’instant : touche ⭐ pour en ajouter.' : 'Aucun résultat.'}</p>`;
  }
  return html`
    <p class="section__hint" style="margin-bottom: var(--space-3)">${entries.length === all ? plural(all, 'élément') : `${entries.length} sur ${all}`}</p>
    <div class="card">${entries.map(item)}</div>`;
}

export default {
  nav: 'vocabulary',
  title: 'Mon vocabulaire',

  render(ctx) {
    const entries = Object.values(ctx.state.vocabulary);
    const header = pageHeader({
      title: '📚 Mon vocabulaire',
      subtitle: entries.length
        ? `${plural(entries.length, 'mot ou expression', 'mots et expressions')} rencontrés dans tes conversations.`
        : 'Les mots et expressions de tes conversations apparaîtront ici.',
    });
    if (!entries.length) {
      return html`
        <div class="page page--narrow">
          ${header}
          ${emptyState({ emoji: '📚', title: 'Ton vocabulaire est encore vide', text: 'Discute un peu : les expressions utiles sont repérées automatiquement, sans interrompre la conversation.', action: { href: '#/nouvelle', label: 'Commencer à parler' } })}
        </div>`;
    }
    return html`
      <div class="page page--narrow">
        ${header}
        <div class="vocab-toolbar">
          <label class="search">
            <span class="visually-hidden">Rechercher</span>
            ${icon('search')}
            <input class="input" type="search" data-search placeholder="Rechercher en allemand ou en français" value="${view.query}">
          </label>
          <div class="vocab-toolbar__filters">
            <div class="cluster" role="group" aria-label="Filtrer">
              ${VOCABULARY_FILTERS.map((filter) => html`<button type="button" class="chip" data-action="filter" data-value="${filter.id}" aria-pressed="${String(view.filter === filter.id)}">${filter.label}</button>`)}
            </div>
            <label>
              <span class="visually-hidden">Trier</span>
              <select class="select" data-sort>
                ${VOCABULARY_SORTS.map((sort) => html`<option value="${sort.id}" ${view.sort === sort.id ? 'selected' : ''}>${sort.label}</option>`)}
              </select>
            </label>
          </div>
        </div>
        <div data-list>${listHtml(ctx)}</div>
      </div>`;
  },

  mount(root, ctx) {
    const list = root.querySelector('[data-list]');
    if (!list) return null;
    const refresh = () => render(list, listHtml(ctx));

    root.querySelector('[data-search]').addEventListener('input', (event) => {
      view.query = event.target.value;
      refresh();
    });
    root.querySelector('[data-sort]').addEventListener('change', (event) => {
      view.sort = event.target.value;
      refresh();
    });

    return onAction(root, 'click', {
      filter: (event, button) => {
        view.filter = button.dataset.value;
        root.querySelectorAll('[data-action="filter"]').forEach((chip) => chip.setAttribute('aria-pressed', String(chip === button)));
        refresh();
      },
      favorite: (event, button) => {
        const { key } = button.dataset;
        let favorite = false;
        ctx.store.update((state) => {
          const entry = state.vocabulary[key];
          if (entry) {
            entry.favorite = !entry.favorite;
            favorite = entry.favorite;
          }
        });
        if (view.filter === 'favorite') refresh();
        else {
          button.setAttribute('aria-pressed', String(favorite));
          button.setAttribute('aria-label', favorite ? 'Retirer des favoris' : 'Ajouter aux favoris');
        }
      },
    });
  },
};
