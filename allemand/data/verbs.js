/**
 * Fiches de conjugaison (présent de l'indicatif).
 *
 * - `present` : 6 formes, dans l'ordre de PERSONS
 * - `particle`: particule séparable (aufstehen → « auf » part en fin de phrase)
 * - `kind`    : « régulier » ou « irrégulier » (affiché dans le cours)
 * - `quiz`    : phrase à trous pour le mini-contrôle.
 *               {S} = sujet en début de phrase, {s} = sujet après le verbe.
 *               `persons` liste les personnes pour lesquelles la phrase est naturelle.
 */

export const PERSONS = [
  { id: 'ich', de: 'ich', fr: 'je', subject: 'Ich' },
  { id: 'du', de: 'du', fr: 'tu', subject: 'Du' },
  { id: 'er', de: 'er / sie / es', fr: 'il / elle', subject: 'Er' },
  { id: 'wir', de: 'wir', fr: 'nous', subject: 'Wir' },
  { id: 'ihr', de: 'ihr', fr: 'vous', subject: 'Ihr' },
  { id: 'sie', de: 'sie / Sie', fr: 'ils / elles / vous (politesse)', subject: 'Sie' },
];

export const PERSON_INDEX = Object.fromEntries(PERSONS.map((p, i) => [p.id, i]));

