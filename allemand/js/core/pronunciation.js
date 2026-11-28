/**
 * Assemble la prononciation « à la française » d'un texte allemand, mot à mot.
 * Les virgules, points d'interrogation et d'exclamation sont conservés pour le rythme.
 * Renvoie null si un mot est inconnu : on n'affiche jamais une prononciation incomplète.
 */
import { PRONUNCIATION } from '../../data/pronunciation.js';

export function missingWords(text) {
  return (String(text).match(/\p{L}+/gu) ?? [])
    .map((word) => word.toLowerCase())
    .filter((word) => !PRONUNCIATION[word]);
}

export function pronounce(text) {
  const parts = String(text).match(/\p{L}+|[,?!]/gu) ?? [];
  const out = [];
  for (const part of parts) {
    if (/[,?!]/.test(part)) {
      if (!out.length) continue;
      // En français, on met une espace avant « ? » et « ! », pas avant la virgule.
      out[out.length - 1] += part === ',' ? ',' : ` ${part}`;
      continue;
    }
    const figure = PRONUNCIATION[part.toLowerCase()];
    if (!figure) return null;
    out.push(figure);
  }
  return out.length ? out.join(' ') : null;
}
