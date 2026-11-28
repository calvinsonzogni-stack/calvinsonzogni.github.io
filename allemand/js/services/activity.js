/**
 * Temps d'entraînement du jour (pour l'objectif quotidien).
 *
 * On ne compte que le temps réellement actif : la page est visible, l'utilisateur
 * est sur un écran d'exercice, et il a interagi dans la dernière minute.
 */
import { addPracticeTime } from '../core/progress.js';

const TICK_SECONDS = 15;
const IDLE_AFTER_MS = 60_000;

export function createActivityTracker({ store, isPracticing }) {
  let lastInteraction = 0;
  let timer = null;

  const markActive = () => {
    lastInteraction = Date.now();
  };

  function tick() {
    const active = document.visibilityState === 'visible'
      && isPracticing()
      && Date.now() - lastInteraction < IDLE_AFTER_MS;
    if (active) {
      store.update((state) => addPracticeTime(state.progress, TICK_SECONDS), { silent: true });
    }
  }

  return {
    start() {
      ['pointerdown', 'keydown', 'input', 'scroll'].forEach((type) => {
        window.addEventListener(type, markActive, { passive: true, capture: true });
      });
      markActive();
      timer = setInterval(tick, TICK_SECONDS * 1000);
    },
    stop() {
      clearInterval(timer);
    },
  };
}
