/**
 * Sprich mit Deutschland — point d'entrée de l'application.
 *
 * Architecture :
 *   data/          contenu : personnages, scénarios, niveaux (partagé avec le serveur)
 *   shared/        contrat de l'API (partagé avec le serveur)
 *   js/core/       logique pure et testée : conversation, vocabulaire, statistiques…
 *   js/services/   stockage, API, moteur de conversation, audio, dictée, routeur
 *   js/ui/         composants d'interface
 *   js/pages/      écrans
 *   server/        API sécurisée (clé API, prompts, appels au modèle)
 */
import { html, render, plural } from './ui/dom.js';
import { icon } from './ui/icons.js';
import { createStore } from './services/store.js';
import { createRouter } from './services/router.js';
import { createApi } from './services/api.js';
import { createChatEngine } from './services/chat.js';
import { createSpeech } from './services/speech.js';
import { createRecognition } from './services/recognition.js';
import { createConnection } from './services/connection.js';
import { streakOf } from './core/stats.js';
import { API_BASE_URL, APP_NAME } from './config.js';

import homePage from './pages/home.js';
import startPage from './pages/start.js';
import peoplePage from './pages/people.js';
import chatPage from './pages/chat.js';
import conversationsPage from './pages/conversations.js';
import debriefPage from './pages/debrief.js';
import vocabularyPage from './pages/vocabulary.js';
import progressPage from './pages/progress.js';
import settingsPage from './pages/settings.js';
import notFoundPage from './pages/not-found.js';

const NAV = [
  { id: 'home', label: 'Accueil', icon: 'home', href: '#/' },
  { id: 'conversations', label: 'Conversations', icon: 'chat', href: '#/conversations' },
  { id: 'vocabulary', label: 'Vocabulaire', icon: 'book', href: '#/vocabulaire' },
  { id: 'progress', label: 'Progression', icon: 'chart', href: '#/progression' },
  { id: 'settings', label: 'Paramètres', icon: 'settings', href: '#/parametres' },
];

const ROUTES = [
  { path: '/', page: homePage },
  { path: '/nouvelle', page: startPage },
  { path: '/nouvelle/:characterId', page: startPage },
  { path: '/personnes', page: peoplePage },
  { path: '/discussion/:id', page: chatPage },
  { path: '/conversations', page: conversationsPage },
  { path: '/bilan/:id', page: debriefPage },
  { path: '/vocabulaire', page: vocabularyPage },
  { path: '/progression', page: progressPage },
  { path: '/parametres', page: settingsPage },
];

const THEME_COLORS = { light: '#ffffff', dark: '#1a1a1f' };

/* ——— Coque ————————————————————————————————————————————————————————— */

function navList() {
  return html`
    <ul class="nav-list" role="list">
      ${NAV.map((item) => html`<li><a class="nav-link" href="${item.href}" data-nav="${item.id}">${icon(item.icon)}<span>${item.label}</span></a></li>`)}
    </ul>`;
}

function renderShell(root) {
  render(root, html`
    <a class="skip-link" href="#main">Aller au contenu</a>
    <div class="app">
      <aside class="sidebar">
        <a class="brand" href="#/" aria-label="${APP_NAME}, accueil"><img class="brand__mark" src="assets/icons/favicon.svg" alt=""><span>Sprich mit<br>Deutschland</span></a>
        <div class="stack" style="gap: var(--space-2)">
          <a class="btn btn--primary btn--block" href="#/nouvelle">${icon('plus')} Nouvelle conversation</a>
          <a class="btn btn--ghost btn--block" href="#/personnes">${icon('users')} Choisir quelqu’un</a>
        </div>
        <nav aria-label="Navigation principale">${navList()}</nav>
        <div class="sidebar__footer" data-streak></div>
      </aside>
      <main id="main" class="main" tabindex="-1">
        <div class="view" id="view"></div>
      </main>
      <nav class="tabbar" aria-label="Navigation principale">${navList()}</nav>
    </div>
    <div class="toast-region" aria-live="polite" aria-atomic="true"></div>`);
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || window.location.protocol === 'file:' || window.location.hostname === 'localhost') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Mode hors ligne indisponible.', error));
  });
}

/* ——— Démarrage ———————————————————————————————————————————————————— */

