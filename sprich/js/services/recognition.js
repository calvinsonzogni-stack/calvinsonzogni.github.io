/**
 * Dictée vocale en allemand (reconnaissance vocale du navigateur).
 * Disponible sur Chrome, Edge et Safari ; pas sur Firefox. La reconnaissance
 * peut passer par le service du navigateur (Google, Apple).
 */

export function createRecognition() {
  const Recognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
  let active = null;

  return {
    isAvailable: () => Boolean(Recognition),
    get listening() {
      return Boolean(active);
    },
    /**
     * Démarre l'écoute. `onText(texte, final)` reçoit la transcription au fil
     * de l'eau ; `onEnd(erreur?)` est appelé à la fin.
     */
    start({ onText, onEnd }) {
      if (!Recognition || active) return false;
      const recognition = new Recognition();
      recognition.lang = 'de-DE';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      let failure = null;

      recognition.onresult = (event) => {
        let text = '';
        let final = true;
        for (const result of event.results) {
          text += result[0].transcript;
          if (!result.isFinal) final = false;
        }
        onText(text.trim(), final);
      };
      recognition.onerror = (event) => {
        failure = event.error;
      };
      recognition.onend = () => {
        active = null;
        onEnd(failure);
      };
      active = recognition;
      try {
        recognition.start();
      } catch (error) {
        active = null;
        onEnd(error.name ?? 'error');
        return false;
      }
      return true;
    },
    stop() {
      active?.stop();
    },
  };
}

/** Message clair pour une erreur de dictée. */
export function recognitionErrorMessage(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Autorise l’accès au micro pour dicter ton message.';
    case 'no-speech':
      return 'Je n’ai rien entendu. Réessaie en parlant un peu plus fort.';
    case 'audio-capture':
      return 'Aucun micro détecté.';
    case 'network':
      return 'La dictée a besoin d’une connexion Internet.';
    default:
      return 'La dictée n’a pas fonctionné. Réessaie.';
  }
}
