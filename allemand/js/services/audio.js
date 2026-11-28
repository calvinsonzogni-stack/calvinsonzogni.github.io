/**
 * Prononciation des phrases allemandes.
 *
 * L'application ne parle qu'à cette façade (`speak`, `stop`, `isAvailable`).
 * La synthèse vocale du navigateur est le premier « fournisseur » ; on pourra
 * plus tard ajouter des enregistrements audio ou un service externe en
 * insérant un autre fournisseur en tête de liste, sans toucher aux écrans.
 *
 * Interface d'un fournisseur :
 *   { name, isAvailable(): boolean, speak(text, { lang, rate }): Promise<void>, stop(): void }
 */

export function createWebSpeechProvider() {
  const synth = globalThis.speechSynthesis;
  const Utterance = globalThis.SpeechSynthesisUtterance;
  let voices = [];

  function loadVoices() {
    voices = synth?.getVoices?.() ?? [];
  }

  if (synth) {
    loadVoices();
    synth.addEventListener?.('voiceschanged', loadVoices);
  }

  /** Préfère une voix allemande d'Allemagne, puis toute voix allemande. */
  function pickVoice(lang) {
    const base = lang.split('-')[0];
    return voices.find((v) => v.lang === lang && v.localService)
      ?? voices.find((v) => v.lang === lang)
      ?? voices.find((v) => v.lang?.toLowerCase().startsWith(base));
  }

  return {
    name: 'web-speech',
    isAvailable: () => Boolean(synth && Utterance),
    speak(text, { lang = 'de-DE', rate = 0.9 } = {}) {
      return new Promise((resolve) => {
        synth.cancel();
        const utterance = new Utterance(text);
        utterance.lang = lang;
        utterance.rate = rate;
        const voice = pickVoice(lang);
        if (voice) utterance.voice = voice;
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        synth.speak(utterance);
      });
    },
    stop() {
      synth?.cancel();
    },
  };
}

export function createAudio(providers = [createWebSpeechProvider()]) {
  const provider = () => providers.find((p) => p.isAvailable());

  return {
    isAvailable: () => Boolean(provider()),
    speak(text, options) {
      const active = provider();
      return active ? active.speak(text, options) : Promise.resolve();
    },
    stop() {
      providers.forEach((p) => p.stop());
    },
  };
}
