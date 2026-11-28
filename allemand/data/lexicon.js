/**
 * Lexique : chaque mot utilisé dans les phrases.
 *
 * - `de`     : forme allemande (sans article pour les noms)
 * - `gender` : m / f / n pour les noms (l'article est déduit)
 * - `plural` : pluriel, quand il est utile
 * - `fr`     : traduction affichée
 * - `type`   : nature du mot (sert à choisir des distracteurs cohérents)
 * - `theme`  : rubrique de la bibliothèque de vocabulaire
 * - `verb`   : identifiant de la fiche de conjugaison (data/verbs.js)
 */

export const THEMES = [
  { id: 'personnes', label: 'Personnes & famille' },
  { id: 'quotidien', label: 'Vie quotidienne' },
  { id: 'nourriture', label: 'Nourriture & boissons' },
  { id: 'lieux', label: 'Lieux & transports' },
  { id: 'temps', label: 'Temps & moments' },
  { id: 'loisirs', label: 'Loisirs' },
  { id: 'langues', label: 'Pays & langues' },
  { id: 'verbes', label: 'Verbes essentiels' },
  { id: 'expressions', label: 'Expressions utiles' },
  { id: 'mots-outils', label: 'Petits mots essentiels' },
];

export const ARTICLES = { m: 'der', f: 'die', n: 'das' };

