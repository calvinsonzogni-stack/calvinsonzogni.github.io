/**
 * Moteur de conversation : envoie les messages, fait « écrire » le personnage
 * à un rythme naturel, puis lance l'analyse discrète en arrière-plan.
 *
 * Il vit indépendamment des écrans : si l'on quitte la discussion pendant que
 * le personnage écrit, sa réponse arrive quand même, et les analyses en
 * attente reprennent au prochain lancement.
 *
 * Déroulé d'un tour :
 *   message de l'utilisateur → petite attente (il écrit peut-être encore)
 *   → requête « reply » (indicateur •••) → bulles affichées une à une
 *   → requête « analyze » en arrière-plan (erreurs, vocabulaire, mémoire)
 *
 * Si l'utilisateur envoie un autre message pendant que le personnage
 * « réfléchit », la requête est relancée avec tous ses messages : comme une
 * vraie personne qui lit la suite avant de répondre.
 */
import {
  addMessage, awaitsReply, createAnalysis, createConversation, historyForApi,
  MAX_ANALYSIS_ATTEMPTS, mergeMemory, pendingAnalyses, typingDuration, unansweredUserMessages,
} from '../core/conversation.js';
import { pickSituation } from '../core/encounter.js';
import { mergeVocabulary, recordSightings } from '../core/vocabulary.js';
import { LIMITS } from '../../shared/contract.js';

export const DEFAULT_DELAYS = Object.freeze({
  opening: 900, // avant le premier message du personnage
  debounce: 1100, // après un message de l'utilisateur
  betweenBubbles: 450,
  typingScale: 1, // 0 dans les tests
  analysisRetry: 6000,
});

const CONTEXT_FOR_ANALYSIS = 6;
const MAX_PARALLEL_ANALYSES = 2;

