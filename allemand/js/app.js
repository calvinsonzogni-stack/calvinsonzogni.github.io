/**
 * Allemand Express — point d'entrée.
 *
 * Architecture :
 *   data/          contenu pédagogique (phrases, lexique, verbes, grammaire)
 *   js/core/       logique pure et testée (correction, sessions, mini-contrôle, progression)
 *   js/services/   stockage, routeur, audio, suivi d'activité, actions d'entraînement
 *   js/ui/         composants d'interface
 *   js/pages/      écrans
 */
import { html, render, pluralize } from './ui/dom.js';
import { icon } from './ui/icons.js';
import { createStore } from './services/store.js';
import { createRouter } from './services/router.js';
import { createAudio } from './services/audio.js';
import { createPractice } from './services/practice.js';
import { createActivityTracker } from './services/activity.js';
import { streak } from './core/progress.js';

import homePage from './pages/home.js';
import exercisePage from './pages/exercise/index.js';
import lessonPage from './pages/lesson.js';
import libraryPage from './pages/library.js';
import progressPage from './pages/progress.js';
import settingsPage from './pages/settings.js';
import notFoundPage from './pages/not-found.js';

const APP_NAME = 'Allemand Express';

const NAV = [
  { id: 'home', label: 'Accueil', icon: 'home', href: '#/' },
  { id: 'exercise', label: 'Exercices', icon: 'target', href: '#/exercice' },
  { id: 'library', label: 'Cours', icon: 'book', href: '#/cours' },
  { id: 'progress', label: 'Progression', icon: 'chart', href: '#/progression' },
  { id: 'settings', label: 'Paramètres', icon: 'settings', href: '#/parametres' },
];

const ROUTES = [
  { path: '/', page: homePage },
  { path: '/exercice', page: exercisePage },
  { path: '/exercice/cours', page: lessonPage },
  { path: '/cours', page: libraryPage },
  { path: '/cours/:category', page: libraryPage },
  { path: '/cours/:category/:id', page: libraryPage },
  { path: '/progression', page: progressPage },
  { path: '/parametres', page: settingsPage },
];

/* ——— Coque de l'application ——————————————————————————————————— */

function navList(className) {
  return html`
    <ul class="nav-list ${className}" role="list">
      ${NAV.map((item) => html`
        <li><a class="nav-link" href="${item.href}" data-nav="${item.id}">${icon(item.icon)}<span>${item.label}</span></a></li>`)}
    </ul>`;
}

const BRAND = html`<span class="brand__flag" aria-hidden="true"></span><span>Allemand<br>Express</span>`;

const DECOR = html`
  <svg class="sidebar__decor" viewBox="0 0 236 120" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 120 L0 92 C60 70 120 52 236 8 L236 34 C130 72 70 92 0 120 Z" fill="#d7261e" opacity="0.10"/>
    <path d="M0 120 L0 104 C70 86 140 66 236 40 L236 54 C150 80 80 100 18 120 Z" fill="#ffce00" opacity="0.28"/>
    <path d="M0 98 C70 76 130 56 236 18" fill="none" stroke="#d7261e" stroke-opacity="0.22" stroke-width="2"/>
  </svg>`;

function renderShell(root) {
  render(root, html`
    <a class="skip-link" href="#main">Aller au contenu</a>
    <div class="app">
      <aside class="sidebar">
        <a class="brand" href="#/" aria-label="${APP_NAME}, accueil">${BRAND}</a>
        <nav aria-label="Navigation principale">${navList('')}</nav>
        ${DECOR}
      </aside>
      <header class="topbar">
        <a class="brand" href="#/" aria-label="${APP_NAME}, accueil">${BRAND}</a>
        <span class="chip chip--streak" data-streak></span>
      </header>
      <main id="main" class="main" tabindex="-1">
        <div class="view" id="view"></div>
      </main>
      <nav class="tabbar" aria-label="Navigation principale (mobile)">${navList('')}</nav>
    </div>
    <div class="toast-region" aria-live="polite" aria-atomic="true"></div>`);
}

/* ——— Installation (PWA) ————————————————————————————————————————— */

