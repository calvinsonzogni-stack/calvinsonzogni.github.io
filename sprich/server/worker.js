/**
 * Point d'entrée Cloudflare Workers : l'API sous /api/*, et (facultatif)
 * l'application elle-même grâce à la liaison ASSETS définie dans wrangler.toml.
 *
 *   npx wrangler secret put ANTHROPIC_API_KEY
 *   npx wrangler deploy
 */
import { readConfig } from './config.js';
import { createClaude } from './claude.js';
import { createHandler } from './handler.js';

let cached = null;

function handlerFor(env) {
  if (!cached) {
    const config = readConfig(env);
    cached = createHandler({ config, claude: config.apiKey ? createClaude(config) : null });
  }
  return cached;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/')) {
      return handlerFor(env)(request, { clientIp: request.headers.get('cf-connecting-ip') });
    }
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response('Introuvable', { status: 404 });
  },
};
