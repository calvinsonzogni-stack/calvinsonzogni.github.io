/**
 * État de l'application, sauvegardé dans le navigateur (localStorage).
 *
 * - Un seul objet d'état, versionné pour pouvoir le faire évoluer (migrations).
 * - Les écritures sont regroupées (debounce) et forcées quand la page se ferme.
 * - Si le stockage est indisponible (navigation privée stricte), l'application
 *   continue de fonctionner en mémoire.
 */
import { createProgress } from '../core/progress.js';
import { DEFAULT_LEVEL } from '../../data/index.js';

const STORAGE_KEY = 'allemand-express';
export const SCHEMA_VERSION = 1;
const SAVE_DELAY = 250;

export function createInitialState() {
  return {
    version: SCHEMA_VERSION,
    createdAt: Date.now(),
    settings: {
      level: DEFAULT_LEVEL,
      dailyGoalMinutes: 20,
      audio: true,
      phonetic: true,
    },
    session: null,
    sessionsStarted: 0,
    progress: createProgress(),
  };
}

/** Complète un état chargé avec les valeurs par défaut (champs ajoutés dans une version ultérieure). */
function migrate(saved) {
  const fresh = createInitialState();
  if (!saved || typeof saved !== 'object') return fresh;
  return {
    ...fresh,
    ...saved,
    version: SCHEMA_VERSION,
    settings: { ...fresh.settings, ...saved.settings },
    progress: {
      ...fresh.progress,
      ...saved.progress,
      totals: { ...fresh.progress.totals, ...saved.progress?.totals },
    },
  };
}

function safeStorage() {
  try {
    const storage = globalThis.localStorage;
    const probe = '__allemand-express__';
    storage.setItem(probe, probe);
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export function createStore({ storage = safeStorage() } = {}) {
  let state = load();
  let timer = null;
  const listeners = new Set();

  function load() {
    if (!storage) return createInitialState();
    try {
      const rawValue = storage.getItem(STORAGE_KEY);
      return rawValue ? migrate(JSON.parse(rawValue)) : createInitialState();
    } catch (error) {
      console.warn('Sauvegarde illisible, nouvel état créé.', error);
      return createInitialState();
    }
  }

  function flush() {
    clearTimeout(timer);
    timer = null;
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn('Impossible d’enregistrer la progression.', error);
    }
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DELAY);
  }

  return {
    get state() {
      return state;
    },
    /** Applique une modification puis sauvegarde. `mutator` reçoit l'état et le modifie. */
    update(mutator, { silent = false } = {}) {
      mutator(state);
      schedule();
      if (!silent) listeners.forEach((listener) => listener(state));
    },
    /** Efface la progression ; les réglages peuvent être conservés. */
    reset({ keepSettings = false } = {}) {
      const { settings } = state;
      state = createInitialState();
      if (keepSettings) state.settings = settings;
      flush();
      listeners.forEach((listener) => listener(state));
    },
    flush,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    get persistent() {
      return Boolean(storage);
    },
  };
}
