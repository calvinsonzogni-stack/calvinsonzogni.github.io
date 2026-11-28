/**
 * Point d'entrée Netlify Functions : l'API sous /api/*.
 * Même code que le serveur Node et le Worker Cloudflare (server/handler.js).
 *
 * La clé API se règle dans Netlify : Site configuration → Environment variables
 * → ANTHROPIC_API_KEY (voir README). Elle n'est jamais envoyée au navigateur.
 */
import { readConfig } from '../../server/config.js';
import { createClaude } from '../../server/claude.js';
import { createHandler } from '../../server/handler.js';

let handle = null;

export default async (request, context) => {
  if (!handle) {
    const config = readConfig(process.env);
    handle = createHandler({ config, claude: config.apiKey ? createClaude(config) : null });
  }
  return handle(request, { clientIp: context?.ip ?? null });
};

export const config = { path: '/api/*' };
