/**
 * Nouvelle conversation : choisir le niveau, puis un lieu (et une personne),
 * ou laisser le hasard décider. Avec /nouvelle/:characterId, la personne est
 * déjà choisie : il ne reste que le lieu.
 */
import { html, onAction, render } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { avatar, characterMeta, levelRange, levelSegmented, openSheet, pageHeader, selectSegment } from '../ui/components.js';
import { pickEncounter } from '../core/encounter.js';
import { charactersForScenario, getCharacter, getLevel, getScenario, isLevelInRange, SCENARIOS, scenariosForCharacter } from '../../data/index.js';

function connectionNotice(ctx) {
  const { status, error } = ctx.connection.state;
  if (status === 'ok' || status === 'unknown' || status === 'checking') return '';
  const message = status === 'not_ready'
    ? 'Le serveur de conversation n’a pas encore de clé API.'
    : error?.message ?? 'Le serveur de conversation est injoignable.';
  return html`
    <div class="notice notice--warning" role="status">
      ${icon('wifi')}
      <span>${message} <a class="link" href="#/parametres">Vérifier la connexion</a></span>
    </div>`;
}

function personRow(character, level) {
  const recommended = isLevelInRange(level, character.levelRange);
  return html`
    <button type="button" class="person-row" data-person="${character.id}">
      ${avatar(character)}
      <span class="person-row__main">
        <span class="person-row__name">${character.name} <span class="person-card__meta">· ${characterMeta(character)}</span></span>
        <span class="person-row__text" style="display:block">${character.tagline}</span>
      </span>
      <span class="${recommended ? 'chip chip--green' : 'chip'}" title="Niveau conseillé">${levelRange(character)}</span>
    </button>`;
}

