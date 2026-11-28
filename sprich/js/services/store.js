/**
 * Données de l'utilisateur, enregistrées dans le navigateur (localStorage).
 *
 * Clés (préfixe « sprich:v1: ») :
 *   settings        réglages
 *   vocabulary      vocabulaire personnel
 *   conversations   liste des identifiants de conversations
 *   conversation:ID une conversation complète (une clé chacune : on ne réécrit
 *                   que celle qui change)
 *
 * Règles d'écriture :
 *   update(fn)                  réglages et vocabulaire
 *   updateConversation(id, fn)  une conversation (seule façon de la modifier)
 *   addConversation / deleteConversation
 *
 * Les écritures sont regroupées et forcées quand la page se ferme. Sans
 * stockage disponible (navigation privée stricte), tout fonctionne en mémoire.
 *
 * Pour ajouter plus tard des comptes et une synchronisation, il suffira de
 * remplacer ce module par une version qui parle à un serveur : le reste de
 * l'application n'utilise que les méthodes ci-dessous.
 */
import { DEFAULT_LEVEL, LEVEL_IDS } from '../../data/index.js';

const PREFIX = 'sprich:v1:';
const KEYS = {
  settings: `${PREFIX}settings`,
  vocabulary: `${PREFIX}vocabulary`,
  index: `${PREFIX}conversations`,
  conversation: (id) => `${PREFIX}conversation:${id}`,
};
const SAVE_DELAY = 300;
export const EXPORT_FORMAT = 'sprich-mit-deutschland';

export const DEFAULT_SETTINGS = Object.freeze({
  level: DEFAULT_LEVEL,
  autoTranslate: false,
  speechRate: 1,
  voiceURI: '',
  corrections: 'after', // 'after' : uniquement dans le bilan · 'subtle' : petit repère sur mes messages
  theme: 'system',
  learnerGender: '', // '' | 'f' | 'm' : accords dans les traductions françaises
  apiBaseUrl: '',
  accessCode: '',
});

function sanitizeSettings(saved) {
  const settings = { ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) };
  if (!LEVEL_IDS.includes(settings.level)) settings.level = DEFAULT_LEVEL;
  if (![0.75, 1, 1.25].includes(settings.speechRate)) settings.speechRate = 1;
  if (!['after', 'subtle'].includes(settings.corrections)) settings.corrections = 'after';
  if (!['system', 'light', 'dark'].includes(settings.theme)) settings.theme = 'system';
  if (!['', 'f', 'm'].includes(settings.learnerGender)) settings.learnerGender = '';
  settings.autoTranslate = settings.autoTranslate === true;
  return settings;
}

function isConversation(value) {
  return value && typeof value === 'object' && typeof value.id === 'string' && Array.isArray(value.messages);
}

function normalizeConversation(value) {
  return { analyses: [], memory: [], leaving: false, endedAt: null, ...value };
}

function safeStorage() {
  try {
    const storage = globalThis.localStorage;
    const probe = `${PREFIX}probe`;
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export function createInitialState() {
  return { settings: { ...DEFAULT_SETTINGS }, vocabulary: {}, conversations: {} };
}

export function createStore({ storage = safeStorage(), onError = () => {} } = {}) {
  let state = load();
  const written = new Map(); // clé → dernière valeur écrite
  const dirtyConversations = new Set();
  const deletedConversations = new Set();
  const listeners = new Set();
  let timer = null;
  let reportedError = false;

  function read(key) {
    try {
      const value = storage.getItem(key);
      return value === null ? null : JSON.parse(value);
    } catch (error) {
      console.warn(`Donnée illisible ignorée : ${key}`, error);
      return null;
    }
  }

  function load() {
    const initial = createInitialState();
    if (!storage) return initial;
    initial.settings = sanitizeSettings(read(KEYS.settings));
    const vocabulary = read(KEYS.vocabulary);
    if (vocabulary && typeof vocabulary === 'object') initial.vocabulary = vocabulary;
    const ids = read(KEYS.index);
    for (const id of Array.isArray(ids) ? ids : []) {
      const conversation = read(KEYS.conversation(id));
      if (isConversation(conversation)) initial.conversations[id] = normalizeConversation(conversation);
    }
    return initial;
  }

  function write(key, value) {
    if (written.get(key) === value) return;
    try {
      storage.setItem(key, value);
      written.set(key, value);
    } catch (error) {
      if (!reportedError) {
        reportedError = true;
        onError(error);
      }
    }
  }

  function flush() {
    clearTimeout(timer);
    timer = null;
    if (!storage) return;
    write(KEYS.settings, JSON.stringify(state.settings));
    write(KEYS.vocabulary, JSON.stringify(state.vocabulary));
    for (const id of dirtyConversations) {
      const conversation = state.conversations[id];
      if (conversation) write(KEYS.conversation(id), JSON.stringify(conversation));
    }
    dirtyConversations.clear();
    for (const id of deletedConversations) {
      try {
        storage.removeItem(KEYS.conversation(id));
      } catch {
        // Rien à faire : la clé sera ignorée au prochain chargement (absente de l'index).
      }
      written.delete(KEYS.conversation(id));
    }
    deletedConversations.clear();
    const ids = Object.values(state.conversations).sort((a, b) => a.createdAt - b.createdAt).map((c) => c.id);
    write(KEYS.index, JSON.stringify(ids));
  }

  function changed({ silent = false } = {}) {
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DELAY);
    if (!silent) listeners.forEach((listener) => listener(state));
  }

  return {
    get state() {
      return state;
    },
    get persistent() {
      return Boolean(storage);
    },
    /** Réglages et vocabulaire. */
    update(mutator, options) {
      mutator(state);
      changed(options);
    },
    updateConversation(id, mutator, options) {
      const conversation = state.conversations[id];
      if (!conversation) return;
      mutator(conversation, state);
      dirtyConversations.add(id);
      changed(options);
    },
    addConversation(conversation) {
      state.conversations[conversation.id] = conversation;
      dirtyConversations.add(conversation.id);
      changed();
    },
    deleteConversation(id) {
      if (!state.conversations[id]) return;
      delete state.conversations[id];
      dirtyConversations.delete(id);
      deletedConversations.add(id);
      changed();
    },
    /** Efface toutes les données (les réglages peuvent être conservés). */
    reset({ keepSettings = false } = {}) {
      Object.keys(state.conversations).forEach((id) => deletedConversations.add(id));
      const { settings } = state;
      state = createInitialState();
      if (keepSettings) state.settings = settings;
      flush();
      listeners.forEach((listener) => listener(state));
    },
    exportData() {
      return { format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString(), ...state };
    },
    /** Remplace les données par une sauvegarde exportée. Lève une erreur si le fichier n'est pas valide. */
    importData(data) {
      if (!data || data.format !== EXPORT_FORMAT || typeof data.conversations !== 'object') {
        throw new Error('Ce fichier n’est pas une sauvegarde de Sprich mit Deutschland.');
      }
      Object.keys(state.conversations).forEach((id) => deletedConversations.add(id));
      const conversations = {};
      for (const conversation of Object.values(data.conversations ?? {})) {
        if (isConversation(conversation)) {
          conversations[conversation.id] = normalizeConversation(conversation);
          deletedConversations.delete(conversation.id);
          dirtyConversations.add(conversation.id);
        }
      }
      state = {
        settings: sanitizeSettings(data.settings),
        vocabulary: data.vocabulary && typeof data.vocabulary === 'object' ? data.vocabulary : {},
        conversations,
      };
      flush();
      listeners.forEach((listener) => listener(state));
    },
    flush,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
