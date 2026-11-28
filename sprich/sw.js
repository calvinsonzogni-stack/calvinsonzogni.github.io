/**
 * Service worker : l'interface s'ouvre même hors connexion (installation sur
 * téléphone). Les conversations, elles, ont besoin du réseau.
 *
 * Stratégie « réseau d'abord » : en ligne, on reçoit toujours la dernière
 * version (et le cache est mis à jour) ; hors ligne, on sert la copie en cache.
 * L'API (/api/…) n'est jamais mise en cache. Le test tests/unit/precache.test.js
 * vérifie que la liste ci-dessous reste complète.
 */
const VERSION = 'v1';
const CACHE = `sprich-${VERSION}`;
const NETWORK_TIMEOUT_MS = 4000;

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/base.css',
  './styles/chat.css',
  './styles/components.css',
  './styles/layout.css',
  './styles/pages.css',
  './styles/tokens.css',
  './js/app.js',
  './js/config.js',
  './js/core/conversation.js',
  './js/core/dates.js',
  './js/core/debrief.js',
  './js/core/encounter.js',
  './js/core/level-estimate.js',
  './js/core/stats.js',
  './js/core/text.js',
  './js/core/vocabulary.js',
  './js/pages/chat.js',
  './js/pages/conversations.js',
  './js/pages/debrief.js',
  './js/pages/home.js',
  './js/pages/not-found.js',
  './js/pages/people.js',
  './js/pages/progress.js',
  './js/pages/settings.js',
  './js/pages/start.js',
  './js/pages/vocabulary.js',
  './js/services/api.js',
  './js/services/chat.js',
  './js/services/connection.js',
  './js/services/recognition.js',
  './js/services/router.js',
  './js/services/speech.js',
  './js/services/store.js',
  './js/ui/components.js',
  './js/ui/dom.js',
  './js/ui/icons.js',
  './js/ui/messages.js',
  './js/ui/profile.js',
  './data/characters.js',
  './data/feedback.js',
  './data/index.js',
  './data/levels.js',
  './data/scenarios.js',
  './shared/contract.js',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-32.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('sprich-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function fromNetwork(request) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT_MS);
    fetch(request).then((response) => {
      clearTimeout(timer);
      resolve(response);
    }, (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fromNetwork(request);
      if (response.ok) cache.put(request, response.clone());
      return response;
    } catch {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      if (request.mode === 'navigate') return (await cache.match('./index.html')) ?? Response.error();
      return Response.error();
    }
  })());
});
