/**
 * Lecture à voix haute en allemand (synthèse vocale du navigateur).
 *
 * Choix de la voix, si l'utilisateur n'en a pas imposé une :
 *   1. allemand d'Allemagne de préférence (de-DE), puis toute voix allemande ;
 *   2. les voix « naturelles » / « premium » / Google en priorité ;
 *   3. une voix féminine ou masculine selon le personnage, quand le nom de la
 *      voix permet de le savoir.
 *
 * Pour une voix de synthèse externe (service payant), il suffira d'ajouter un
 * autre moteur derrière la même interface : speak(), stop(), isAvailable().
 */

const FEMALE = /\b(anna|petra|katja|hedda|marlene|vicki|helena|amala|seraphina|elke|ingrid|gisela|klara|louisa|maja|tanja|conny|katharina|leni|lea|google deutsch)\b/i;
const MALE = /\b(markus|yannick|stefan|conrad|hans|killian|florian|ralf|viktor|martin|bernd|christoph|kasper|jonas|klaus|dieter|tobias|reed|daniel)\b/i;
const QUALITY = /(natural|neural|premium|enhanced|online)/i;

function voiceScore(voice, gender) {
  let score = 0;
  if (voice.lang === 'de-DE') score += 4;
  else if (voice.lang?.toLowerCase().startsWith('de')) score += 2;
  if (QUALITY.test(voice.name)) score += 3;
  if (/google/i.test(voice.name)) score += 2;
  if (gender === 'f' && FEMALE.test(voice.name)) score += 2;
  if (gender === 'm' && MALE.test(voice.name)) score += 2;
  if (gender === 'f' && MALE.test(voice.name)) score -= 2;
  if (gender === 'm' && FEMALE.test(voice.name)) score -= 2;
  return score;
}

export function createSpeech() {
  const synth = globalThis.speechSynthesis;
  const Utterance = globalThis.SpeechSynthesisUtterance;
  const listeners = new Set();
  let voices = [];
  let current = null; // { id, resolve }

  function loadVoices() {
    voices = (synth?.getVoices?.() ?? []).filter((voice) => voice.lang?.toLowerCase().startsWith('de'));
    listeners.forEach((listener) => listener({ type: 'voices' }));
  }

  if (synth) {
    loadVoices();
    synth.addEventListener?.('voiceschanged', loadVoices);
  }

  function pickVoice({ voiceURI, gender }) {
    if (voiceURI) {
      const chosen = voices.find((voice) => voice.voiceURI === voiceURI);
      if (chosen) return chosen;
    }
    return [...voices].sort((a, b) => voiceScore(b, gender) - voiceScore(a, gender))[0] ?? null;
  }

  function finish(id) {
    if (current?.id !== id) return;
    const { resolve } = current;
    current = null;
    listeners.forEach((listener) => listener({ type: 'end', id }));
    resolve();
  }

  return {
    isAvailable: () => Boolean(synth && Utterance),
    get voices() {
      return voices;
    },
    get speakingId() {
      return current?.id ?? null;
    },
    /**
     * Lit `text`. `id` identifie ce qui est lu (pour l'état du bouton) ; relire
     * le même id pendant la lecture l'arrête.
     */
    speak(text, { id = text, rate = 1, voiceURI = '', gender = null } = {}) {
      if (!synth || !Utterance) return Promise.resolve();
      if (current) {
        const previous = current.id;
        synth.cancel();
        finish(previous);
        if (previous === id) return Promise.resolve();
      }
      return new Promise((resolve) => {
        const utterance = new Utterance(text.replace(/[\p{Extended_Pictographic}️‍]/gu, ''));
        utterance.lang = 'de-DE';
        // Les vitesses du navigateur sont un peu rapides pour apprendre : 1 × correspond à 0,95.
        utterance.rate = rate * 0.95;
        const voice = pickVoice({ voiceURI, gender });
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        }
        current = { id, resolve };
        utterance.onend = () => finish(id);
        utterance.onerror = () => finish(id);
        listeners.forEach((listener) => listener({ type: 'start', id }));
        synth.speak(utterance);
      });
    },
    stop() {
      if (!current) return;
      const { id } = current;
      synth?.cancel();
      finish(id);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
