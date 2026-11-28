/**
 * Client HTTP de l'API (voir shared/contract.js et server/handler.js).
 * Aucune clé secrète ici : le navigateur ne parle qu'au serveur de l'application.
 */
import { API_ROUTES, normalizeAnalysis, normalizeReply } from '../../shared/contract.js';

const TIMEOUT_MS = 90_000;

export class ApiError extends Error {
  constructor(code, message, { status = 0, retryAfter = 0 } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
  }

  /** Vaut la peine de réessayer automatiquement plus tard. */
  get retryable() {
    return ['offline', 'unreachable', 'timeout', 'busy', 'rate_limited', 'upstream_unavailable', 'upstream_error', 'truncated', 'invalid_output', 'empty_reply'].includes(this.code);
  }
}

function joinUrl(base, path) {
  return `${(base ?? '').replace(/\/+$/, '')}${path}`;
}

/**
 * @param {object} options
 * @param {() => string} options.getBaseUrl     adresse du serveur ('' = même adresse que l'app)
 * @param {() => string} options.getAccessCode  code d'accès facultatif
 */
export function createApi({ getBaseUrl, getAccessCode, fetchImpl = (...args) => globalThis.fetch(...args) }) {
  async function request(path, { method = 'GET', body, signal } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), TIMEOUT_MS);
    const abort = () => controller.abort(signal.reason);
    signal?.addEventListener('abort', abort, { once: true });

    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const accessCode = getAccessCode?.();
    if (accessCode) headers['X-Access-Code'] = accessCode;

    let response;
    try {
      response = await fetchImpl(joinUrl(getBaseUrl?.(), path), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        credentials: 'omit',
      });
    } catch (error) {
      if (signal?.aborted) throw error; // annulé volontairement : on laisse remonter l'AbortError
      if (controller.signal.reason?.name === 'TimeoutError') throw new ApiError('timeout', 'La réponse a pris trop de temps.');
      const offline = globalThis.navigator?.onLine === false;
      throw new ApiError(offline ? 'offline' : 'unreachable', offline ? 'Tu es hors connexion.' : 'Impossible de joindre le serveur de conversation.');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      // Réponse non JSON (page d'erreur d'un hébergeur, mauvaise adresse…)
    }
    if (!response.ok || !data) {
      const code = data?.error?.code ?? (response.status === 404 ? 'no_server' : 'http_error');
      const message = data?.error?.message
        ?? (response.status === 404 ? 'Aucun serveur de conversation à cette adresse.' : `Erreur du serveur (${response.status}).`);
      throw new ApiError(code, message, { status: response.status, retryAfter: Number(response.headers.get('retry-after') ?? 0) });
    }
    return data;
  }

  return {
    /** { ok, ready, accessCodeRequired } */
    async health({ signal } = {}) {
      const data = await request(API_ROUTES.health, { signal });
      if (data.ok !== true) throw new ApiError('no_server', 'Aucun serveur de conversation à cette adresse.');
      return data;
    },
    async reply(payload, { signal } = {}) {
      const reply = normalizeReply(await request(API_ROUTES.reply, { method: 'POST', body: payload, signal }));
      if (!reply.messages.length) throw new ApiError('empty_reply', 'Réponse vide.');
      return reply;
    },
    async analyze(payload, { signal } = {}) {
      return normalizeAnalysis(await request(API_ROUTES.analyze, { method: 'POST', body: payload, signal }));
    },
  };
}
