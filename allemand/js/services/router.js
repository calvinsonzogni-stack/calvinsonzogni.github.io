/**
 * Routeur par ancre (#/chemin) : fonctionne sur un hébergement statique
 * (GitHub Pages) et hors ligne, sans configuration serveur.
 *
 * Les routes sont des motifs comme « /cours/:category/:id ».
 */

function compile(pattern) {
  const names = [];
  const source = pattern
    .split('/')
    .map((part) => {
      if (part.startsWith(':')) {
        names.push(part.slice(1));
        return '([^/]+)';
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return { regex: new RegExp(`^${source}/?$`), names };
}

export function createRouter(routes, { fallback, onChange }) {
  const compiled = routes.map((route) => ({ ...route, ...compile(route.path) }));

  function currentPath() {
    const hash = window.location.hash.replace(/^#/, '');
    return hash.startsWith('/') ? hash : '/';
  }

  function resolve(path) {
    for (const route of compiled) {
      const match = route.regex.exec(path);
      if (match) {
        const params = Object.fromEntries(route.names.map((name, i) => [name, decodeURIComponent(match[i + 1])]));
        return { route, params, path };
      }
    }
    return { route: fallback, params: {}, path };
  }

  function handle() {
    onChange(resolve(currentPath()));
  }

  return {
    start() {
      window.addEventListener('hashchange', handle);
      handle();
    },
    navigate(path, { replace = false } = {}) {
      const target = `#${path}`;
      if (window.location.hash === target) {
        handle();
      } else if (replace) {
        window.history.replaceState(null, '', target);
        handle();
      } else {
        window.location.hash = path;
      }
    },
    /** Ré-affiche la route courante (après un changement d'état). */
    refresh: handle,
    get path() {
      return currentPath();
    },
  };
}