export default {
  nav: 'home',
  title: 'Nouvelle conversation',

  prepare(ctx) {
    if (ctx.params.characterId && !getCharacter(ctx.params.characterId)) return { redirect: '/nouvelle' };
    return null;
  },

  render(ctx) {
    const { level } = ctx.state.settings;
    const character = ctx.params.characterId ? getCharacter(ctx.params.characterId) : null;
    const scenarios = character ? scenariosForCharacter(character.id) : SCENARIOS;

    return html`
      <div class="page">
        ${pageHeader({
          title: character ? `Discuter avec ${character.name}` : 'Nouvelle conversation',
          subtitle: character ? 'Où vous rencontrez-vous ?' : 'Choisis un lieu… ou laisse le hasard décider.',
          back: character ? { href: '#/personnes', label: 'Choisir quelqu’un' } : null,
        })}
        <div data-connection-notice style="margin-bottom: var(--space-6)" ${connectionNotice(ctx) ? '' : 'hidden'}>${connectionNotice(ctx)}</div>

        <section class="section">
          <div class="level-picker">
            <div class="section__header" style="margin-bottom: var(--space-2)"><h2 class="section__title">Ton niveau</h2></div>
            ${levelSegmented(level)}
            <p class="level-picker__summary" data-level-summary>${getLevel(level).summary}${character && !isLevelInRange(level, character.levelRange) ? ` · Niveau conseillé avec ${character.name} : ${levelRange(character)}.` : ''}</p>
          </div>
        </section>

        ${character ? html`
          <section class="section">
            <div class="card selected-person">
              ${avatar(character, { size: 'lg', status: true })}
              <div class="row__main">
                <p class="person-card__name">${character.name}</p>
                <p class="person-card__meta">${characterMeta(character)} · ${character.occupation}</p>
                <p class="person-card__description">${character.tagline}</p>
              </div>
              <a class="btn btn--ghost btn--sm" href="#/personnes">Changer</a>
            </div>
          </section>` : html`
          <section class="section">
            <button type="button" class="card card--interactive random-card" data-action="random">
              <span class="random-card__dice" aria-hidden="true">🎲</span>
              <span class="row__main">
                <span class="random-card__title" style="display:block; font-weight:700">Rencontre aléatoire</span>
                <span class="random-card__text" style="display:block">Une personne, une ville, un contexte : tu ne sais pas qui tu vas rencontrer.</span>
              </span>
              ${icon('arrow-right')}
            </button>
          </section>`}

        <section class="section">
          <div class="section__header">
            <h2 class="section__title">${character ? 'Choisis le lieu' : 'Ou choisis un lieu'}</h2>
            ${character ? html`<button type="button" class="section__link" data-action="surprise-place">Au hasard</button>` : html`<a class="section__link" href="#/personnes">Choisir quelqu’un</a>`}
          </div>
          <div class="grid grid--3">
            ${scenarios.map((scenario) => html`
              <button type="button" class="card card--interactive scenario-card" data-action="scenario" data-scenario="${scenario.id}">
                <span class="scenario-card__emoji" aria-hidden="true">${scenario.emoji}</span>
                <span class="scenario-card__title">${scenario.title}</span>
                <span class="scenario-card__text">${scenario.summary}</span>
              </button>`)}
          </div>
        </section>
      </div>`;
  },

  mount(view, ctx) {
    const character = ctx.params.characterId ? getCharacter(ctx.params.characterId) : null;

    function begin({ characterId, scenarioId, situationId, level, mode }) {
      const id = ctx.chat.start({ characterId, scenarioId, situationId, level: level ?? ctx.state.settings.level, mode });
      ctx.navigate(`/discussion/${id}`);
    }

    function choosePerson(scenarioId) {
      const scenario = getScenario(scenarioId);
      const { level } = ctx.state.settings;
      const people = charactersForScenario(scenarioId)
        .sort((a, b) => Number(isLevelInRange(level, b.levelRange)) - Number(isLevelInRange(level, a.levelRange)));
      openSheet({
        title: `${scenario.emoji} ${scenario.title} · avec qui ?`,
        content: html`
          <div class="stack" style="gap: 2px">
            <button type="button" class="person-row" data-person="">
              <span class="avatar" style="--from: var(--surface-3); --to: var(--surface-2); color: var(--text)" aria-hidden="true">🎲</span>
              <span class="person-row__main">
                <span class="person-row__name">Surprends-moi</span>
                <span class="person-row__text" style="display:block">Quelqu’un que tu ne connais pas encore.</span>
              </span>
            </button>
            ${people.map((person) => personRow(person, level))}
          </div>`,
        onMount(body, close) {
          body.addEventListener('click', (event) => {
            const option = event.target.closest('[data-person]');
            if (!option) return;
            close();
            const characterId = option.dataset.person
              || people[Math.floor(Math.random() * people.length)].id;
            begin({ characterId, scenarioId, mode: option.dataset.person ? 'chosen' : 'random' });
          });
        },
      });
    }

    // L'état de la connexion peut arriver après l'affichage de la page.
    const noticeSlot = view.querySelector('[data-connection-notice]');
    const offConnection = ctx.connection.subscribe(() => {
      const notice = connectionNotice(ctx);
      render(noticeSlot, notice);
      noticeSlot.hidden = !notice;
    });

    const offActions = onAction(view, 'click', {
      'set-level': (event, button) => {
        const level = button.dataset.value;
        ctx.store.update((state) => {
          state.settings.level = level;
        });
        selectSegment(view, 'level', level);
        const hint = character && !isLevelInRange(level, character.levelRange) ? ` · Niveau conseillé avec ${character.name} : ${levelRange(character)}.` : '';
        view.querySelector('[data-level-summary]').textContent = getLevel(level).summary + hint;
      },
      random: () => begin({ ...pickEncounter({ level: ctx.state.settings.level }), mode: 'random' }),
      scenario: (event, button) => {
        if (character) begin({ characterId: character.id, scenarioId: button.dataset.scenario });
        else choosePerson(button.dataset.scenario);
      },
      'surprise-place': () => {
        const scenarios = scenariosForCharacter(character.id);
        begin({ characterId: character.id, scenarioId: scenarios[Math.floor(Math.random() * scenarios.length)].id });
      },
    });

    return () => {
      offActions();
      offConnection();
    };
  },
};
