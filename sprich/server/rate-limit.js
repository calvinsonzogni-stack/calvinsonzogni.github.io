/**
 * Limite de requêtes par client (adresse IP), en mémoire.
 *
 * Deux fenêtres fixes : par minute et par jour. Suffisant pour un usage
 * personnel ou entre amis ; sur Cloudflare, chaque instance garde ses propres
 * compteurs (pour un service public, ajouter une règle de « rate limiting »
 * dans le tableau de bord Cloudflare).
 */

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export function createRateLimiter({ perMinute, perDay, now = () => Date.now(), maxClients = 10_000 }) {
  const clients = new Map();

  function prune() {
    // Les entrées les plus anciennes sont en tête de la Map (ordre d'insertion).
    for (const key of clients.keys()) {
      if (clients.size <= maxClients) break;
      clients.delete(key);
    }
  }

  return {
    /** Comptabilise une requête. Renvoie { allowed, retryAfter } (secondes). */
    hit(key) {
      const time = now();
      let entry = clients.get(key);
      if (!entry) {
        entry = { minuteStart: time, minuteCount: 0, dayStart: time, dayCount: 0 };
        clients.set(key, entry);
        prune();
      }
      if (time - entry.minuteStart >= MINUTE) {
        entry.minuteStart = time;
        entry.minuteCount = 0;
      }
      if (time - entry.dayStart >= DAY) {
        entry.dayStart = time;
        entry.dayCount = 0;
      }
      if (entry.dayCount >= perDay) {
        return { allowed: false, retryAfter: Math.ceil((entry.dayStart + DAY - time) / 1000) };
      }
      if (entry.minuteCount >= perMinute) {
        return { allowed: false, retryAfter: Math.ceil((entry.minuteStart + MINUTE - time) / 1000) };
      }
      entry.minuteCount += 1;
      entry.dayCount += 1;
      return { allowed: true, retryAfter: 0 };
    },
  };
}
