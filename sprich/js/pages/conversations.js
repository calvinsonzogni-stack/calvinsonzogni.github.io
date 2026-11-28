/**
 * Conversations : en cours et terminées, comme une boîte de réception.
 */
import { html } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { avatar, emptyState, pageHeader } from '../ui/components.js';
import { describe, isStarted } from '../core/conversation.js';
import { formatRelative } from '../core/dates.js';
import { truncate } from '../core/text.js';

function preview(conversation, character) {
  const last = conversation.messages.at(-1);
  if (!last) return `${character.name} va t’écrire…`;
  return last.role === 'user' ? `Toi : ${truncate(last.text, 90)}` : truncate(last.text, 90);
}

function row(conversation, now) {
  const { character, scenario } = describe(conversation);
  if (!character || !scenario) return '';
  return html`
    <a class="conversation-row" href="#/discussion/${conversation.id}">
      ${avatar(character, { status: conversation.status === 'active' })}
      <span class="conversation-row__main">
        <span class="conversation-row__top">
          <span class="conversation-row__name">${character.name}</span>
          <span class="conversation-row__scene">${scenario.emoji} ${scenario.title} · ${conversation.level}</span>
          <span class="conversation-row__time">${formatRelative(conversation.updatedAt, now)}</span>
        </span>
        <span class="conversation-row__preview" style="display:block" lang="de">${preview(conversation, character)}</span>
      </span>
      ${icon('chevron-right')}
    </a>`;
}

export default {
  nav: 'conversations',
  title: 'Conversations',
  live: true,

  render(ctx) {
    const now = Date.now();
    const conversations = Object.values(ctx.state.conversations)
      .filter((conversation) => isStarted(conversation) || conversation.status === 'active')
      .sort((a, b) => b.updatedAt - a.updatedAt);
    const active = conversations.filter((conversation) => conversation.status === 'active');
    const ended = conversations.filter((conversation) => conversation.status === 'ended');

    return html`
      <div class="page page--narrow">
        ${pageHeader({
          title: 'Conversations',
          subtitle: 'Reprends une discussion là où tu l’as laissée.',
          actions: html`<a class="btn btn--primary" href="#/nouvelle">${icon('plus')} Nouvelle</a>`,
        })}
        ${conversations.length ? '' : emptyState({
          emoji: '💬',
          title: 'Aucune conversation pour l’instant',
          text: 'Choisis un lieu et une personne, ou tente une rencontre aléatoire.',
          action: { href: '#/nouvelle', label: 'Commencer à parler' },
        })}
        ${active.length ? html`
          <section class="section">
            <div class="section__header"><h2 class="section__title">En cours</h2></div>
            <div class="card conversation-list">${active.map((conversation) => row(conversation, now))}</div>
          </section>` : ''}
        ${ended.length ? html`
          <section class="section">
            <div class="section__header"><h2 class="section__title">Terminées</h2><span class="section__hint">Ouvre-en une pour revoir le bilan ou la reprendre.</span></div>
            <div class="card conversation-list">${ended.map((conversation) => row(conversation, now))}</div>
          </section>` : ''}
      </div>`;
  },
};