export const VERBS = {
  sein: {
    id: 'sein', infinitive: 'sein', fr: 'être', kind: 'irrégulier',
    present: ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'],
    note: 'sein est le verbe le plus utilisé de la langue : ses formes sont toutes différentes, il faut les apprendre par cœur.',
    examples: [
      { de: 'Ich bin zu Hause.', fr: 'Je suis à la maison.' },
      { de: 'Du bist sehr nett.', fr: 'Tu es très gentil.' },
      { de: 'Wir sind in Berlin.', fr: 'Nous sommes à Berlin.' },
    ],
    quiz: { frame: '{S} ___ heute zu Hause.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  haben: {
    id: 'haben', infinitive: 'haben', fr: 'avoir', kind: 'irrégulier',
    present: ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'],
    note: 'Attention aux formes du et er/sie/es : on perd le « b » (du hast, er hat).',
    examples: [
      { de: 'Ich habe einen Bruder.', fr: 'J’ai un frère.' },
      { de: 'Hast du Zeit?', fr: 'As-tu le temps ?' },
      { de: 'Sie hat ein Buch.', fr: 'Elle a un livre.' },
    ],
    quiz: { frame: '{S} ___ heute keine Zeit.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  gehen: {
    id: 'gehen', infinitive: 'gehen', fr: 'aller', kind: 'régulier',
    present: ['gehe', 'gehst', 'geht', 'gehen', 'geht', 'gehen'],
    note: 'gehen signifie « aller » à pied. Pour un trajet en véhicule (bus, train, voiture), on utilise plutôt fahren.',
    examples: [
      { de: 'Ich gehe zur Arbeit.', fr: 'Je vais au travail.' },
      { de: 'Wir gehen morgen zur Arbeit.', fr: 'Nous allons au travail demain.' },
      { de: 'Gehst du nach Hause?', fr: 'Tu rentres à la maison ?' },
    ],
    quiz: { frame: '{S} ___ morgen zur Arbeit.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  kommen: {
    id: 'kommen', infinitive: 'kommen', fr: 'venir', kind: 'régulier',
    present: ['komme', 'kommst', 'kommt', 'kommen', 'kommt', 'kommen'],
    note: 'Avec « aus », kommen sert à dire d’où l’on vient : Ich komme aus Frankreich.',
    examples: [
      { de: 'Er kommt aus Deutschland.', fr: 'Il vient d’Allemagne.' },
      { de: 'Kommst du morgen?', fr: 'Tu viens demain ?' },
      { de: 'Wir kommen aus Paris.', fr: 'Nous venons de Paris.' },
    ],
    quiz: { frame: '{S} ___ aus Frankreich.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  wohnen: {
    id: 'wohnen', infinitive: 'wohnen', fr: 'habiter', kind: 'régulier',
    present: ['wohne', 'wohnst', 'wohnt', 'wohnen', 'wohnt', 'wohnen'],
    note: 'wohnen est un verbe parfaitement régulier : c’est le modèle idéal pour apprendre les terminaisons.',
    examples: [
      { de: 'Ich wohne in Paris.', fr: 'J’habite à Paris.' },
      { de: 'Wo wohnt ihr?', fr: 'Où habitez-vous ?' },
      { de: 'Sie wohnt in Berlin.', fr: 'Elle habite à Berlin.' },
    ],
    quiz: { frame: '{S} ___ in Berlin.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  heissen: {
    id: 'heissen', infinitive: 'heißen', fr: 's’appeler', kind: 'régulier',
    present: ['heiße', 'heißt', 'heißt', 'heißen', 'heißt', 'heißen'],
    note: 'Le radical se termine par « ß » : avec du, on ajoute seulement -t (du heißt).',
    examples: [
      { de: 'Wie heißt du?', fr: 'Comment t’appelles-tu ?' },
      { de: 'Ich heiße Paul.', fr: 'Je m’appelle Paul.' },
      { de: 'Er heißt Lukas.', fr: 'Il s’appelle Lukas.' },
    ],
    quiz: { frame: 'Wie ___ {s}?', persons: ['du', 'er', 'ihr'] },
  },
  trinken: {
    id: 'trinken', infinitive: 'trinken', fr: 'boire', kind: 'régulier',
    present: ['trinke', 'trinkst', 'trinkt', 'trinken', 'trinkt', 'trinken'],
    note: 'trinken est régulier. Ce qu’on boit est à l’accusatif : einen Kaffee.',
    examples: [
      { de: 'Ich trinke Wasser.', fr: 'Je bois de l’eau.' },
      { de: 'Trinkst du einen Tee?', fr: 'Tu bois un thé ?' },
      { de: 'Wir trinken einen Kaffee.', fr: 'Nous buvons un café.' },
    ],
    quiz: { frame: '{S} ___ einen Kaffee.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  essen: {
    id: 'essen', infinitive: 'essen', fr: 'manger', kind: 'irrégulier',
    present: ['esse', 'isst', 'isst', 'essen', 'esst', 'essen'],
    note: 'Avec du et er/sie/es, le « e » devient « i » : du isst, er isst.',
    examples: [
      { de: 'Ich esse gern Fisch.', fr: 'J’aime le poisson.' },
      { de: 'Er isst einen Apfel.', fr: 'Il mange une pomme.' },
      { de: 'Wir essen zusammen.', fr: 'Nous mangeons ensemble.' },
    ],
    quiz: { frame: '{S} ___ gern Fisch.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  sprechen: {
    id: 'sprechen', infinitive: 'sprechen', fr: 'parler', kind: 'irrégulier',
    present: ['spreche', 'sprichst', 'spricht', 'sprechen', 'sprecht', 'sprechen'],
    note: 'Avec du et er/sie/es, le « e » devient « i » : du sprichst, sie spricht.',
    examples: [
      { de: 'Ich spreche Französisch.', fr: 'Je parle français.' },
      { de: 'Sprichst du Deutsch?', fr: 'Tu parles allemand ?' },
      { de: 'Er spricht ein bisschen Deutsch.', fr: 'Il parle un peu allemand.' },
    ],
    quiz: { frame: '{S} ___ ein bisschen Deutsch.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  fahren: {
    id: 'fahren', infinitive: 'fahren', fr: 'aller (en véhicule)', kind: 'irrégulier',
    present: ['fahre', 'fährst', 'fährt', 'fahren', 'fahrt', 'fahren'],
    note: 'fahren s’utilise pour un trajet en véhicule. Avec du et er/sie/es, le « a » devient « ä » : du fährst.',
    examples: [
      { de: 'Ich fahre nach Berlin.', fr: 'Je vais à Berlin.' },
      { de: 'Er fährt mit dem Zug.', fr: 'Il prend le train.' },
      { de: 'Wir fahren nach Hause.', fr: 'Nous rentrons à la maison.' },
    ],
    quiz: { frame: '{S} ___ mit dem Bus in die Stadt.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  arbeiten: {
    id: 'arbeiten', infinitive: 'arbeiten', fr: 'travailler', kind: 'régulier',
    present: ['arbeite', 'arbeitest', 'arbeitet', 'arbeiten', 'arbeitet', 'arbeiten'],
    note: 'Le radical arbeit- finit par -t : on ajoute un -e- pour pouvoir prononcer (du arbeitest, er arbeitet).',
    examples: [
      { de: 'Ich arbeite heute.', fr: 'Je travaille aujourd’hui.' },
      { de: 'Wo arbeitest du?', fr: 'Où travailles-tu ?' },
      { de: 'Sie arbeitet in Berlin.', fr: 'Elle travaille à Berlin.' },
    ],
    quiz: { frame: '{S} ___ in einem Krankenhaus.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  lernen: {
    id: 'lernen', infinitive: 'lernen', fr: 'apprendre', kind: 'régulier',
    present: ['lerne', 'lernst', 'lernt', 'lernen', 'lernt', 'lernen'],
    note: 'lernen est régulier. Avec une langue, pas d’article : Deutsch lernen = apprendre l’allemand.',
    examples: [
      { de: 'Ich lerne Deutsch.', fr: 'J’apprends l’allemand.' },
      { de: 'Lernst du jeden Tag?', fr: 'Tu apprends tous les jours ?' },
      { de: 'Sie lernt Französisch.', fr: 'Elle apprend le français.' },
    ],
    quiz: { frame: '{S} ___ jeden Tag Deutsch.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  spielen: {
    id: 'spielen', infinitive: 'spielen', fr: 'jouer', kind: 'régulier',
    present: ['spiele', 'spielst', 'spielt', 'spielen', 'spielt', 'spielen'],
    note: 'spielen sert pour les sports et les instruments, sans préposition : Fußball spielen (jouer au foot), Gitarre spielen (jouer de la guitare).',
    examples: [
      { de: 'Ich spiele Fußball.', fr: 'Je joue au foot.' },
      { de: 'Spielst du Gitarre?', fr: 'Tu joues de la guitare ?' },
      { de: 'Die Kinder spielen zusammen.', fr: 'Les enfants jouent ensemble.' },
    ],
    quiz: { frame: '{S} ___ gern Fußball.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  kaufen: {
    id: 'kaufen', infinitive: 'kaufen', fr: 'acheter', kind: 'régulier',
    present: ['kaufe', 'kaufst', 'kauft', 'kaufen', 'kauft', 'kaufen'],
    note: 'kaufen est régulier. Ce qu’on achète est à l’accusatif : Ich kaufe einen Kaffee.',
    examples: [
      { de: 'Ich kaufe Brot.', fr: 'J’achète du pain.' },
      { de: 'Was kaufst du?', fr: 'Qu’est-ce que tu achètes ?' },
      { de: 'Er kauft ein Buch.', fr: 'Il achète un livre.' },
    ],
    quiz: { frame: '{S} ___ Brot im Supermarkt.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  moechten: {
    id: 'moechten', infinitive: 'möchten', fr: 'vouloir (poliment)', kind: 'irrégulier',
    present: ['möchte', 'möchtest', 'möchte', 'möchten', 'möchtet', 'möchten'],
    note: '« Ich möchte » = « je voudrais ». Attention : ich et er/sie/es ont la même forme (möchte), sans -t.',
    examples: [
      { de: 'Ich möchte einen Tee, bitte.', fr: 'Je voudrais un thé, s’il vous plaît.' },
      { de: 'Möchtest du ein Wasser?', fr: 'Tu veux de l’eau ?' },
      { de: 'Wir möchten Deutsch lernen.', fr: 'Nous voudrions apprendre l’allemand.' },
    ],
    quiz: { frame: '{S} ___ einen Kaffee.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  aufstehen: {
    id: 'aufstehen', infinitive: 'aufstehen', fr: 'se lever', kind: 'séparable',
    present: ['stehe', 'stehst', 'steht', 'stehen', 'steht', 'stehen'],
    particle: 'auf',
    note: 'aufstehen est un verbe séparable : la particule « auf » part à la fin de la phrase (Ich stehe um sieben Uhr auf).',
    examples: [
      { de: 'Er steht früh auf.', fr: 'Il se lève tôt.' },
      { de: 'Wann stehst du auf?', fr: 'À quelle heure te lèves-tu ?' },
      { de: 'Wir stehen um acht Uhr auf.', fr: 'Nous nous levons à huit heures.' },
    ],
    quiz: { frame: '{S} ___ um sieben Uhr auf.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  lesen: {
    id: 'lesen', infinitive: 'lesen', fr: 'lire', kind: 'irrégulier',
    present: ['lese', 'liest', 'liest', 'lesen', 'lest', 'lesen'],
    note: 'Avec du et er/sie/es, le « e » devient « ie » : du liest, er liest.',
    examples: [
      { de: 'Ich lese ein Buch.', fr: 'Je lis un livre.' },
      { de: 'Liest du gern?', fr: 'Tu aimes lire ?' },
      { de: 'Sie liest am Abend.', fr: 'Elle lit le soir.' },
    ],
    quiz: { frame: '{S} ___ am Abend ein Buch.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  machen: {
    id: 'machen', infinitive: 'machen', fr: 'faire', kind: 'régulier',
    present: ['mache', 'machst', 'macht', 'machen', 'macht', 'machen'],
    note: 'machen est régulier et très fréquent : Was machst du? = Que fais-tu ?',
    examples: [
      { de: 'Was machst du?', fr: 'Que fais-tu ?' },
      { de: 'Ich mache Sport.', fr: 'Je fais du sport.' },
      { de: 'Was macht ihr heute?', fr: 'Que faites-vous aujourd’hui ?' },
    ],
    quiz: { frame: 'Was ___ {s} am Wochenende?', persons: ['du', 'er', 'wir', 'ihr'] },
  },
  schlafen: {
    id: 'schlafen', infinitive: 'schlafen', fr: 'dormir', kind: 'irrégulier',
    present: ['schlafe', 'schläfst', 'schläft', 'schlafen', 'schlaft', 'schlafen'],
    note: 'Avec du et er/sie/es, le « a » devient « ä » : du schläfst, er schläft.',
    examples: [
      { de: 'Ich schlafe gut.', fr: 'Je dors bien.' },
      { de: 'Schläfst du?', fr: 'Tu dors ?' },
      { de: 'Das Baby schläft.', fr: 'Le bébé dort.' },
    ],
    quiz: { frame: '{S} ___ heute nicht gut.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
  nehmen: {
    id: 'nehmen', infinitive: 'nehmen', fr: 'prendre', kind: 'irrégulier',
    present: ['nehme', 'nimmst', 'nimmt', 'nehmen', 'nehmt', 'nehmen'],
    note: 'Avec du et er/sie/es, nehmen change beaucoup : du nimmst, er nimmt (le « h » disparaît et le « m » double).',
    examples: [
      { de: 'Ich nehme den Bus.', fr: 'Je prends le bus.' },
      { de: 'Nimmst du einen Kaffee?', fr: 'Tu prends un café ?' },
      { de: 'Er nimmt den Zug.', fr: 'Il prend le train.' },
    ],
    quiz: { frame: '{S} ___ den Zug um acht Uhr.', persons: ['ich', 'du', 'er', 'wir', 'ihr'] },
  },
};

export function getVerb(id) {
  return VERBS[id];
}

/** Forme complète affichée dans un tableau : « stehe … auf » pour un verbe séparable. */
export function displayForm(verb, personIndex) {
  const form = verb.present[personIndex];
  return verb.particle ? `${form} … ${verb.particle}` : form;
}