function start() {
  const root = document.getElementById('app');
  renderShell(root);
  const view = document.getElementById('view');
  const toastRegion = root.querySelector('.toast-region');

  function toast(message) {
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = message;
    toastRegion.replaceChildren(node);
    setTimeout(() => node.remove(), 2800);
  }

  const store = createStore({
    onError: () => toast('Stockage du navigateur plein : supprime d’anciennes conversations ou exporte tes données.'),
  });
  const api = createApi({
    getBaseUrl: () => store.state.settings.apiBaseUrl || API_BASE_URL,
    getAccessCode: () => store.state.settings.accessCode,
  });
  const chat = createChatEngine({ store, api });
  const speech = createSpeech();
  const recognition = createRecognition();
  const connection = createConnection(api);

  let current = null;
  let cleanup = null;
  let firstRender = true;
  let liveFrame = 0;

  function applyTheme() {
    const { theme } = store.state.settings;
    if (theme === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? THEME_COLORS.dark : THEME_COLORS.light);
  }

  const ctx = {
    get state() {
      return store.state;
    },
    get params() {
      return current?.params ?? {};
    },
    pageState: null,
    store,
    chat,
    api,
    speech,
    recognition,
    connection,
    toast,
    applyTheme,
    navigate: (path, options) => router.navigate(path, options),
    rerender: () => show(current),
    /** Lecture avec les réglages de l'utilisateur (vitesse, voix). */
    speak(text, { id = text, gender = null } = {}) {
      const { speechRate, voiceURI } = store.state.settings;
      return speech.speak(text, { id, gender, rate: speechRate, voiceURI });
    },
  };

  function updateChrome() {
    const days = streakOf(Object.values(store.state.conversations));
    render(root.querySelector('[data-streak]'), days
      ? html`<span class="chip chip--gold" title="Jours d’affilée avec au moins un message">🔥 ${plural(days, 'jour')} d’affilée</span>`
      : '');
  }

  function setActiveNav(navId) {
    root.querySelectorAll('[data-nav]').forEach((link) => {
      if (link.dataset.nav === navId) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function show(match, { focus = false } = {}) {
    cleanup?.();
    cleanup = null;
    current = match;
    const { page } = match;

    const outcome = page.prepare?.(ctx);
    if (outcome?.redirect) {
      router.navigate(outcome.redirect, { replace: true });
      return;
    }

    speech.stop();
    ctx.pageState = null;
    document.body.classList.toggle('is-chat', Boolean(page.chat));
    render(view, page.render(ctx));
    cleanup = page.mount?.(view, ctx) ?? null;

    const title = typeof page.title === 'function' ? page.title(ctx) : page.title;
    document.title = page === homePage ? `${APP_NAME} · Apprends l’allemand en parlant` : `${title} · ${APP_NAME}`;
    setActiveNav(page.nav);
    updateChrome();

    if (!page.chat) window.scrollTo({ top: 0 });
    if (focus && !page.chat) view.querySelector('[data-page-title]')?.focus({ preventScroll: true });
  }

  const router = createRouter(ROUTES, {
    fallback: { page: notFoundPage },
    onChange: ({ route, params }) => {
      const initial = firstRender;
      firstRender = false;
      show({ page: route.page, params }, { focus: !initial });
    },
  });

  // Pages « vivantes » (bilan, liste des conversations) : mises à jour quand les données changent,
  // sauf si l'utilisateur est en train d'écrire dans un champ.
  store.subscribe(() => {
    updateChrome();
    if (!current?.page.live) return;
    cancelAnimationFrame(liveFrame);
    liveFrame = requestAnimationFrame(() => {
      const editing = view.contains(document.activeElement) && document.activeElement.matches('input, textarea, select');
      if (current?.page.live && !editing && !document.querySelector('dialog[open]')) {
        const scroll = window.scrollY;
        show(current);
        window.scrollTo({ top: scroll });
      }
    });
  });

  // Lecture audio : un seul écouteur pour tous les boutons 🔊
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-speak]');
    if (!button) return;
    ctx.speak(button.dataset.speak, { id: button.dataset.speakId || button.dataset.speak, gender: button.dataset.gender || null });
  });
  speech.subscribe(({ type, id }) => {
    if (type !== 'start' && type !== 'end') return;
    document.querySelectorAll('[data-speak-id]').forEach((button) => {
      if (button.dataset.speakId === id) button.classList.toggle('is-speaking', type === 'start');
    });
  });
  document.body.classList.toggle('no-speech', !speech.isAvailable());

  // Hauteur réellement visible (clavier ouvert sur mobile) pour la discussion.
  const viewport = window.visualViewport;
  const syncHeight = () => {
    document.documentElement.style.setProperty('--app-height', `${Math.round(viewport?.height ?? window.innerHeight)}px`);
    if (document.body.classList.contains('is-chat') && viewport && window.scrollY !== 0) window.scrollTo(0, 0);
  };
  (viewport ?? window).addEventListener('resize', syncHeight);
  syncHeight();

  // Barre d'onglets masquée pendant la saisie sur mobile
  const isTextField = (node) => node?.matches?.('textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="file"])');
  document.addEventListener('focusin', (event) => {
    if (isTextField(event.target)) document.body.classList.add('is-typing');
  });
  document.addEventListener('focusout', (event) => {
    if (isTextField(event.target)) document.body.classList.remove('is-typing');
  });

  // Sauvegarde garantie à la fermeture ou à la mise en arrière-plan
  window.addEventListener('pagehide', store.flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') store.flush();
  });

  window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
  window.addEventListener('online', () => {
    connection.check();
    chat.resumePendingAnalyses();
  });

  applyTheme();
  router.start();
  connection.check();
  setTimeout(() => chat.resumePendingAnalyses(), 1500);
  registerServiceWorker();
}

start();
