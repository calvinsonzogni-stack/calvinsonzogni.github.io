/**
 * Correction d'une traduction.
 *
 * Trois verdicts :
 * - « correct »   : la réponse correspond (après normalisation) à une traduction acceptée ;
 * - « almost »    : tous les segments clés sont présents (formulation différente ou faute de frappe) ;
 * - « incorrect » : au moins un segment clé manque, ou le sens est inversé (négation).
 *
 * Les segments manquants indiquent précisément ce qui n'a pas été compris :
 * c'est ce qui alimente « À retenir » et la mémoire des difficultés.
 */
import { normalizeFrench, levenshtein, typoDistance, typoTolerance, diffTokens } from './text.js';

const NEGATION = /\b(pas|jamais|aucun|aucune)\b/;

/** Cherche un segment clé dans la réponse : 'exact', 'typo' ou 'missing'. */
export function matchChunk(normalizedAnswer, chunk) {
  const padded = ` ${normalizedAnswer} `;
  const targets = chunk.match.map(normalizeFrench);
  if (targets.some((target) => padded.includes(` ${target} `))) return 'exact';

  const answerTokens = normalizedAnswer.split(' ');
  for (const target of targets) {
    const targetTokens = target.split(' ');
    const size = targetTokens.length;
    for (let start = 0; start + size <= answerTokens.length; start += 1) {
      const fits = targetTokens.every((word, k) => {
        const typed = answerTokens[start + k];
        return typed === word || typoDistance(typed, word) <= typoTolerance(word);
      });
      if (fits) return 'typo';
    }
  }
  return 'missing';
}

/** Découpe un texte en mots et séparateurs, en gardant la mise en forme d'origine. */
function segment(text) {
  return (String(text).match(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu) ?? []).map((part) => {
    const isWord = /[\p{L}\p{N}]/u.test(part);
    return { text: part, key: isWord ? normalizeFrench(part) : null };
  });
}

/**
 * Comparaison visuelle mot à mot entre la réponse et la traduction attendue.
 * Chaque mot reçoit `ok: false` s'il n'a pas d'équivalent de l'autre côté.
 */
export function buildDiff(answer, expected) {
  const left = segment(answer);
  const right = segment(expected);
  const leftWords = left.filter((part) => part.key);
  const rightWords = right.filter((part) => part.key);
  const { aCommon, bCommon } = diffTokens(leftWords.map((p) => p.key), rightWords.map((p) => p.key));
  leftWords.forEach((part, i) => { part.ok = aCommon[i]; });
  rightWords.forEach((part, i) => { part.ok = bCommon[i]; });
  const clean = (parts) => parts.map(({ text, key, ok }) => ({ text, word: Boolean(key), ok: key ? ok : true }));
  return { answer: clean(left), expected: clean(right) };
}

export function checkTranslation(sentence, answer) {
  const normalized = normalizeFrench(answer);
  if (!normalized) return { verdict: 'empty' };

  const references = [sentence.fr, ...(sentence.accepted ?? [])].map((text) => {
    const norm = normalizeFrench(text);
    return { text, distance: levenshtein(norm, normalized) };
  });
  const exact = references.find((ref) => ref.distance === 0);
  const closest = exact ?? references.reduce((best, ref) => (ref.distance < best.distance ? ref : best));

  const chunks = sentence.chunks.map((chunk) => ({
    de: chunk.de,
    fr: chunk.fr,
    concepts: chunk.concepts,
    status: matchChunk(normalized, chunk),
  }));

  const polarityMismatch = NEGATION.test(normalized) !== NEGATION.test(normalizeFrench(sentence.fr));
  const allChunksFound = chunks.every((chunk) => chunk.status !== 'missing');

  let verdict = 'incorrect';
  if (exact) verdict = 'correct';
  else if (allChunksFound && !polarityMismatch) verdict = 'almost';

  return {
    verdict,
    answer: String(answer).trim(),
    expected: closest.text,
    distance: closest.distance,
    chunks,
    polarityMismatch,
    hasTypo: chunks.some((chunk) => chunk.status === 'typo'),
    diff: verdict === 'correct' ? null : buildDiff(String(answer).trim(), closest.text),
  };
}

/** Une traduction « presque juste » compte comme réussie pour la progression. */
export function isSuccess(verdict) {
  return verdict === 'correct' || verdict === 'almost';
}
