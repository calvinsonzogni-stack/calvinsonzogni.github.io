/**
 * Hasard injectable : la logique reçoit une fonction `rng` (0 ≤ x < 1),
 * ce qui rend les tirages reproductibles dans les tests.
 */

/** Générateur déterministe (mulberry32) à partir d'une graine entière. */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Copie mélangée d'un tableau (Fisher-Yates). */
export function shuffle(items, rng = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickOne(items, rng = Math.random) {
  return items[Math.floor(rng() * items.length)];
}

/** Identifiant court et unique (sessions, questions). */
export function makeId(prefix = 'id', rng = Math.random) {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(rng() * 1e9).toString(36)}`;
}
