/**
 * API HTTP, écrite avec les objets standard Request / Response : le même code
 * tourne sur Node (server/node.mjs) et sur Cloudflare Workers (server/worker.js).
 *
 * Sécurité :
 * - la clé API reste côté serveur ; les prompts sont construits ici à partir
 *   d'identifiants validés (personnage, scénario…), le navigateur ne peut donc
 *   pas détourner le serveur pour un autre usage ;
 * - origines autorisées (CORS), code d'accès facultatif, limite de requêtes,
 *   taille de requête bornée ;
 * - aucun contenu de conversation n'est écrit dans les journaux.
 */
import { API_ROUTES, ContractError, LIMITS, parseAnalyzeRequest, parseReplyRequest } from '../shared/contract.js';
import { UpstreamError } from './claude.js';
import { createRateLimiter } from './rate-limit.js';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...headers } });
}

function failure(status, code, message, headers) {
  return json(status, { error: { code, message } }, headers);
}

/** Comparaison en temps constant (évite de deviner le code caractère par caractère). */
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isOriginAllowed(origin, requestUrl, allowedOrigins) {
  if (!origin) return true; // requête sans navigateur (curl, tests) ou navigation simple
  if (origin === requestUrl.origin) return true; // l'application servie par ce même serveur
  return allowedOrigins.includes('*') || allowedOrigins.includes(origin);
}

function corsHeaders(origin) {
  if (!origin) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Access-Code',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

async function readJson(request) {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > LIMITS.maxBodyBytes) throw new ContractError('Requête trop volumineuse.');
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) {
    throw new ContractError('Le corps de la requête doit être du JSON.');
  }
  const text = await request.text();
  if (text.length > LIMITS.maxBodyBytes) throw new ContractError('Requête trop volumineuse.');
  try {
    return JSON.parse(text);
  } catch {
    throw new ContractError('JSON invalide.');
  }
}

/**
 * @param {object} options
 * @param {ReturnType<import('./config.js').readConfig>} options.config
 * @param {ReturnType<import('./claude.js').createClaude> | null} options.claude  null si aucune clé API n'est configurée
 */
export function createHandler({ config, claude, logger = console, now }) {
  const limiter = createRateLimiter({ ...config.rateLimit, now });

  const routes = {
    [API_ROUTES.reply]: async (body) => claude.reply(parseReplyRequest(body)),
    [API_ROUTES.analyze]: async (body) => claude.analyze(parseAnalyzeRequest(body)),
  };

  return async function handle(request, { clientIp = null } = {}) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');

    if (!isOriginAllowed(origin, url, config.allowedOrigins)) {
      return failure(403, 'origin_not_allowed', 'Ce site n’est pas autorisé à utiliser ce serveur (voir ALLOWED_ORIGINS).');
    }
    const cors = corsHeaders(origin);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (url.pathname === API_ROUTES.health) {
      if (request.method !== 'GET') return failure(405, 'method_not_allowed', 'Méthode non autorisée.', cors);
      return json(200, { ok: true, ready: Boolean(claude), accessCodeRequired: Boolean(config.accessCode) }, cors);
    }

    const route = routes[url.pathname];
    if (!route) return failure(404, 'not_found', 'Adresse inconnue.', cors);
    if (request.method !== 'POST') return failure(405, 'method_not_allowed', 'Méthode non autorisée.', cors);

    if (!claude) {
      return failure(503, 'not_configured', 'Le serveur n’a pas encore de clé API (variable ANTHROPIC_API_KEY).', cors);
    }
    if (config.accessCode && !safeEqual(request.headers.get('x-access-code') ?? '', config.accessCode)) {
      return failure(401, 'access_code_required', 'Code d’accès manquant ou incorrect.', cors);
    }

    const limit = limiter.hit(clientIp ?? 'anonymous');
    if (!limit.allowed) {
      return failure(429, 'rate_limited', 'Trop de messages d’un coup. Fais une petite pause.', { ...cors, 'Retry-After': String(limit.retryAfter) });
    }

    try {
      const body = await readJson(request);
      return json(200, await route(body), cors);
    } catch (error) {
      if (error instanceof ContractError) return failure(400, 'invalid_request', error.message, cors);
      if (error instanceof UpstreamError) {
        logger.warn(`[api] ${url.pathname} → ${error.code}${error.cause ? ` (${error.cause.status ?? ''} ${error.cause.message ?? error.cause})` : ''}`);
        return failure(error.status, error.code, error.message, cors);
      }
      logger.error(`[api] ${url.pathname} → erreur inattendue`, error);
      return failure(500, 'internal', 'Erreur interne du serveur.', cors);
    }
  };
}
