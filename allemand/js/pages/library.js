/**
 * Bibliothèque de cours, consultable indépendamment des exercices.
 * Routes : #/cours · #/cours/:category · #/cours/:category/:id
 */
import {
  LIBRARY_CATEGORIES, LEVELS, getLevel, getVerb, getGrammar, displayGerman,
} from '../../data/index.js';
import { html, pluralize } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { pageHeader, vocabularyTable, grammarCard, emptyState } from '../ui/components.js';
import { explanationCard, conjugationCard, examplesCard, quizLock } from '../ui/lesson-blocks.js';
import { conjugationTable, grammarByCategory, verbList, vocabularyThemes, vocabularyTheme } from '../core/lesson.js';

const category = (id) => LIBRARY_CATEGORIES.find((c) => c.id === id);

function categoryIcon(iconName) {
  return iconName === 'type' ? html`<span class="category-card__aa" aria-hidden="true">Aa</span>` : icon(iconName);
}

function backLink(href, label) {
  return html`<nav class="lesson__back" aria-label="Retour"><a class="btn-back" href="${href}">${icon('arrow-left')} ${label}</a></nav>`;
}

function levelSelect(current) {
  return html`
    <div class="level-select">
      <label class="visually-hidden" for="level">Niveau</label>
      <select id="level" class="select" data-action="level">
        ${LEVELS.map((level) => html`
          <option value="${level.id}" ${level.id === current ? html`selected` : ''} ${level.available ? '' : html`disabled`}>
            ${level.label} – ${level.name}${level.available ? '' : ' (bientôt)'}
          </option>`)}
      </select>
    </div>`;
}

/* ——— Accueil de la bibliothèque ——— */

function renderIndex(state) {
  const level = getLevel(state.settings.level);
  return html`
    ${pageHeader({
      icon: 'layers',
      title: 'Cours d’allemand',
      subtitle: `Tout le cours du niveau ${level.label}, classé par thème.`,
      aside: levelSelect(level.id),
    })}
    <ul class="category-grid" role="list">
      ${LIBRARY_CATEGORIES.map((item, i) => html`
        <li class="animate-in" style="animation-delay: ${i * 40}ms">
          <a class="card card-link category-card" href="#/cours/${item.id}">
            <span class="category-card__icon">${categoryIcon(item.icon)}</span>
            <span class="category-card__title">${item.title}</span>
            <span class="category-card__text">${item.description}</span>
            <span class="category-card__arrow">${icon('arrow-right')}</span>
          </a>
        </li>`)}
    </ul>`;
}

/* ——— Une rubrique ——— */

function topicList(points, categoryId) {
  return html`
    <ul class="topic-list" role="list">
      ${points.map((point) => html`
        <li>
          <a class="card card-link topic" href="#/cours/${categoryId}/${point.id}">
            <span class="topic__body">
              <span class="topic__title">${point.title}</span>
              <span class="topic__summary">${point.summary}</span>
            </span>
            ${icon('chevron-right')}
          </a>
        </li>`)}
    </ul>`;
}

function renderCategory(cat) {
  let body;
  if (cat.id === 'verbes') {
    body = html`
      <h2 class="section-title">Les règles</h2>
      ${topicList(grammarByCategory('verbes'), 'verbes')}
      <h2 class="section-title">Les verbes</h2>
      <ul class="verb-grid" role="list">
        ${verbList().map((verb) => html`
          <li>
            <a class="card card-link verb-tile" href="#/cours/verbes/${verb.id}">
              <span class="verb-tile__de" lang="de">${verb.infinitive}</span>
              <span class="verb-tile__fr">${verb.fr}</span>
              ${verb.kind !== 'régulier' ? html`<span class="badge">${verb.kind}</span>` : ''}
            </a>
          </li>`)}
      </ul>`;
  } else if (cat.id === 'vocabulaire') {
    body = html`
      <ul class="theme-grid" role="list">
        ${vocabularyThemes().map((theme) => html`
          <li>
            <a class="card card-link theme-tile" href="#/cours/vocabulaire/${theme.id}">
              <span class="theme-tile__title">${theme.label}</span>
              <span class="theme-tile__count">${pluralize(theme.words.length, 'mot')}</span>
              <span class="theme-tile__sample" lang="de">${theme.words.slice(0, 3).map((w) => displayGerman(w)).join(' · ')}</span>
            </a>
          </li>`)}
      </ul>`;
  } else {
    body = topicList(grammarByCategory(cat.id), cat.id);
  }

  return html`
    ${backLink('#/cours', 'Tous les cours')}
    ${pageHeader({ icon: cat.icon === 'type' ? 'book' : cat.icon, title: cat.title, subtitle: cat.description })}
    <div class="stack stack--lg">${body}</div>`;
}

/* ——— Une fiche ——— */

function renderVerb(verb) {
  return html`
    ${backLink('#/cours/verbes', 'Les verbes')}
    ${pageHeader({ icon: 'play', title: html`Le verbe <span lang="de">${verb.infinitive}</span> <span class="lesson__subtitle">(${verb.fr})</span>` })}
    <div class="lesson-grid">
      <div class="lesson-grid__col">
        ${explanationCard({ lines: [{ de: verb.infinitive, fr: verb.fr }], notes: [verb.note] })}
        ${conjugationCard(verb, conjugationTable(verb))}
      </div>
      <div class="lesson-grid__col">${examplesCard(verb.examples)}</div>
    </div>`;
}

function renderTheme(theme) {
  return html`
    ${backLink('#/cours/vocabulaire', 'Le vocabulaire')}
    ${pageHeader({ icon: 'book', title: theme.label, subtitle: pluralize(theme.words.length, 'mot') })}
    <section class="card">
      ${vocabularyTable(theme.words.map((w) => ({ de: displayGerman(w, { withPlural: true }), fr: w.fr })), { caption: theme.label })}
    </section>`;
}

function renderGrammar(point, cat) {
  return html`
    ${backLink(`#/cours/${cat.id}`, cat.title)}
    ${pageHeader({ icon: 'layers', title: point.title })}
    <div class="stack stack--lg">
      ${grammarCard(point)}
      ${examplesCard(point.examples)}
    </div>`;
}

function notFound() {
  return emptyState({
    icon: 'info',
    title: 'Ce cours n’existe pas.',
    text: 'Il a peut-être été déplacé.',
    action: html`<a class="btn btn--secondary" href="#/cours">${icon('arrow-left')} Tous les cours</a>`,
  });
}

export default {
  nav: 'library',
  practice: true,

  title({ params }) {
    return category(params.category)?.title ?? 'Cours';
  },

  render({ state, params }) {
    if (state.session?.phase === 'quiz') return quizLock();
    const cat = params.category ? category(params.category) : null;
    if (!params.category) return renderIndex(state);
    if (!cat) return notFound();
    if (!params.id) return renderCategory(cat);

    if (cat.id === 'vocabulaire') {
      const theme = vocabularyTheme(params.id);
      return theme ? renderTheme(theme) : notFound();
    }
    if (cat.id === 'verbes' && getVerb(params.id)) return renderVerb(getVerb(params.id));
    const point = getGrammar(params.id);
    return point && point.category === cat.id ? renderGrammar(point, cat) : notFound();
  },

  mount(root, { store }) {
    const select = root.querySelector('[data-action="level"]');
    if (!select) return null;
    const onChange = () => store.update((state) => { state.settings.level = select.value; });
    select.addEventListener('change', onChange);
    return () => select.removeEventListener('change', onChange);
  },
};

