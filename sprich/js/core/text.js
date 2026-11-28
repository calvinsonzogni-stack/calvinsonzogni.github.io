/**
 * Outils de texte (allemand), sans DOM.
 */

const WORD = /[\p{L}]+(?:[-'’][\p{L}]+)*/gu;
const ARTICLES = /^(der|die|das|sich)\s+/i;

/** Mots d'un texte, en minuscules (sans chiffres, ponctuation ni emojis). */
export function tokenize(text) {
  return (String(text ?? '').match(WORD) ?? []).map((word) => word.toLowerCase());
}

/** Clé de regroupement d'un mot ou d'une expression du vocabulaire. */
export function vocabularyKey(de) {
  return String(de ?? '')
    .toLowerCase()
    .replace(/[.!?…,;:"«»„“”]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Forme « nue » d'une entrée : sans article (das Brötchen → Brötchen). */
export function withoutArticle(de) {
  return String(de ?? '').replace(ARTICLES, '').trim();
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Vrai si `form` apparaît comme mot (ou suite de mots) dans `text`, sans tenir
 * compte de la casse. Une forme coupée « gehst … aus » (verbe à particule)
 * est reconnue si ses parties apparaissent dans l'ordre, proches l'une de l'autre.
 */
export function containsForm(text, form) {
  const parts = String(form ?? '')
    .split(/\s*(?:…|\.\.\.)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (!parts.length) return false;
  const pattern = parts.map((part) => escapeRegExp(part).replace(/\s+/g, '\\s+')).join('[^.!?\\n]{1,60}?');
  return new RegExp(`(?<![\\p{L}])${pattern}(?![\\p{L}])`, 'iu').test(String(text ?? ''));
}

export function countWords(text) {
  return tokenize(text).length;
}

/** Première lettre de chaque mot (avatars). */
export function initials(name) {
  return String(name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
}

export function truncate(text, max) {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}