function createInstall() {
  let deferred = null;
  const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event;
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
  });
  return {
    get canPrompt() {
      return Boolean(deferred);
    },
    get installed() {
      return standalone();
    },
    async prompt() {
      if (!deferred) return;
      deferred.prompt();
      await deferred.userChoice.catch(() => null);
      deferred = null;
    },
  };
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || window.location.protocol === 'file:') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Mode hors ligne indisponible.', error));
  });
}

/* ——— Démarrage ————————————————————————————————————————————————— */

function start() {
  const root = document.getElementById('app');
  renderShell(root);

  const view = document.getElementById('view');
  const toastRegion = root.querySelector('.toast-region');
  const store = createStore();
  const audio = createAudio();
  const practice = createPractice(store);
  const install = createInstall();

  let current = null; // { page, params }
  let cleanup = null;
  let firstRender = true;

  function toast(message) {
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = message;
    toastRegion.replaceChildren(node);
    setTimeout(() => node.remove(), 2200);
  }

  const ctx = {
    get state() {
      return store.state;
    },
    get params() {
      return current?.params ?? {};
    },
    store,
    practice,
    audio,
    install,
    toast,
    navigate: (path) => router.navigate(path),
    rerender: (options) => show(current, options),
  };

  function updateChrome() {
    const { settings, progress } = store.state;
    const days = streak(progress);
    const chip = root.querySelector('[data-streak]');
    render(chip, html`${icon('flame')} <span aria-hidden="true">${pluralize(days, 'jour')}</span>
      <span class="visually-hidden">Série : ${pluralize(days, 'jour')} d’affilée</span>`);
    document.body.classList.toggle('audio-off', !settings.audio || !audio.isAvailable());
    document.body.classList.toggle('phonetic-off', !settings.phonetic);
  }

  function setActiveNav(navId) {
    root.querySelectorAll('[data-nav]').forEach((link) => {
      if (link.dataset.nav === navId) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  /** Affiche une page. `focus` : sélecteur à cibler après le rendu (accessibilité clavier). */
  function show(match, { focus = null, scrollTop = false, caretToEnd = false } = {}) {
    cleanup?.();
    cleanup = null;
    current = match;
    const { page } = match;

    const outcome = page.prepare?.(ctx);
    if (outcome?.redirect) {
      router.navigate(outcome.redirect, { replace: true });
      return;
    }

    audio.stop();
    render(view, page.render(ctx));
    cleanup = page.mount?.(view, ctx) ?? null;

    const title = typeof page.title === 'function' ? page.title(ctx) : page.title;
    document.title = page === homePage ? `${APP_NAME} · Apprends l’allemand` : `${title} · ${APP_NAME}`;
    setActiveNav(page.nav);
    updateChrome();

    if (scrollTop) window.scrollTo({ top: 0 });
    // On ne vole pas le focus si la page l'a déjà placé (ex. champ de réponse).
    if (focus && !view.contains(document.activeElement)) {
      const target = view.querySelector(focus) ?? view.querySelector('[data-page-title]');
      target?.focus({ preventScroll: !scrollTop });
      if (caretToEnd && target?.setSelectionRange) target.setSelectionRange(target.value.length, target.value.length);
    }
  }

  const router = createRouter(ROUTES, {
    fallback: { page: notFoundPage },
    onChange: ({ route, params }) => {
      const initial = firstRender;
      firstRender = false;
      show({ page: route.page, params }, { focus: initial ? null : '[data-page-title]', scrollTop: !initial });
    },
  });

  // Lecture audio : un seul écouteur pour tous les boutons 🔊
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-speak]');
    if (!button) return;
    button.classList.add('is-speaking');
    await audio.speak(button.dataset.speak);
    button.classList.remove('is-speaking');
  });

  // Sur mobile, la barre d'onglets se retire pendant la saisie
  const isTextField = (node) => node?.matches?.('textarea, input[type="text"]');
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

  store.subscribe(updateChrome);
  createActivityTracker({ store, isPracticing: () => Boolean(current?.page.practice) }).start();
  router.start();
  registerServiceWorker();
}

start();
