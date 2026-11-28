/**
 * Outils de texte : normalisation des réponses et distances d'édition.
 * Aucun accès au DOM : ces fonctions sont testées unitairement.
 */

const COMBINING_MARKS = /[̀-ͯ]/g;
const APOSTROPHES = /[’‘`´ʼ′]/g;

const UNITS = ['zero', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix',
  'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix sept', 'dix huit', 'dix neuf'];
const TENS = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante' };

/** Écrit un nombre de 0 à 69 en toutes lettres (sans tirets, comme après normalisation). */
export function numberToFrenchWords(n) {
  if (!Number.isInteger(n) || n < 0 || n > 69) return String(n);
  if (n < 20) return UNITS[n];
  const tens = Math.floor(n / 10);
  const unit = n % 10;
  if (unit === 0) return TENS[tens];
  if (unit === 1) return `${TENS[tens]} et un`;
  return `${TENS[tens]} ${UNITS[unit]}`;
}

/** Abréviations courantes remplacées par leur forme complète (après normalisation). */
const FRENCH_ALIASES = [
  [/\bsvp\b/g, 's il vous plait'],
  [/\bstp\b/g, 's il te plait'],
  [/\bweekend\b/g, 'week end'],
];

export function stripDiacritics(text) {
  return text.normalize('NFD').replace(COMBINING_MARKS, '');
}

/**
 * Normalise une phrase française pour la comparer :
 * minuscules, sans accents, sans ponctuation, apostrophes et tirets → espaces,
 * nombres écrits en lettres (« 7 h » = « sept heures »), espaces uniques.
 */
export function normalizeFrench(input) {
  let text = String(input ?? '').toLowerCase();
  text = text.replace(/œ/g, 'oe').replace(/æ/g, 'ae');
  text = stripDiacritics(text).replace(APOSTROPHES, "'");
  // « 7h », « 7 h », « 7h00 » → « 7 heures »
  text = text.replace(/(\d+)\s*h(?:\s*00)?(?![a-z0-9])/g, '$1 heures');
  text = text.replace(/[^a-z0-9]+/g, ' ');
  text = text.replace(/\d+/g, (digits) => numberToFrenchWords(Number(digits)));
  for (const [pattern, replacement] of FRENCH_ALIASES) text = text.replace(pattern, replacement);
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Normalise une réponse allemande : minuscules, ä → ae, ö → oe, ü → ue, ß → ss.
 * Permet d'accepter « faehrst » quand le clavier n'a pas de tréma.
 */
export function normalizeGerman(input) {
  let text = String(input ?? '').toLowerCase();
  text = text.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  text = stripDiacritics(text).replace(APOSTROPHES, "'");
  text = text.replace(/[^a-z0-9']+/g, ' ');
  return text.replace(/\s+/g, ' ').trim();
}

/** Distance de Levenshtein (insertion, suppression, substitution). */
export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[b.length];
}

/**
 * Distance de Damerau-Levenshtein restreinte : une inversion de deux lettres
 * voisines (« travial » / « travail ») compte comme une seule faute de frappe.
 */
export function typoDistance(a, b) {
  if (a === b) return 0;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d = Array.from({ length: rows }, () => new Array(cols).fill(0));
  for (let i = 0; i < rows; i += 1) d[i][0] = i;
  for (let j = 0; j < cols; j += 1) d[0][j] = j;
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/**
 * Nombre de fautes de frappe tolérées pour un mot.
 * Les mots courts (« au », « à », « le ») doivent être exacts :
 * une erreur sur eux change souvent le sens ou la grammaire.
 */
export function typoTolerance(word) {
  if (word.length >= 8) return 2;
  if (word.length >= 4) return 1;
  return 0;
}

/**
 * Comparaison mot à mot (plus longue sous-séquence commune).
 * Renvoie, pour chaque mot de `a` et de `b`, s'il est commun aux deux.
 */
export function diffTokens(aKeys, bKeys) {
  const n = aKeys.length;
  const m = bKeys.length;
  const lcs = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      lcs[i][j] = aKeys[i] === bKeys[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const aCommon = new Array(n).fill(false);
  const bCommon = new Array(m).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (aKeys[i] === bKeys[j]) {
      aCommon[i] = true;
      bCommon[j] = true;
      i += 1;
      j += 1;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return { aCommon, bCommon };
}
