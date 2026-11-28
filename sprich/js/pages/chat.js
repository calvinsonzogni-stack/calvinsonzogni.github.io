/**
 * Discussion : la page principale de l'application.
 *
 * Le fil est mis à jour de façon incrémentale (les nouveaux messages sont
 * ajoutés, rien n'est redessiné) : défilement, traductions ouvertes et lecture
 * audio en cours sont conservés.
 */
import { html, fragment, render, onAction, cx } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { avatar, openSheet, segmented, selectSegment, confirmDialog, SPEEDS } from '../ui/components.js';
import { characterMessage, flagButton, toggleTranslation, typingIndicator, userMessage } from '../ui/messages.js';
import { openProfile } from '../ui/profile.js';
import { describe, errorsForMessage, isStarted } from '../core/conversation.js';
import { dayKey, formatClock, formatDayLabel } from '../core/dates.js';
import { recognitionErrorMessage } from '../services/recognition.js';
import { categoryLabel, getLevel, LEVELS } from '../../data/index.js';

const NEAR_BOTTOM_PX = 160;
const UMLAUTS = ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'];
const SETTINGS_ERRORS = new Set(['access_code_required', 'not_configured', 'no_server', 'unreachable', 'origin_not_allowed', 'server_misconfigured']);

function conversationOf(ctx) {
  return ctx.state.conversations[ctx.params.id] ?? null;
}

function importantErrors(conversation, messageId) {
  return errorsForMessage(conversation, messageId).filter((error) => error.importance !== 'low');
}

function messageNode(ctx, conversation, index, translated) {
  const { character } = describe(conversation);
  const message = conversation.messages[index];
  const previous = conversation.messages[index - 1];
  const next = conversation.messages[index + 1];
  const first = !previous || previous.role !== message.role || dayKey(previous.at) !== dayKey(message.at);
  const last = !next || next.role !== message.role;
  if (message.role === 'character') {
    return characterMessage({ id: message.id, text: message.text, fr: message.fr, character, first, last, translated: translated.has(message.id) });
  }
  const flagged = ctx.state.settings.corrections === 'subtle' && importantErrors(conversation, message.id).length > 0;
  return userMessage({ id: message.id, text: message.text, first, last, time: formatClock(message.at), flagged });
}

function threadHtml(ctx, conversation, translated) {
  return conversation.messages.map((message, index) => {
    const previous = conversation.messages[index - 1];
    const separator = !previous || dayKey(previous.at) !== dayKey(message.at)
      ? html`<div class="day-separator" data-day="${dayKey(message.at)}">${formatDayLabel(message.at)}</div>`
      : '';
    return html`${separator}${messageNode(ctx, conversation, index, translated)}`;
  });
}

function statusLine(character, typing) {
  return typing
    ? html`${character.name} écrit…`
    : html`<span class="online-dot" aria-hidden="true"></span>En ligne · ${character.city}`;
}

function composerHtml(conversation, character) {
  if (conversation.status === 'ended') {
    return html`
      <div class="composer__inner composer__ended">
        <span>Conversation terminée.</span>
        <a class="btn btn--primary btn--sm" href="#/bilan/${conversation.id}">Voir le bilan</a>
        <button type="button" class="btn btn--secondary btn--sm" data-action="resume">Reprendre avec ${character.name}</button>
      </div>`;
  }
  return html`
    <div class="composer__inner">
      <div class="composer__keys" data-keys hidden>
        ${UMLAUTS.map((char) => html`<button type="button" class="composer__key" data-action="insert" data-char="${char}" tabindex="-1">${char}</button>`)}
      </div>
      <form class="composer__bar" data-composer autocomplete="off">
        <button type="button" class="icon-btn composer__mic" data-action="mic" aria-label="Dicter en allemand" title="Dicter en allemand">${icon('mic')}</button>
        <button type="button" class="icon-btn" data-action="speak-draft" aria-label="Prononcer mon message" title="Prononcer mon message">${icon('volume')}</button>
        <label class="composer__field">
          <span class="visually-hidden">Ton message en allemand</span>
          <textarea class="composer__input" name="message" rows="1" lang="de" spellcheck="false" autocapitalize="sentences"
            enterkeyhint="send" placeholder="Écris ton message en allemand…" maxlength="1200"></textarea>
        </label>
        <button type="submit" class="icon-btn composer__send" data-send aria-label="Envoyer" title="Envoyer" disabled>${icon('send')}</button>
      </form>
    </div>`;
}

