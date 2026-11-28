/**
 * Accueil : page de présentation pour une première visite, puis point de
 * départ rapide (reprendre une discussion, nouvelle rencontre).
 */
import { html, onAction, plural } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { avatar } from '../ui/components.js';
import { characterMessage, toggleTranslation, userMessage } from '../ui/messages.js';
import { describe, isStarted } from '../core/conversation.js';
import { pickEncounter } from '../core/encounter.js';
import { computeStats } from '../core/stats.js';
import { truncate } from '../core/text.js';
import { CHARACTERS, getCharacter } from '../../data/index.js';

const FEATURES = [
  { emoji: '💬', title: 'Parle naturellement', text: 'Discute avec des personnes qui ont leur vie, leur humour et leur façon de parler.' },
  { emoji: '🇫🇷', title: 'Traduis quand tu bloques', text: 'Un simple bouton sous chaque message affiche la traduction. Seulement si tu la demandes.' },
  { emoji: '🧠', title: 'Apprends sans t’en rendre compte', text: 'Tes erreurs et les expressions rencontrées sont notées en silence, pour le bilan.' },
  { emoji: '🎧', title: 'Écoute l’allemand', text: 'Chaque phrase peut être lue à voix haute, plus lentement si besoin.' },
];

/** La conversation d'exemple de l'accueil (contenu de présentation, non dynamique). */
const EXAMPLE = [
  { role: 'character', text: 'Hey :) Ich glaube, ich habe dich hier noch nie gesehen. Bist du neu hier?', fr: 'Salut :) Il me semble que c’est la première fois que je te vois ici. Tu viens d’arriver ?' },
  { role: 'user', text: 'Ja, ich bin neu hier. Ich komme aus Frankreich.' },
  { role: 'character', text: 'Oh echt? Cool! Aus welcher Stadt kommst du?', fr: 'Ah bon ? Cool ! Tu viens de quelle ville ?' },
  { role: 'user', text: 'Ich komme aus Nîmes. Kennst du?' },
  { role: 'character', text: 'Nîmes? Nee, leider nicht 😅 Aber ich war schon mal in Montpellier. Ist das weit weg?', fr: 'Nîmes ? Ah non, malheureusement 😅 Mais je suis déjà allée à Montpellier. C’est loin ?' },
];

function examplePreview() {
  const anna = getCharacter('anna');
  return html`
    <figure class="preview" aria-label="Exemple de conversation avec Anna">
      <span class="chip preview__label">Exemple</span>
      <div class="preview__header">
        ${avatar(anna, { size: 'sm', status: true })}
        <div>
          <p class="chat__name">${anna.name}</p>
          <p class="chat__status"><span class="online-dot" aria-hidden="true"></span>En ligne · ${anna.city}</p>
        </div>
      </div>
      <div class="preview__thread">
        ${EXAMPLE.map((message, index) => (message.role === 'character'
          ? characterMessage({ id: `example-${index}`, text: message.text, fr: message.fr, character: anna })
          : userMessage({ id: `example-${index}`, text: message.text })))}
      </div>
    </figure>`;
}

function features() {
  return html`
    <section class="section">
      <div class="features">
        ${FEATURES.map((feature) => html`
          <article class="card feature">
            <div class="feature__emoji" aria-hidden="true">${feature.emoji}</div>
            <h3 class="feature__title">${feature.title}</h3>
            <p class="feature__text">${feature.text}</p>
          </article>`)}
      </div>
    </section>`;
}

function peopleStrip() {
  return html`
    <section class="section">
      <div class="section__header">
        <h2 class="section__title">Ils et elles t’attendent</h2>
        <a class="section__link" href="#/personnes">Tout voir</a>
      </div>
      <div class="people-strip">
        ${CHARACTERS.map((character) => html`
          <a class="people-strip__item" href="#/nouvelle/${character.id}" aria-label="Discuter avec ${character.name}, ${character.city}">
            ${avatar(character, { size: 'lg', status: true })}
            <span class="people-strip__name">${character.name}</span>
            <span class="people-strip__city">${character.city}</span>
          </a>`)}
      </div>
    </section>`;
}

function randomBand() {
  return html`
    <section class="section">
      <div class="card cta-band">
        <div>
          <h2 class="cta-band__title">🎲 Rencontre aléatoire</h2>
          <p class="cta-band__text">Une personne, une ville, un contexte. Tu découvres tout en même temps qu’elle.</p>
        </div>
        <button type="button" class="btn btn--secondary" data-action="random">Tenter ma chance</button>
      </div>
    </section>`;
}

