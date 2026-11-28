/**
 * Service worker : rend l'application utilisable hors connexion.
 *
 * Stratégie « réseau d'abord » : en ligne, on reçoit toujours la dernière
 * version (et le cache est mis à jour) ; hors ligne, ou si le réseau est trop
 * lent, on sert la copie en cache. Toute l'application est mise en cache à
 * l'installation. Le test `tests/unit/precache.test.js` vérifie que cette
 * liste reste complète.
 */
const VERSION = 'v2';
const CACHE = `allemand-express-${VERSION}`;
const NETWORK_TIMEOUT_MS = 3500;

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/tokens.css',
  './styles/base.css',
  './styles/layout.css',
  './styles/components.css',
  './styles/pages.css',
  './js/app.js',
  './js/core/answer-checker.js',
  './js/core/pronunciation.js',
  './js/core/dates.js',
  './js/core/lesson.js',
  './js/core/progress.js',
  './js/core/quiz.js',
  './js/core/random.js',
  './js/core/session.js',
  './js/core/text.js',
  './js/services/activity.js',
  './js/services/audio.js',
  './js/services/practice.js',
  './js/services/router.js',
  './js/services/store.js',
  './js/ui/chart.js',
  './js/ui/components.js',
  './js/ui/dom.js',
  './js/ui/icons.js',
  './js/ui/lesson-blocks.js',
  './js/pages/home.js',
  './js/pages/lesson.js',
  './js/pages/library.js',
  './js/pages/not-found.js',
  './js/pages/progress.js',
  './js/pages/settings.js',
  './js/pages/exercise/index.js',
  './js/pages/exercise/quiz.js',
  './js/pages/exercise/translate.js',
  './data/index.js',
  './data/grammar.js',
  './data/levels.js',
  './data/pronunciation.js',
  './data/lexicon.js',
  './data/skills.js',
  './data/verbs.js',
  './data/sentences/a1.js',
  './assets/img/berlin.svg',
  './assets/icons/favicon.svg',
  './assets/icons/icon-32.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('allemand-express-') && key !== CACHE).map((key) => caches.delete(key))))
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
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fromNetwork(request);
      if (response.ok) cache.put(request, response.clone());
      return response;
    } catch {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      // Navigation hors ligne vers une adresse inconnue : on sert l'application.
      if (request.mode === 'navigate') return (await cache.match('./index.html')) ?? Response.error();
      return Response.error();
    }
  })());
});