export default {
  nav: 'conversations',
  chat: true,
  title(ctx) {
    const conversation = conversationOf(ctx);
    return conversation ? `${describe(conversation).character.name} · Discussion` : 'Discussion';
  },

  prepare(ctx) {
    const conversation = conversationOf(ctx);
    if (!conversation || !describe(conversation).character) return { redirect: '/conversations' };
    return null;
  },

  render(ctx) {
    const conversation = conversationOf(ctx);
    const { character, scenario, scene } = describe(conversation);
    const translated = new Set(ctx.state.settings.autoTranslate ? conversation.messages.map((message) => message.id) : []);
    ctx.pageState = { translated };
    const status = ctx.chat.status(conversation.id);

    return html`
      <section class="chat" aria-label="Discussion avec ${character.name}">
        <header class="chat__header">
          <a class="icon-btn" href="#/conversations" aria-label="Retour aux conversations">${icon('arrow-left')}</a>
          <button type="button" class="chat__person" data-action="profile" aria-label="Voir le profil de ${character.name}">
            ${avatar(character, { size: 'sm', status: true })}
            <span class="chat__identity">
              <span class="chat__name" data-page-title tabindex="-1">${character.name}</span>
              <span class="${cx('chat__status', status.typing && 'is-typing')}" data-status aria-live="polite">${statusLine(character, status.typing)}</span>
            </span>
          </button>
          <div class="chat__tools">
            <button type="button" class="level-button" data-action="level" aria-label="Niveau de la conversation : ${conversation.level}" title="${getLevel(conversation.level).name}">
              <span data-level-label>${conversation.level}</span>${icon('chevron-down')}
            </button>
            <button type="button" class="icon-btn" data-action="menu" aria-label="Options de la conversation">${icon('more')}</button>
          </div>
        </header>

        <div class="chat__scroll" data-scroll>
          <div class="chat__thread">
            <div class="scene-card">
              <div class="scene-card__top">
                <span class="chip">${scenario.emoji} ${scenario.title}</span>
                ${conversation.mode === 'random' ? html`<span class="chip chip--gold">🎲 Rencontre aléatoire</span>` : ''}
              </div>
              <p class="scene-card__text">${scene}</p>
            </div>
            <div class="chat__messages" data-messages>${threadHtml(ctx, conversation, translated)}</div>
            <div class="chat__tail" data-tail aria-live="polite"></div>
            <button type="button" class="btn btn--secondary btn--sm jump-to-latest" data-action="jump" hidden>${icon('arrow-down')} Nouveaux messages</button>
          </div>
        </div>

        <footer class="composer" data-composer-root>${composerHtml(conversation, character)}</footer>
      </section>`;
  },

  mount(view, ctx) {
    const id = ctx.params.id;
    const { translated } = ctx.pageState;
    const scroller = view.querySelector('[data-scroll]');
    const list = view.querySelector('[data-messages]');
    const tail = view.querySelector('[data-tail]');
    const jump = view.querySelector('[data-action="jump"]');
    const composerRoot = view.querySelector('[data-composer-root]');
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    let renderedCount = conversationOf(ctx).messages.length;
    let renderedStatus = '';
    let dictationBase = '';
    let lastErrorShown = null;

    const character = () => describe(conversationOf(ctx)).character;
    const textarea = () => composerRoot.querySelector('textarea');

    /* ——— Défilement ——— */
    const nearBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < NEAR_BOTTOM_PX;
    function scrollToBottom({ smooth = true } = {}) {
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
      jump.hidden = true;
    }
    scroller.addEventListener('scroll', () => {
      if (nearBottom()) jump.hidden = true;
    }, { passive: true });

    /* ——— Synchronisation avec l'état ——— */
    function syncMessages() {
      const conversation = conversationOf(ctx);
      if (!conversation) return;
      const stick = nearBottom();
      const { messages } = conversation;
      for (let index = renderedCount; index < messages.length; index += 1) {
        const message = messages[index];
        const previous = messages[index - 1];
        if (ctx.state.settings.autoTranslate && message.role === 'character') translated.add(message.id);
        if (previous && previous.role === message.role && dayKey(previous.at) === dayKey(message.at)) {
          // Le message précédent n'est plus le dernier de son groupe.
          const previousNode = list.querySelector(`[data-message-id="${previous.id}"]`);
          previousNode?.classList.remove('is-last');
          previousNode?.querySelector('.msg__meta')?.remove();
        }
        if (!previous || dayKey(previous.at) !== dayKey(message.at)) {
          list.append(fragment(html`<div class="day-separator">${formatDayLabel(message.at)}</div>`));
        }
        list.append(fragment(messageNode(ctx, conversation, index, translated)));
      }
      const added = messages.length > renderedCount;
      renderedCount = messages.length;
      syncFlags(conversation);
      if (added) {
        if (stick || messages.at(-1)?.role === 'user') scrollToBottom();
        else jump.hidden = false;
      }
    }

    function syncFlags(conversation) {
      if (ctx.state.settings.corrections !== 'subtle') return;
      for (const message of conversation.messages) {
        if (message.role !== 'user') continue;
        const node = list.querySelector(`[data-message-id="${message.id}"]`);
        if (node && !node.querySelector('.msg__flag') && importantErrors(conversation, message.id).length) {
          node.prepend(fragment(flagButton(message.id)));
        }
      }
    }

    function syncTail() {
      const conversation = conversationOf(ctx);
      if (!conversation) return;
      const status = ctx.chat.status(id);
      const who = character();
      const key = `${status.typing}|${status.error?.code ?? ''}|${conversation.leaving}|${conversation.status}`;
      const statusNode = view.querySelector('[data-status]');
      render(statusNode, statusLine(who, status.typing));
      statusNode.classList.toggle('is-typing', status.typing);
      if (key === renderedStatus) return;
      renderedStatus = key;
      const stick = nearBottom();

      let content = '';
      if (status.typing) {
        content = typingIndicator(who, { continued: conversation.messages.at(-1)?.role === 'character' });
      } else if (status.error) {
        const needsSettings = SETTINGS_ERRORS.has(status.error.code);
        content = html`
          <div class="chat__notice chat__notice--error" role="alert">
            ${icon('alert')}
            <span>${status.error.code === 'refused' ? `${who.name} n’a pas répondu à ce message. Essaie de le formuler autrement.` : `${who.name} n’a pas pu répondre. ${status.error.message}`}</span>
            ${status.error.code === 'refused' ? '' : html`<button type="button" class="btn btn--secondary btn--sm" data-action="retry">${icon('retry')} Réessayer</button>`}
            ${needsSettings ? html`<a class="btn btn--ghost btn--sm" href="#/parametres">Paramètres</a>` : ''}
          </div>`;
        if (lastErrorShown !== status.error) {
          lastErrorShown = status.error;
          if (status.error.code === 'access_code_required') ctx.toast('Ajoute le code d’accès dans les paramètres.');
        }
      } else if (conversation.leaving && conversation.status === 'active') {
        content = html`
          <div class="chat__notice">
            <span>👋 ${who.name} a dû partir.</span>
            <button type="button" class="btn btn--primary btn--sm" data-action="end">Voir le bilan</button>
          </div>`;
      }
      render(tail, content);
      if (stick || status.typing) scrollToBottom();
    }

    function syncComposer() {
      const conversation = conversationOf(ctx);
      const ended = conversation.status === 'ended';
      const hasForm = Boolean(composerRoot.querySelector('[data-composer]'));
      if (ended === hasForm) {
        render(composerRoot, composerHtml(conversation, character()));
        bindComposer();
      }
    }

    /* ——— Zone de saisie ——— */
    function autosize() {
      const input = textarea();
      if (!input) return;
      input.style.height = 'auto';
      input.style.height = `${Math.min(input.scrollHeight, 140)}px`;
      composerRoot.querySelector('[data-send]').disabled = !input.value.trim();
    }

    function send() {
      const input = textarea();
      const text = input?.value.trim();
      if (!text) return;
      ctx.recognition.stop();
      ctx.chat.send(id, text);
      input.value = '';
      autosize();
      if (!coarse) input.focus();
    }

    function bindComposer() {
      const form = composerRoot.querySelector('[data-composer]');
      if (!form) return;
      const input = textarea();
      const keys = composerRoot.querySelector('[data-keys]');
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        send();
      });
      input.addEventListener('input', autosize);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.shiftKey && !coarse && !event.isComposing) {
          event.preventDefault();
          send();
        }
      });
      input.addEventListener('focus', () => {
        keys.hidden = false;
      });
      input.addEventListener('blur', () => {
        // Laisse le temps de cliquer sur une touche ä ö ü ß.
        setTimeout(() => {
          if (document.activeElement !== input && !keys.contains(document.activeElement)) keys.hidden = true;
        }, 150);
      });
      // Les touches ne doivent pas retirer le focus du champ.
      keys.addEventListener('pointerdown', (event) => event.preventDefault());
      if (!ctx.recognition.isAvailable()) {
        composerRoot.querySelector('[data-action="mic"]').title = 'La dictée n’est pas disponible sur ce navigateur';
      }
      if (!ctx.speech.isAvailable()) composerRoot.querySelector('[data-action="speak-draft"]').hidden = true;
    }

    function insertAtCaret(char) {
      const input = textarea();
      const { selectionStart: start, selectionEnd: end, value } = input;
      input.value = value.slice(0, start) + char + value.slice(end);
      input.setSelectionRange(start + char.length, start + char.length);
      input.focus();
      autosize();
    }

    function toggleDictation(button) {
      if (!ctx.recognition.isAvailable()) {
        ctx.toast('La dictée vocale n’est pas disponible sur ce navigateur (essaie Chrome, Edge ou Safari).');
        return;
      }
      if (ctx.recognition.listening) {
        ctx.recognition.stop();
        return;
      }
      const input = textarea();
      dictationBase = input.value.trim() ? `${input.value.trim()} ` : '';
      const started = ctx.recognition.start({
        onText(text) {
          input.value = dictationBase + text;
          autosize();
        },
        onEnd(error) {
          button.classList.remove('is-listening');
          button.setAttribute('aria-label', 'Dicter en allemand');
          if (error && error !== 'aborted') ctx.toast(recognitionErrorMessage(error));
          if (!coarse) input.focus();
        },
      });
      if (started) {
        button.classList.add('is-listening');
        button.setAttribute('aria-label', 'Arrêter la dictée');
      }
    }

    /* ——— Feuilles : niveau, options, corrections ——— */
    function openLevelSheet() {
      const conversation = conversationOf(ctx);
      openSheet({
        title: 'Niveau de la conversation',
        content: html`
          <div class="group" role="radiogroup" aria-label="Niveau">
            ${LEVELS.map((level) => html`
              <button type="button" class="row radio-row" role="radio" aria-checked="${String(level.id === conversation.level)}" data-level="${level.id}">
                <span class="radio-mark">${icon('check')}</span>
                <span class="row__main"><span class="row__label">${level.id} · ${level.name}</span><span class="row__hint" style="display:block">${level.summary}</span></span>
              </button>`)}
          </div>
          <p class="group-note">${character().name} s’adapte dès son prochain message.</p>`,
        onMount(body, close) {
          body.addEventListener('click', (event) => {
            const option = event.target.closest('[data-level]');
            if (!option) return;
            ctx.chat.setLevel(id, option.dataset.level);
            view.querySelector('[data-level-label]').textContent = option.dataset.level;
            ctx.toast(`Niveau ${option.dataset.level} pour la suite`);
            close();
          });
        },
      });
    }

    function openMenu() {
      const conversation = conversationOf(ctx);
      const who = character();
      openSheet({
        title: 'Options',
        content: html`
          <div class="stack">
            <div class="field">
              <span class="field__label">Vitesse de lecture</span>
              ${segmented({ name: 'speed', label: 'Vitesse de lecture', action: 'speed', value: String(ctx.state.settings.speechRate), options: SPEEDS, block: true })}
            </div>
            <div class="group" style="margin-top: var(--space-3)">
              <button type="button" class="row" data-menu="profile">${icon('user')}<span class="row__main row__label">Profil de ${who.name}</span>${icon('chevron-right')}</button>
              ${conversation.status === 'active' ? html`<button type="button" class="row" data-menu="end">${icon('flag')}<span class="row__main row__label">Terminer et voir le bilan</span>${icon('chevron-right')}</button>` : ''}
              <button type="button" class="row" data-menu="delete" style="color: var(--accent-ink)">${icon('trash')}<span class="row__main row__label">Supprimer la conversation</span></button>
            </div>
          </div>`,
        onMount(body, close) {
          body.addEventListener('click', async (event) => {
            const speed = event.target.closest('[data-action="speed"]');
            if (speed) {
              ctx.store.update((state) => {
                state.settings.speechRate = Number(speed.dataset.value);
              });
              selectSegment(body, 'speed', speed.dataset.value);
              return;
            }
            const item = event.target.closest('[data-menu]');
            if (!item) return;
            close();
            if (item.dataset.menu === 'profile') openProfile(ctx, who, { memory: conversationOf(ctx).memory, startable: false });
            if (item.dataset.menu === 'end') endConversation();
            if (item.dataset.menu === 'delete') {
              const confirmed = await confirmDialog({
                title: 'Supprimer la conversation ?',
                message: `La discussion avec ${who.name} sera effacée. Les mots ajoutés à ton vocabulaire sont conservés.`,
                confirmLabel: 'Supprimer',
                danger: true,
              });
              if (confirmed) {
                ctx.chat.remove(id);
                ctx.navigate('/conversations');
              }
            }
          });
        },
      });
    }

    function showCorrection(messageId) {
      const conversation = conversationOf(ctx);
      const errors = importantErrors(conversation, messageId);
      if (!errors.length) return;
      openSheet({
        title: 'Une petite suggestion',
        content: html`
          <div class="group">
            ${errors.map((error) => html`
              <div class="correction">
                <div class="correction__line"><span class="correction__label">Tu as écrit</span><span class="correction__original" lang="de">${error.original}</span></div>
                <div class="correction__line"><span class="correction__label">Plus naturel</span><span class="correction__fixed" lang="de">${error.correction}</span></div>
                ${error.explanation ? html`<p class="correction__explanation">${error.explanation}</p>` : ''}
                <div class="correction__footer"><span class="chip">${categoryLabel(error.category)}</span></div>
              </div>`)}
          </div>
          <p class="group-note">Tu retrouveras tout dans le bilan, à la fin de la conversation.</p>`,
      });
    }

    function endConversation() {
      const conversation = conversationOf(ctx);
      if (!isStarted(conversation)) {
        ctx.chat.remove(id);
        ctx.navigate('/nouvelle');
        return;
      }
      ctx.chat.end(id);
      ctx.navigate(`/bilan/${id}`);
    }

    /* ——— Actions ——— */
    const offActions = onAction(view, 'click', {
      translate: (event, button) => {
        const messageId = button.closest('[data-message-id]').dataset.messageId;
        if (toggleTranslation(button)) translated.add(messageId);
        else translated.delete(messageId);
      },
      profile: () => openProfile(ctx, character(), { memory: conversationOf(ctx).memory, startable: false }),
      level: openLevelSheet,
      menu: openMenu,
      retry: () => ctx.chat.retry(id),
      jump: () => scrollToBottom(),
      end: endConversation,
      resume: () => {
        ctx.chat.resume(id);
        syncComposer();
        syncTail();
        textarea()?.focus();
      },
      insert: (event, button) => insertAtCaret(button.dataset.char),
      mic: (event, button) => toggleDictation(button),
      'speak-draft': () => {
        const text = textarea()?.value.trim();
        if (!text) {
          ctx.toast('Écris d’abord un message, puis écoute-le.');
          return;
        }
        ctx.speak(text, { id: 'draft' });
      },
      'show-correction': (event, button) => showCorrection(button.dataset.id),
    });

    const offStore = ctx.store.subscribe(() => {
      if (!conversationOf(ctx)) return;
      syncMessages();
      syncTail();
      syncComposer();
    });
    const offChat = ctx.chat.subscribe((conversationId) => {
      if (conversationId === id) syncTail();
    });

    bindComposer();
    syncTail();
    scrollToBottom({ smooth: false });
    ctx.chat.ensureReply(id);
    if (!coarse) textarea()?.focus({ preventScroll: true });

    return () => {
      offActions();
      offStore();
      offChat();
      ctx.recognition.stop();
    };
  },
};