export const LEXICON = [
  // — Pronoms
  { id: 'ich', de: 'ich', fr: 'je', type: 'pronom', theme: 'mots-outils' },
  { id: 'du', de: 'du', fr: 'tu', type: 'pronom', theme: 'mots-outils' },
  { id: 'er', de: 'er', fr: 'il', type: 'pronom', theme: 'mots-outils' },
  { id: 'sie-elle', de: 'sie', fr: 'elle', type: 'pronom', theme: 'mots-outils' },
  { id: 'wir', de: 'wir', fr: 'nous', type: 'pronom', theme: 'mots-outils' },
  { id: 'sie-politesse', de: 'Sie', fr: 'vous (politesse)', type: 'pronom', theme: 'mots-outils' },

  // — Déterminants
  { id: 'ein', de: 'ein / eine', fr: 'un / une', type: 'déterminant', theme: 'mots-outils' },
  { id: 'kein', de: 'kein / keine', fr: 'pas de / aucun', type: 'déterminant', theme: 'mots-outils' },
  { id: 'mein', de: 'mein / meine', fr: 'mon / ma / mes', type: 'déterminant', theme: 'mots-outils' },

  // — Petits mots
  { id: 'und', de: 'und', fr: 'et', type: 'conjonction', theme: 'mots-outils' },
  { id: 'nicht', de: 'nicht', fr: 'ne… pas', type: 'adverbe', theme: 'mots-outils' },
  { id: 'aus', de: 'aus', fr: 'de (origine)', type: 'préposition', theme: 'mots-outils' },
  { id: 'in', de: 'in', fr: 'dans / à / en', type: 'préposition', theme: 'mots-outils' },
  { id: 'im', de: 'im', fr: 'dans le / au (= in dem)', type: 'préposition', theme: 'mots-outils' },
  { id: 'mit', de: 'mit', fr: 'avec', type: 'préposition', theme: 'mots-outils' },
  { id: 'zu', de: 'zu', fr: 'à / vers / chez', type: 'préposition', theme: 'mots-outils' },
  { id: 'um', de: 'um', fr: 'à (pour l’heure)', type: 'préposition', theme: 'mots-outils' },

  // — Mots interrogatifs
  { id: 'wo', de: 'wo', fr: 'où', type: 'interrogatif', theme: 'mots-outils' },
  { id: 'was', de: 'was', fr: 'que / quoi', type: 'interrogatif', theme: 'mots-outils' },
  { id: 'wie', de: 'wie', fr: 'comment', type: 'interrogatif', theme: 'mots-outils' },

  // — Personnes & famille
  { id: 'bruder', de: 'Bruder', gender: 'm', fr: 'le frère', type: 'nom', theme: 'personnes' },
  { id: 'schwester', de: 'Schwester', gender: 'f', fr: 'la sœur', type: 'nom', theme: 'personnes' },
  { id: 'vater', de: 'Vater', gender: 'm', fr: 'le père', type: 'nom', theme: 'personnes' },
  { id: 'kind', de: 'Kind', gender: 'n', plural: 'Kinder', fr: 'l’enfant', type: 'nom', theme: 'personnes' },
  { id: 'lehrerin', de: 'Lehrerin', gender: 'f', fr: 'la professeure', type: 'nom', theme: 'personnes' },

  // — Vie quotidienne
  { id: 'arbeit', de: 'Arbeit', gender: 'f', fr: 'le travail', type: 'nom', theme: 'quotidien' },
  { id: 'zeit', de: 'Zeit', gender: 'f', fr: 'le temps (durée)', type: 'nom', theme: 'quotidien' },
  { id: 'buch', de: 'Buch', gender: 'n', fr: 'le livre', type: 'nom', theme: 'loisirs' },

  // — Nourriture & boissons
  { id: 'kaffee', de: 'Kaffee', gender: 'm', fr: 'le café', type: 'nom', theme: 'nourriture' },
  { id: 'wasser', de: 'Wasser', gender: 'n', fr: 'l’eau', type: 'nom', theme: 'nourriture' },
  { id: 'alkohol', de: 'Alkohol', gender: 'm', fr: 'l’alcool', type: 'nom', theme: 'nourriture' },
  { id: 'brot', de: 'Brot', gender: 'n', fr: 'le pain', type: 'nom', theme: 'nourriture' },
  { id: 'fisch', de: 'Fisch', gender: 'm', fr: 'le poisson', type: 'nom', theme: 'nourriture' },

  // — Lieux & transports
  { id: 'stadt', de: 'Stadt', gender: 'f', fr: 'la ville', type: 'nom', theme: 'lieux' },
  { id: 'bahnhof', de: 'Bahnhof', gender: 'm', fr: 'la gare', type: 'nom', theme: 'lieux' },
  { id: 'garten', de: 'Garten', gender: 'm', fr: 'le jardin', type: 'nom', theme: 'lieux' },
  { id: 'supermarkt', de: 'Supermarkt', gender: 'm', fr: 'le supermarché', type: 'nom', theme: 'lieux' },
  { id: 'krankenhaus', de: 'Krankenhaus', gender: 'n', fr: 'l’hôpital', type: 'nom', theme: 'lieux' },
  { id: 'bus', de: 'Bus', gender: 'm', fr: 'le bus', type: 'nom', theme: 'lieux' },
  { id: 'zug', de: 'Zug', gender: 'm', fr: 'le train', type: 'nom', theme: 'lieux' },
  { id: 'zu-hause', de: 'zu Hause', fr: 'à la maison (on y est)', type: 'expression', theme: 'lieux' },
  { id: 'nach-hause', de: 'nach Hause', fr: 'à la maison (on y va)', type: 'expression', theme: 'lieux' },

  // — Temps & moments
  { id: 'morgen', de: 'morgen', fr: 'demain', type: 'adverbe', theme: 'temps' },
  { id: 'heute', de: 'heute', fr: 'aujourd’hui', type: 'adverbe', theme: 'temps' },
  { id: 'abend', de: 'Abend', gender: 'm', fr: 'le soir', type: 'nom', theme: 'temps' },
  { id: 'wochenende', de: 'Wochenende', gender: 'n', fr: 'le week-end', type: 'nom', theme: 'temps' },
  { id: 'uhr', de: 'Uhr', gender: 'f', fr: 'l’heure (pour dire l’heure)', type: 'nom', theme: 'temps' },
  { id: 'jahr', de: 'Jahr', gender: 'n', plural: 'Jahre', fr: 'l’an, l’année', type: 'nom', theme: 'temps' },
  { id: 'wetter', de: 'Wetter', gender: 'n', fr: 'le temps (météo)', type: 'nom', theme: 'temps' },
  { id: 'sieben', de: 'sieben', fr: 'sept', type: 'nombre', theme: 'temps' },
  { id: 'acht', de: 'acht', fr: 'huit', type: 'nombre', theme: 'temps' },
  { id: 'zwoelf', de: 'zwölf', fr: 'douze', type: 'nombre', theme: 'temps' },
  { id: 'zwanzig', de: 'zwanzig', fr: 'vingt', type: 'nombre', theme: 'temps' },

  // — Loisirs
  { id: 'fussball', de: 'Fußball', gender: 'm', fr: 'le football', type: 'nom', theme: 'loisirs' },
  { id: 'gitarre', de: 'Gitarre', gender: 'f', fr: 'la guitare', type: 'nom', theme: 'loisirs' },
  { id: 'gern', de: 'gern', fr: 'volontiers (aimer faire)', type: 'adverbe', theme: 'loisirs' },
  { id: 'zusammen', de: 'zusammen', fr: 'ensemble', type: 'adverbe', theme: 'loisirs' },

  // — Pays & langues
  { id: 'frankreich', de: 'Frankreich', fr: 'la France', type: 'nom propre', theme: 'langues' },
  { id: 'deutsch', de: 'Deutsch', fr: 'l’allemand (la langue)', type: 'langue', theme: 'langues' },
  { id: 'franzoesisch', de: 'Französisch', fr: 'le français (la langue)', type: 'langue', theme: 'langues' },
  { id: 'bisschen', de: 'ein bisschen', fr: 'un peu', type: 'adverbe', theme: 'langues' },

  // — Adjectifs
  { id: 'schoen', de: 'schön', fr: 'beau / belle', type: 'adjectif', theme: 'quotidien' },
  { id: 'alt', de: 'alt', fr: 'âgé / vieux', type: 'adjectif', theme: 'personnes' },

  // — Expressions
  { id: 'das-ist', de: 'das ist', fr: 'c’est / voici', type: 'expression', theme: 'expressions' },
  { id: 'guten-morgen', de: 'Guten Morgen', fr: 'bonjour (le matin)', type: 'expression', theme: 'expressions' },
  { id: 'wie-geht-es', de: 'Wie geht es dir?', fr: 'Comment vas-tu ?', type: 'expression', theme: 'expressions' },
  { id: 'bitte', de: 'bitte', fr: 's’il te plaît / s’il vous plaît', type: 'expression', theme: 'expressions' },

  // — Verbes (la conjugaison complète est dans data/verbs.js)
  { id: 'sein', de: 'sein', fr: 'être', type: 'verbe', theme: 'verbes', verb: 'sein' },
  { id: 'haben', de: 'haben', fr: 'avoir', type: 'verbe', theme: 'verbes', verb: 'haben' },
  { id: 'gehen', de: 'gehen', fr: 'aller (à pied)', type: 'verbe', theme: 'verbes', verb: 'gehen' },
  { id: 'kommen', de: 'kommen', fr: 'venir', type: 'verbe', theme: 'verbes', verb: 'kommen' },
  { id: 'wohnen', de: 'wohnen', fr: 'habiter', type: 'verbe', theme: 'verbes', verb: 'wohnen' },
  { id: 'heissen', de: 'heißen', fr: 's’appeler', type: 'verbe', theme: 'verbes', verb: 'heissen' },
  { id: 'trinken', de: 'trinken', fr: 'boire', type: 'verbe', theme: 'verbes', verb: 'trinken' },
  { id: 'essen', de: 'essen', fr: 'manger', type: 'verbe', theme: 'verbes', verb: 'essen' },
  { id: 'sprechen', de: 'sprechen', fr: 'parler', type: 'verbe', theme: 'verbes', verb: 'sprechen' },
  { id: 'fahren', de: 'fahren', fr: 'aller (en véhicule)', type: 'verbe', theme: 'verbes', verb: 'fahren' },
  { id: 'arbeiten', de: 'arbeiten', fr: 'travailler', type: 'verbe', theme: 'verbes', verb: 'arbeiten' },
  { id: 'lernen', de: 'lernen', fr: 'apprendre', type: 'verbe', theme: 'verbes', verb: 'lernen' },
  { id: 'spielen', de: 'spielen', fr: 'jouer', type: 'verbe', theme: 'verbes', verb: 'spielen' },
  { id: 'kaufen', de: 'kaufen', fr: 'acheter', type: 'verbe', theme: 'verbes', verb: 'kaufen' },
  { id: 'moechten', de: 'möchten', fr: 'vouloir (poliment)', type: 'verbe', theme: 'verbes', verb: 'moechten' },
  { id: 'aufstehen', de: 'aufstehen', fr: 'se lever', type: 'verbe', theme: 'verbes', verb: 'aufstehen' },
  { id: 'lesen', de: 'lesen', fr: 'lire', type: 'verbe', theme: 'verbes', verb: 'lesen' },
  { id: 'machen', de: 'machen', fr: 'faire', type: 'verbe', theme: 'verbes', verb: 'machen' },
  { id: 'schlafen', de: 'schlafen', fr: 'dormir', type: 'verbe', theme: 'verbes', verb: 'schlafen' },
  { id: 'nehmen', de: 'nehmen', fr: 'prendre', type: 'verbe', theme: 'verbes', verb: 'nehmen' },
];

const BY_ID = new Map(LEXICON.map((word) => [word.id, word]));

export function getWord(id) {
  return BY_ID.get(id);
}

/** Forme d'affichage : « der Bahnhof », « das Kind, die Kinder », « gehen ». */
export function displayGerman(word, { withPlural = false } = {}) {
  if (!word) return '';
  if (word.type !== 'nom' || !word.gender) return word.de;
  const base = `${ARTICLES[word.gender]} ${word.de}`;
  return withPlural && word.plural ? `${base}, die ${word.plural}` : base;
}
