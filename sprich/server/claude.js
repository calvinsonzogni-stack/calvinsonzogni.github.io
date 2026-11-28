/**
 * Appels au modèle Claude, via le SDK officiel Anthropic.
 *
 * - Sorties structurées (`output_config.format`) : la réponse respecte toujours
 *   le schéma JSON attendu.
 * - Repli côté serveur (`fallbacks: "default"`) : si les filtres de sécurité du
 *   modèle déclinent une requête, l'API la relance d'elle-même sur le modèle
 *   recommandé pour ce cas, dans le même appel.
 * - Cache de prompt sur le prompt système et sur l'historique.
 *
 * Les erreurs du SDK sont traduites en `UpstreamError` (code + statut HTTP)
 * pour que l'application affiche un message clair.
 */
import Anthropic from '@anthropic-ai/sdk';
import { normalizeAnalysis, normalizeReply } from '../shared/contract.js';
import { ANALYSIS_SCHEMA, REPLY_SCHEMA } from './schemas.js';
import { buildCharacterMessages, buildCharacterSystemPrompt } from './prompts/character.js';
import { buildAnalysisSystemPrompt, buildAnalysisUserMessage } from './prompts/analysis.js';

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
// La réflexion du modèle compte dans max_tokens : on laisse de la marge.
const MAX_TOKENS = 8000;
const REQUEST_TIMEOUT_MS = 60_000;

export class UpstreamError extends Error {
  constructor(code, message, { status = 502, cause } = {}) {
    super(message, { cause });
    this.name = 'UpstreamError';
    this.code = code;
    this.status = status;
  }
}

function translateError(error) {
  if (error instanceof UpstreamError) return error;
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError || error instanceof Anthropic.NotFoundError) {
    return new UpstreamError('server_misconfigured', 'Le serveur est mal configuré (clé API ou modèle).', { status: 500, cause: error });
  }
  if (error instanceof Anthropic.RateLimitError || error instanceof Anthropic.InternalServerError) {
    return new UpstreamError('busy', 'Le service est très demandé en ce moment. Réessaie dans un instant.', { status: 503, cause: error });
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new UpstreamError('timeout', 'La réponse a pris trop de temps.', { status: 504, cause: error });
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new UpstreamError('upstream_unavailable', 'Le service de conversation est injoignable.', { status: 502, cause: error });
  }
  if (error instanceof Anthropic.BadRequestError) {
    return new UpstreamError('upstream_rejected', 'La requête a été refusée par le service de conversation.', { status: 502, cause: error });
  }
  if (error instanceof Anthropic.APIError) {
    return new UpstreamError('upstream_error', 'Le service de conversation a renvoyé une erreur.', { status: 502, cause: error });
  }
  return new UpstreamError('internal', 'Erreur interne du serveur.', { status: 500, cause: error });
}

/**
 * @param {object} options
 * @param {Anthropic} [options.client]  client injecté (tests) ; sinon créé avec `apiKey`.
 */
export function createClaude({ apiKey, chatModel, analysisModel, chatEffort, analysisEffort, client = null }) {
  const anthropic = client ?? new Anthropic({ apiKey, maxRetries: 2, timeout: REQUEST_TIMEOUT_MS });

  async function generate({ model, effort, system, messages, schema }) {
    let response;
    try {
      response = await anthropic.beta.messages.create({
        model,
        max_tokens: MAX_TOKENS,
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        output_config: { effort, format: { type: 'json_schema', schema } },
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        messages,
      });
    } catch (error) {
      throw translateError(error);
    }

    if (response.stop_reason === 'refusal') {
      throw new UpstreamError('refused', 'Ce message n’a pas pu recevoir de réponse.', { status: 422 });
    }
    if (response.stop_reason === 'max_tokens') {
      throw new UpstreamError('truncated', 'La réponse a été coupée. Réessaie.', { status: 502 });
    }
    const text = response.content.filter((block) => block.type === 'text').map((block) => block.text).join('');
    try {
      return JSON.parse(text);
    } catch (error) {
      throw new UpstreamError('invalid_output', 'Réponse illisible du service de conversation.', { status: 502, cause: error });
    }
  }

  return {
    /** Réponse du personnage : { messages: [{ de, fr }], leaving } */
    async reply(request) {
      const data = await generate({
        model: chatModel,
        effort: chatEffort,
        system: buildCharacterSystemPrompt(request),
        messages: buildCharacterMessages(request),
        schema: REPLY_SCHEMA,
      });
      const reply = normalizeReply(data);
      if (!reply.messages.length) throw new UpstreamError('empty_reply', 'Réponse vide. Réessaie.', { status: 502 });
      return reply;
    },

    /** Analyse discrète d'un échange : { errors, vocabulary, facts, estimatedLevel } */
    async analyze(request) {
      const data = await generate({
        model: analysisModel,
        effort: analysisEffort,
        system: buildAnalysisSystemPrompt(request),
        messages: [{ role: 'user', content: buildAnalysisUserMessage(request) }],
        schema: ANALYSIS_SCHEMA,
      });
      return normalizeAnalysis(data);
    },
  };
}
