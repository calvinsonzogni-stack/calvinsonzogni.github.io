/**
 * État de la connexion au serveur de conversation (vérifié au démarrage,
 * au retour du réseau et depuis les paramètres).
 *
 *   status : 'unknown' | 'checking' | 'ok' | 'not_ready' | 'error'
 */
export function createConnection(api) {
  let state = { status: 'unknown', error: null, accessCodeRequired: false };
  const listeners = new Set();
  let pending = null;

  function set(next) {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener(state));
  }

  return {
    get state() {
      return state;
    },
    check() {
      if (pending) return pending;
      set({ status: 'checking', error: null });
      pending = api.health()
        .then((health) => set({ status: health.ready ? 'ok' : 'not_ready', accessCodeRequired: Boolean(health.accessCodeRequired) }))
        .catch((error) => set({ status: 'error', error }))
        .finally(() => {
          pending = null;
        })
        .then(() => state);
      return pending;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
