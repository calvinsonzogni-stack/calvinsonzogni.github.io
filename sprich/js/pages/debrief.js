/**
 * Bilan d'une conversation : « Deine Unterhaltung ».
 * Ce que l'on peut retenir, et seulement les erreurs importantes, avec une
 * courte explication. Se met à jour tout seul si l'analyse est encore en cours.
 */
import { html, onAction, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { avatar, speakButton, starButton } from '../ui/components.js';
import { buildDebrief } from '../core/debrief.js';
import { describe } from '../core/conversation.js';
import { formatDayLabel, formatDuration } from '../core/dates.js';
import { pickEncounter } from '../core/encounter.js';
import { categoryLabel } from '../../data/index.js';

function conversationOf(ctx) {
  return ctx.state.conversations[ctx.params.id] ?? null;
}

function learnItem(item, character) {
  return html`
    <div class="learn-item">
      <div class="learn-item__main">
        <p class="learn-item__de" lang="de">${item.de} ${item.isNew ? html`<span class="chip chip--gold" style="vertical-align: 3px">Nouveau</span>` : ''}</p>
        <p class="learn-item__fr">${item.fr}</p>
        ${item.example ? html`<p class="learn-item__example" lang="de">« ${item.example} »</p>` : ''}
      </div>
      <div class="learn-item__tools">
        ${speakButton({ text: item.de, id: `learn-${item.key}`, gender: character.gender })}
        ${starButton({ key: item.key, favorite: item.favorite })}
      </div>
    </div>`;
}

function correction(error) {
  return html`
    <div class="correction">
      <div class="correction__line"><span class="correction__label">Tu as écrit</span><span class="correction__original" lang="de">${error.original}</span></div>
      <div class="correction__line"><span class="correction__label">${error.category === 'other_language' ? 'En allemand' : 'Plus naturel'}</span><span class="correction__fixed" lang="de">${error.correction}</span></div>
      ${error.explanation ? html`<p class="correction__explanation">${error.explanation}</p>` : ''}
      <div class="correction__footer">
        <span class="chip">${categoryLabel(error.category)}</span>
        ${speakButton({ text: error.correction, id: `fix-${error.correction}`, label: 'Écouter la phrase corrigée' })}
      </div>
    </div>`;
}

export default {
  nav: 'conversations',
  title: 'Bilan',
  live: true,

  prepare(ctx) {
    const conversation = conversationOf(ctx);
    if (!conversation || !describe(conversation).character) return { redirect: '/conversations' };
    return null;
  },

  render(ctx) {
    const conversation = conversationOf(ctx);
    const { character, scenario } = describe(conversation);
    const debrief = buildDebrief(conversation, ctx.state.vocabulary);
    const failed = conversation.analyses.filter((analysis) => analysis.status === 'failed').length;
    const newExpressions = debrief.items.filter((item) => item.isNew && item.type === 'expression').length;
    const newWords = debrief.items.filter((item) => item.isNew && item.type === 'word').length;
    const newLabel = [
      newExpressions ? plural(newExpressions, 'nouvelle expression', 'nouvelles expressions') : '',
      newWords ? plural(newWords, 'nouveau mot', 'nouveaux mots') : '',
    ].filter(Boolean).join(' · ');

    return html`
      <div class="page page--narrow">
        <a class="page-header__back" href="#/conversations">${icon('arrow-left')}<span>Conversations</span></a>
        <header class="debrief-header">
          ${avatar(character, { size: 'xl' })}
          <p class="page-header__eyebrow">${scenario.emoji} ${scenario.title} · ${character.city} · ${formatDayLabel(conversation.updatedAt)}</p>
          <h1 class="debrief-header__title" tabindex="-1" data-page-title>Deine Unterhaltung</h1>
          <p class="debrief-header__subtitle">Ta conversation avec ${character.name}</p>
          <div class="cluster" style="justify-content:center">
            <span class="chip">${icon('clock')} ${formatDuration(debrief.stats.duration)}</span>
            <span class="chip">💬 ${plural(debrief.stats.messages, 'message')}</span>
            <span class="chip">✍️ ${plural(debrief.stats.words, 'mot')} écrits</span>
            <span class="chip">Niveau ${conversation.level}</span>
          </div>
        </header>

        ${debrief.pending ? html`
          <div class="notice" role="status" style="margin-bottom: var(--space-6)">
            <span class="spinner" aria-hidden="true"></span>
            <span>Analyse de tes derniers messages… Le bilan se complète tout seul.</span>
          </div>` : ''}
        ${!debrief.pending && failed ? html`
          <div class="notice notice--warning" role="status" style="margin-bottom: var(--space-6)">
            ${icon('alert')}
            <span>${plural(failed, 'échange n’a', 'échanges n’ont')} pas pu être analysé${failed > 1 ? 's' : ''}. <button type="button" class="link" data-action="retry-analyses">Réessayer</button></span>
          </div>` : ''}

        <section class="section">
          <div class="section__header">
            <h2 class="section__title">🧠 Ce que tu peux retenir</h2>
            ${newLabel ? html`<span class="chip chip--gold">${newLabel}</span>` : ''}
          </div>
          ${debrief.items.length
            ? html`<div class="card">${debrief.items.map((item) => learnItem(item, character))}</div>`
            : html`<p class="notice">${debrief.pending ? 'Les expressions arrivent…' : 'Rien de particulier à noter cette fois-ci.'}</p>`}
        </section>

        <section class="section">
          <div class="section__header"><h2 class="section__title">✍️ Tes erreurs</h2>${debrief.errors.length ? html`<span class="section__hint">Les plus importantes seulement</span>` : ''}</div>
          ${debrief.errors.length
            ? html`<div class="card">${debrief.errors.map(correction)}</div>`
            : html`<p class="notice notice--success">${icon('check')} ${debrief.pending ? 'Rien d’important pour l’instant.' : 'Rien d’important à signaler : c’était fluide !'}</p>`}
          ${debrief.minorErrors.length ? html`
            <details class="disclosure" style="margin-top: var(--space-4)">
              <summary>${icon('chevron-right')} Petits détails (${debrief.minorErrors.length})</summary>
              <div class="card" style="margin-top: var(--space-3)">${debrief.minorErrors.map(correction)}</div>
            </details>` : ''}
        </section>

        ${debrief.facts.length ? html`
          <section class="section">
            <div class="section__header"><h2 class="section__title">💭 Ce que ${character.name} a retenu de toi</h2></div>
            <div class="facts">${debrief.facts.map((fact) => html`<span class="chip chip--blue">${fact}</span>`)}</div>
          </section>` : ''}

        <div class="debrief-actions">
          <button type="button" class="btn btn--primary" data-action="continue">Continuer avec ${character.name}</button>
          <button type="button" class="btn btn--secondary" data-action="random">🎲 Nouvelle rencontre</button>
          <a class="btn btn--ghost" href="#/vocabulaire">Mon vocabulaire</a>
        </div>
      </div>`;
  },

  mount(view, ctx) {
    const id = ctx.params.id;
    ctx.chat.resumePendingAnalyses(id);
    return onAction(view, 'click', {
      favorite: (event, button) => {
        const { key } = button.dataset;
        ctx.store.update((state) => {
          const entry = state.vocabulary[key];
          if (entry) entry.favorite = !entry.favorite;
        });
      },
      continue: () => {
        ctx.chat.resume(id);
        ctx.navigate(`/discussion/${id}`);
      },
      random: () => {
        const conversationId = ctx.chat.start({ ...pickEncounter({ level: ctx.state.settings.level }), mode: 'random' });
        ctx.navigate(`/discussion/${conversationId}`);
      },
      'retry-analyses': () => ctx.chat.retryFailedAnalyses(id),
    });
  },
};