export function createChatEngine({ store, api, now = () => Date.now(), delays = DEFAULT_DELAYS }) {
  const sessions = new Map();
  const listeners = new Set();
  const analysisQueue = [];
  const queuedAnalyses = new Set();
  let runningAnalyses = 0;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(ms, 0)));
  const conversationOf = (id) => store.state.conversations[id] ?? null;

  function session(id) {
    if (!sessions.has(id)) {
      sessions.set(id, { typing: false, error: null, controller: null, debounce: null, delivering: false, replyAfterDelivery: false, startedAt: 0 });
    }
    return sessions.get(id);
  }

  function emit(id) {
    const status = getStatus(id);
    listeners.forEach((listener) => listener(id, status));
  }

  function getStatus(id) {
    const current = sessions.get(id);
    return {
      typing: Boolean(current?.typing),
      busy: Boolean(current && (current.controller || current.delivering || current.debounce)),
      error: current?.error ?? null,
    };
  }

  function cancel(id) {
    const current = sessions.get(id);
    if (!current) return;
    clearTimeout(current.debounce);
    current.debounce = null;
    current.controller?.abort();
    current.controller = null;
    current.typing = false;
    current.replyAfterDelivery = false;
  }

  function scheduleReply(id, delay = delays.debounce) {
    const current = session(id);
    if (current.delivering) {
      current.replyAfterDelivery = true;
      return;
    }
    if (current.controller) {
      // Nouveau message pendant la « réflexion » : on relance avec tout ce qui a été écrit.
      current.controller.abort();
      current.controller = null;
      current.typing = false;
    }
    clearTimeout(current.debounce);
    current.debounce = setTimeout(() => {
      current.debounce = null;
      requestReply(id);
    }, delay);
    emit(id);
  }

  async function requestReply(id) {
    const conversation = conversationOf(id);
    if (!conversation || conversation.status !== 'active' || !awaitsReply(conversation)) return;
    const current = session(id);
    const controller = new AbortController();
    current.controller = controller;
    current.error = null;
    current.typing = true;
    current.startedAt = now();
    emit(id);

    const userMessageIds = unansweredUserMessages(conversation).map((message) => message.id);
    const payload = {
      characterId: conversation.characterId,
      scenarioId: conversation.scenarioId,
      situationId: conversation.situationId,
      level: conversation.level,
      messages: historyForApi(conversation),
      memory: conversation.memory,
      learner: { gender: store.state.settings.learnerGender || null },
    };

    let reply;
    try {
      reply = await api.reply(payload, { signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) return; // remplacée par une nouvelle requête
      current.controller = null;
      current.typing = false;
      current.error = error;
      emit(id);
      return;
    }
    if (current.controller !== controller) return;
    current.controller = null;
    await deliver(id, reply, userMessageIds);
  }

  async function deliver(id, reply, userMessageIds) {
    const current = session(id);
    current.delivering = true;
    const replyMessageIds = [];
    const elapsed = now() - current.startedAt;

    for (const [index, bubble] of reply.messages.entries()) {
      if (index > 0) {
        current.typing = false;
        emit(id);
        await sleep(delays.betweenBubbles);
        current.typing = true;
        emit(id);
      }
      const typing = typingDuration(bubble.de) * delays.typingScale;
      await sleep(index === 0 ? typing - elapsed : typing);
      if (!conversationOf(id)) {
        current.delivering = false;
        return; // conversation supprimée entre-temps
      }
      store.updateConversation(id, (conversation, state) => {
        const message = addMessage(conversation, { role: 'character', text: bubble.de, fr: bubble.fr, at: now() });
        replyMessageIds.push(message.id);
        recordSightings(state.vocabulary, message, id);
      });
    }

    current.typing = false;
    current.delivering = false;
    let analysisId = null;
    store.updateConversation(id, (conversation) => {
      if (reply.leaving) conversation.leaving = true;
      analysisId = createAnalysis(conversation, { userMessageIds, replyMessageIds, now: now() }).id;
    });
    emit(id);
    queueAnalysis(id, analysisId);

    if (current.replyAfterDelivery) {
      current.replyAfterDelivery = false;
      scheduleReply(id);
    }
  }

  /* ——— Analyse discrète ——————————————————————————————————————— */

  function queueAnalysis(conversationId, analysisId) {
    const key = `${conversationId}/${analysisId}`;
    if (queuedAnalyses.has(key)) return;
    queuedAnalyses.add(key);
    analysisQueue.push({ conversationId, analysisId, key });
    pumpAnalyses();
  }

  function pumpAnalyses() {
    while (runningAnalyses < MAX_PARALLEL_ANALYSES && analysisQueue.length) {
      const job = analysisQueue.shift();
      runningAnalyses += 1;
      runAnalysis(job).finally(() => {
        runningAnalyses -= 1;
        queuedAnalyses.delete(job.key);
        pumpAnalyses();
      });
    }
  }

  function analysisPayload(conversation, analysis) {
    const byId = new Map(conversation.messages.map((message, index) => [message.id, { message, index }]));
    const userParts = analysis.userMessageIds.map((id) => byId.get(id)).filter(Boolean);
    const replies = analysis.replyMessageIds.map((id) => byId.get(id)?.message).filter(Boolean);
    const firstIndex = userParts[0]?.index ?? byId.get(analysis.replyMessageIds[0])?.index ?? 0;
    const context = conversation.messages
      .slice(Math.max(firstIndex - CONTEXT_FOR_ANALYSIS, 0), firstIndex)
      .map(({ role, text }) => ({ role, text: text.slice(0, LIMITS.maxTextLength) }));
    return {
      payload: {
        characterId: conversation.characterId,
        level: conversation.level,
        context,
        userText: userParts.map(({ message }) => message.text).join('\n').slice(0, LIMITS.maxTextLength * 3),
        replyTexts: replies.map((message) => message.text.slice(0, LIMITS.maxTextLength)),
        knownFacts: conversation.memory,
      },
      replies,
    };
  }

  /** Modifie une analyse en la retrouvant dans l'état courant (qui a pu être rechargé entre-temps). */
  function updateAnalysis(conversationId, analysisId, mutator, options) {
    store.updateConversation(conversationId, (conversation, state) => {
      const analysis = conversation.analyses.find((candidate) => candidate.id === analysisId);
      if (analysis) mutator(analysis, conversation, state);
    }, options);
  }

  async function runAnalysis({ conversationId, analysisId }) {
    const conversation = conversationOf(conversationId);
    const analysis = conversation?.analyses.find((candidate) => candidate.id === analysisId);
    if (!analysis || analysis.status === 'done' || analysis.attempts >= MAX_ANALYSIS_ATTEMPTS) return;
    const { payload, replies } = analysisPayload(conversation, analysis);
    if (!payload.replyTexts.length) {
      updateAnalysis(conversationId, analysisId, (target) => {
        target.status = 'done';
        target.result = { errors: [], vocabulary: [], facts: [], estimatedLevel: null };
      }, { silent: true });
      return;
    }

    updateAnalysis(conversationId, analysisId, (target) => {
      target.attempts += 1;
    }, { silent: true });

    let result;
    try {
      result = await api.analyze(payload);
    } catch (error) {
      let attempts = MAX_ANALYSIS_ATTEMPTS;
      updateAnalysis(conversationId, analysisId, (target) => {
        target.status = 'failed';
        attempts = target.attempts;
      });
      if (error.retryable && attempts < MAX_ANALYSIS_ATTEMPTS) {
        setTimeout(() => queueAnalysis(conversationId, analysisId), delays.analysisRetry * attempts);
      }
      return;
    }

    updateAnalysis(conversationId, analysisId, (target, owner, state) => {
      target.status = 'done';
      target.result = result;
      mergeMemory(owner, result.facts);
      mergeVocabulary(state.vocabulary, result.vocabulary, {
        conversationId,
        characterId: owner.characterId,
        replyMessages: replies,
        now: now(),
      });
    });
  }

  /* ——— API publique ——————————————————————————————————————————— */

  return {
    /** Crée une conversation et fait venir le premier message du personnage. Renvoie son id. */
    start({ characterId, scenarioId, situationId, level, mode = 'chosen' }) {
      const conversation = createConversation({
        characterId,
        scenarioId,
        situationId: situationId ?? pickSituation(scenarioId).id,
        level,
        mode,
        now: now(),
      });
      store.addConversation(conversation);
      scheduleReply(conversation.id, delays.opening);
      return conversation.id;
    },

    send(id, text) {
      const value = String(text ?? '').trim().slice(0, LIMITS.maxTextLength);
      const conversation = conversationOf(id);
      if (!value || !conversation) return;
      store.updateConversation(id, (target) => {
        addMessage(target, { role: 'user', text: value, at: now() });
        target.leaving = false;
        if (target.status === 'ended') {
          target.status = 'active';
          target.endedAt = null;
        }
      });
      session(id).error = null;
      scheduleReply(id);
    },

    /** Nouvel essai après une erreur. */
    retry(id) {
      const current = session(id);
      current.error = null;
      scheduleReply(id, 0);
    },

    /** À l'ouverture d'une discussion : relance une réponse restée en suspens. */
    ensureReply(id) {
      const conversation = conversationOf(id);
      const status = getStatus(id);
      if (conversation?.status === 'active' && awaitsReply(conversation) && !status.busy && !status.error) {
        scheduleReply(id, delays.opening);
      }
    },

    end(id) {
      cancel(id);
      store.updateConversation(id, (conversation) => {
        conversation.status = 'ended';
        conversation.endedAt = now();
      });
      emit(id);
    },

    resume(id) {
      store.updateConversation(id, (conversation) => {
        conversation.status = 'active';
        conversation.endedAt = null;
        conversation.leaving = false;
      });
    },

    setLevel(id, level) {
      store.updateConversation(id, (conversation) => {
        conversation.level = level;
      });
    },

    remove(id) {
      cancel(id);
      sessions.delete(id);
      store.deleteConversation(id);
    },

    status: getStatus,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Donne une nouvelle chance aux analyses qui ont échoué plusieurs fois (bouton du bilan). */
    retryFailedAnalyses(conversationId) {
      store.updateConversation(conversationId, (conversation) => {
        conversation.analyses.filter((analysis) => analysis.status === 'failed').forEach((analysis) => {
          analysis.attempts = 0;
        });
      });
      this.resumePendingAnalyses(conversationId);
    },

    /** Relance les analyses interrompues (au démarrage, au retour du réseau, à l'ouverture d'un bilan). */
    resumePendingAnalyses(conversationId = null) {
      const conversations = conversationId ? [conversationOf(conversationId)].filter(Boolean) : Object.values(store.state.conversations);
      for (const conversation of conversations) {
        for (const analysis of pendingAnalyses(conversation)) queueAnalysis(conversation.id, analysis.id);
      }
    },
  };
}