function landing() {
  return html`
    <section class="hero">
      <div>
        <p class="hero__eyebrow">🇩🇪 Sprich mit Deutschland</p>
        <h1 class="hero__title" tabindex="-1" data-page-title>Apprends l’allemand <em>en parlant.</em></h1>
        <p class="hero__subtitle">Pas de cours. Pas de listes interminables. Juste des conversations avec des personnes allemandes.</p>
        <div class="hero__actions">
          <a class="btn btn--primary btn--lg" href="#/nouvelle">Commencer à parler ${icon('arrow-right')}</a>
          <a class="btn btn--secondary btn--lg" href="#/personnes">Choisir quelqu’un</a>
        </div>
        <a class="hero__link" href="#/progression">Ma progression ${icon('chevron-right')}</a>
      </div>
      ${examplePreview()}
    </section>
    ${features()}
    ${peopleStrip()}
    ${randomBand()}`;
}

function welcomeBack(ctx, conversations) {
  const stats = computeStats({ conversations: Object.values(ctx.state.conversations), vocabulary: ctx.state.vocabulary });
  const latest = conversations.find((conversation) => conversation.status === 'active') ?? null;
  const latestInfo = latest ? describe(latest) : null;
  const lastMessage = latest?.messages.at(-1);

  return html`
    <section class="welcome">
      <div>
        <p class="hero__eyebrow">🇩🇪 Sprich mit Deutschland</p>
        <h1 class="welcome__title" tabindex="-1" data-page-title>Schön, dich zu sehen! 👋</h1>
        <p class="page-header__subtitle">On continue à parler allemand ?</p>
      </div>
      <div class="motivation" aria-label="Ta motivation">
        ${stats.streak ? html`<span class="chip chip--gold">🔥 Série : ${plural(stats.streak, 'jour')}</span>` : ''}
        <span class="chip">💬 ${plural(stats.conversationsThisWeek, 'conversation')} cette semaine</span>
        <span class="chip">🧠 ${plural(stats.newVocabularyThisWeek, 'nouveau mot', 'nouveaux mots')}</span>
      </div>
      ${latest ? html`
        <a class="card card--interactive resume-card" href="#/discussion/${latest.id}">
          ${avatar(latestInfo.character, { size: 'lg', status: true })}
          <span class="resume-card__main">
            <span class="resume-card__title" style="display:block">Reprendre avec ${latestInfo.character.name}</span>
            <span class="person-card__meta" style="display:block">${latestInfo.scenario.emoji} ${latestInfo.scenario.title} · ${latestInfo.character.city}</span>
            ${lastMessage ? html`<span class="resume-card__preview" style="display:block" lang="de">${lastMessage.role === 'user' ? 'Toi : ' : ''}${truncate(lastMessage.text, 80)}</span>` : ''}
          </span>
          ${icon('chevron-right')}
        </a>` : ''}
      <div class="quick-actions">
        <a class="card card--interactive action-card" href="#/nouvelle">
          <span class="action-card__emoji" aria-hidden="true">☕</span>
          <span><span class="action-card__title" style="display:block">Nouvelle conversation</span><span class="action-card__text">Choisis le lieu</span></span>
        </a>
        <button type="button" class="card card--interactive action-card" data-action="random">
          <span class="action-card__emoji" aria-hidden="true">🎲</span>
          <span><span class="action-card__title" style="display:block">Rencontre aléatoire</span><span class="action-card__text">Laisse le hasard décider</span></span>
        </button>
        <a class="card card--interactive action-card" href="#/personnes">
          <span class="action-card__emoji" aria-hidden="true">👥</span>
          <span><span class="action-card__title" style="display:block">Choisir quelqu’un</span><span class="action-card__text">${CHARACTERS.length} personnes à rencontrer</span></span>
        </a>
      </div>
    </section>
    ${peopleStrip()}`;
}

export default {
  nav: 'home',
  title: 'Accueil',

  render(ctx) {
    const conversations = Object.values(ctx.state.conversations)
      .filter(isStarted)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return html`
      <div class="page">
        <div class="home-brand">
          <a class="brand" href="#/"><img class="brand__mark" src="assets/icons/favicon.svg" alt=""><span>Sprich mit<br>Deutschland</span></a>
        </div>
        ${conversations.length ? welcomeBack(ctx, conversations) : landing()}
      </div>`;
  },

  mount(view, ctx) {
    return onAction(view, 'click', {
      translate: (event, button) => toggleTranslation(button),
      random: () => {
        const encounter = pickEncounter({ level: ctx.state.settings.level });
        const id = ctx.chat.start({ ...encounter, mode: 'random' });
        ctx.navigate(`/discussion/${id}`);
      },
    });
  },
};
