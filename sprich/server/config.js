/**
 * Configuration du serveur, lue dans les variables d'environnement.
 * Fonctionne avec `process.env` (Node) comme avec l'objet `env` d'un Worker.
 *
 *   ANTHROPIC_API_KEY      obligatoire — ne quitte jamais le serveur
 *   CHAT_MODEL             modèle des personnages        (défaut : claude-opus-5-5)
 *   ANALYSIS_MODEL         modèle de l'analyse discrète  (défaut : claude-opus-5-5)
 *   CHAT_EFFORT            effort des personnages        (défaut : low — réponses rapides)
 *   ANALYSIS_EFFORT        effort de l'analyse           (défaut : medium — plus précis)
 *   ALLOWED_ORIGINS        sites autorisés à appeler l'API, séparés par des virgules
 *                          (ex. https://moncompte.github.io). Le site servi par le
 *                          serveur lui-même est toujours autorisé.
 *   ACCESS_CODE            facultatif : code à saisir dans les paramètres de l'app
 *   RATE_LIMIT_PER_MINUTE  requêtes par minute et par adresse IP (défaut : 30)
 *   RATE_LIMIT_PER_DAY     requêtes par jour et par adresse IP   (défaut : 1500)
 */

export const DEFAULT_MODEL = 'claude-opus-5-5';
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];

function positiveInteger(value, fallback) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function effort(value, fallback) {
  return EFFORTS.includes(value) ? value : fallback;
}

export function readConfig(env = {}) {
  return {
    apiKey: env.ANTHROPIC_API_KEY?.trim() || null,
    chatModel: env.CHAT_MODEL?.trim() || DEFAULT_MODEL,
    analysisModel: env.ANALYSIS_MODEL?.trim() || DEFAULT_MODEL,
    chatEffort: effort(env.CHAT_EFFORT, 'low'),
    analysisEffort: effort(env.ANALYSIS_EFFORT, 'medium'),
    allowedOrigins: (env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    accessCode: env.ACCESS_CODE?.trim() || null,
    rateLimit: {
      perMinute: positiveInteger(env.RATE_LIMIT_PER_MINUTE, 30),
      perDay: positiveInteger(env.RATE_LIMIT_PER_DAY, 1500),
    },
  };
}
