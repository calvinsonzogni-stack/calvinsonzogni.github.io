/**
 * Faux modèle pour les tests de bout en bout (et pour une démo locale sans clé
 * API : `node tests/e2e/demo-server.mjs`). Réponses scriptées et déterministes.
 * N'est JAMAIS utilisé par l'application réelle.
 */
import { UpstreamError } from '../../server/claude.js';

const OPENINGS = {
  anna: { de: 'Hey :) Ich glaube, ich habe dich hier noch nie gesehen. Bist du neu hier?', fr: 'Salut :) Il me semble que c’est la première fois que je te vois ici. Tu viens d’arriver ?' },
  guenter: { de: 'Guten Tag! Entschuldigen Sie, ist dieser Platz noch frei?', fr: 'Bonjour ! Excusez-moi, cette place est-elle encore libre ?' },
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createFakeClaude({ latency = 350 } = {}) {
  const calls = [];
  return {
    calls,
    async reply(request) {
      calls.push({ type: 'reply', request });
      await wait(latency);
      const last = request.messages.at(-1)?.text ?? '';
      if (/FEHLER/.test(last)) throw new UpstreamError('busy', 'Le service est très demandé en ce moment. Réessaie dans un instant.', { status: 503 });
      if (!request.messages.length) {
        const opening = OPENINGS[request.character.id] ?? { de: `Hallo! Ich bin ${request.character.name}. Na, wie geht's?`, fr: `Salut ! Moi c’est ${request.character.name}. Alors, ça va ?` };
        return { messages: [opening], leaving: false };
      }
      if (/frankreich/i.test(last)) {
        return {
          messages: [
            { de: 'Oh echt? Cool! Du kommst aus Frankreich?', fr: 'Ah bon ? Cool ! Tu viens de France ?' },
            { de: 'Aus welcher Stadt kommst du?', fr: 'Tu viens de quelle ville ?' },
          ],
          leaving: false,
        };
      }
      if (/tschüss|ciao/i.test(last)) {
        return { messages: [{ de: 'Oh, schade! Tschüss, bis bald 👋', fr: 'Oh, dommage ! Salut, à bientôt 👋' }], leaving: true };
      }
      return { messages: [{ de: 'Keine Ahnung, ehrlich gesagt 😅 Und du?', fr: 'Aucune idée, honnêtement 😅 Et toi ?' }], leaving: false };
    },
    async analyze(request) {
      calls.push({ type: 'analyze', request });
      await wait(latency / 2);
      const vocabulary = [];
      const reply = request.replyTexts.join(' ');
      if (/Keine Ahnung/.test(reply)) vocabulary.push({ de: 'Keine Ahnung', fr: 'Aucune idée', type: 'expression', example: 'Keine Ahnung, ehrlich gesagt 😅', exampleFr: 'Aucune idée, honnêtement 😅', forms: ['Keine Ahnung'] });
      if (/noch nie gesehen/.test(reply)) vocabulary.push({ de: 'neu hier', fr: 'nouveau / nouvelle ici', type: 'expression', example: 'Bist du neu hier?', exampleFr: 'Tu es nouveau ici ?', forms: ['neu hier'] });
      if (/aus welcher Stadt/i.test(reply)) vocabulary.push({ de: 'die Stadt', fr: 'la ville', type: 'word', example: 'Aus welcher Stadt kommst du?', exampleFr: 'Tu viens de quelle ville ?', forms: ['Stadt'] });
      const errors = [];
      const facts = [];
      if (/von Frankreich/i.test(request.userText)) {
        errors.push({ original: 'von Frankreich', correction: 'Ich komme aus Frankreich.', category: 'preposition', explanation: 'Pour dire d’où l’on vient, on utilise « aus » : aus Frankreich, aus Berlin.', importance: 'high' });
        facts.push('Tu viens de France');
      }
      if (/habe gegangen/i.test(request.userText)) {
        errors.push({ original: 'Ich habe gegangen', correction: 'Ich bin nach Berlin gegangen.', category: 'auxiliary', explanation: 'Les verbes de déplacement comme « gehen » forment le parfait avec « sein ».', importance: 'high' });
      }
      return {
        errors,
        vocabulary,
        facts,
        estimatedLevel: request.userText ? 'A2' : null,
      };
    },
  };
}
