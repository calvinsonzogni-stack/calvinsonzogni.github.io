/**
 * Phrases du niveau A1, dans l'ordre du parcours (5 phrases = 1 session).
 *
 * Structure d'une phrase :
 * - `de`       : phrase allemande
 * - `fr`       : traduction de référence
 * - `accepted` : autres traductions correctes (la normalisation gère déjà
 *                majuscules, accents, ponctuation, apostrophes et espaces)
 * - `title` / `subtitle` : titre du cours contextuel
 * - `words`    : identifiants du lexique (tableau « Vocabulaire »)
 * - `verbs`    : verbes conjugués { id, person } (person = index dans PERSONS, null = infinitif)
 * - `grammar`  : points de grammaire nécessaires à la phrase
 * - `note`     : remarque propre à la phrase (facultatif)
 * - `chunks`   : segments clés. Chaque segment liste les formulations françaises
 *                acceptées (`match`) et les notions qu'il valide (`concepts`).
 *                Un segment absent de la réponse = notion à retravailler.
 */

/** Toutes les combinaisons de plusieurs listes : combine(['a','b'], ['c']) → ['a c','b c']. */
function combine(...parts) {
  return parts.reduce(
    (acc, options) => acc.flatMap((prefix) => options.map((option) => `${prefix} ${option}`.trim())),
    [''],
  );
}

export const SENTENCES_A1 = [
  // ——— Session 1 : se présenter
  {
    id: 'a1-01',
    de: 'Ich gehe morgen zur Arbeit.',
    fr: 'Je vais au travail demain.',
    accepted: ['Je vais demain au travail.', 'Demain, je vais au travail.'],
    title: 'Le verbe gehen', subtitle: 'aller',
    words: ['ich', 'gehen', 'morgen', 'zu', 'arbeit'],
    verbs: [{ id: 'gehen', person: 0 }],
    grammar: ['zu-contraction', 'present-reguliers'],
    chunks: [
      { de: 'Ich gehe', fr: 'je vais', match: ['je vais', 'j y vais'], concepts: ['verb:gehen', 'word:gehen'] },
      { de: 'morgen', fr: 'demain', match: ['demain'], concepts: ['word:morgen'] },
      { de: 'zur Arbeit', fr: 'au travail', match: ['au travail'], concepts: ['grammar:zu-contraction', 'word:arbeit'] },
    ],
  },
  {
    id: 'a1-02',
    de: 'Ich heiße Anna und ich komme aus Frankreich.',
    fr: 'Je m’appelle Anna et je viens de France.',
    accepted: ['Je m’appelle Anna, je viens de France.', 'Je m’appelle Anna et je suis originaire de France.'],
    title: 'Se présenter', subtitle: 'heißen et kommen aus',
    words: ['ich', 'heissen', 'und', 'kommen', 'aus', 'frankreich'],
    verbs: [{ id: 'heissen', person: 0 }, { id: 'kommen', person: 0 }],
    grammar: ['aus-origine', 'present-reguliers'],
    chunks: [
      { de: 'Ich heiße', fr: 'je m’appelle', match: ['je m appelle'], concepts: ['verb:heissen', 'word:heissen'] },
      { de: 'ich komme aus', fr: 'je viens de', match: ['je viens de', 'je suis originaire de'], concepts: ['verb:kommen', 'word:kommen', 'grammar:aus-origine'] },
      { de: 'Frankreich', fr: 'la France', match: ['france'], concepts: ['word:frankreich'] },
    ],
  },
  {
    id: 'a1-03',
    de: 'Wo wohnst du?',
    fr: 'Où habites-tu ?',
    accepted: ['Tu habites où ?', 'Où est-ce que tu habites ?', 'Où tu habites ?', 'Où vis-tu ?', 'Tu vis où ?', 'Où est-ce que tu vis ?'],
    title: 'Poser une question', subtitle: 'wo + verbe + sujet',
    words: ['wo', 'wohnen', 'du'],
    verbs: [{ id: 'wohnen', person: 1 }],
    grammar: ['questions', 'present-reguliers'],
    chunks: [
      { de: 'Wo', fr: 'où', match: ['ou'], concepts: ['word:wo'] },
      { de: 'wohnst du', fr: 'habites-tu', match: ['habites tu', 'tu habites', 'vis tu', 'tu vis'], concepts: ['verb:wohnen', 'word:wohnen', 'grammar:questions'] },
    ],
  },
  {
    id: 'a1-04',
    de: 'Wir wohnen in Berlin.',
    fr: 'Nous habitons à Berlin.',
    accepted: ['On habite à Berlin.', 'Nous vivons à Berlin.', 'On vit à Berlin.'],
    title: 'Le verbe wohnen', subtitle: 'habiter',
    words: ['wir', 'wohnen', 'in'],
    verbs: [{ id: 'wohnen', person: 3 }],
    grammar: ['in-lieu', 'present-reguliers'],
    chunks: [
      { de: 'Wir wohnen', fr: 'nous habitons', match: ['nous habitons', 'on habite', 'nous vivons', 'on vit'], concepts: ['verb:wohnen', 'word:wir'] },
      { de: 'in Berlin', fr: 'à Berlin', match: ['a berlin'], concepts: ['grammar:in-lieu'] },
    ],
  },
  {
    id: 'a1-05',
    de: 'Das ist mein Bruder.',
    fr: 'C’est mon frère.',
    accepted: ['Voici mon frère.', 'Voilà mon frère.', 'Ceci est mon frère.'],
    title: 'Présenter quelqu’un', subtitle: 'das ist + mein',
    words: ['das-ist', 'mein', 'bruder'],
    verbs: [{ id: 'sein', person: 2 }],
    grammar: ['possessifs', 'verbes-irreguliers'],
    chunks: [
      { de: 'Das ist', fr: 'c’est', match: ['c est', 'voici', 'voila', 'ceci est'], concepts: ['word:das-ist', 'verb:sein'] },
      { de: 'mein Bruder', fr: 'mon frère', match: ['mon frere'], concepts: ['grammar:possessifs', 'word:bruder'] },
    ],
  },

  // ——— Session 2 : la famille et le quotidien
  {
    id: 'a1-06',
    de: 'Guten Morgen, wie geht es dir?',
    fr: 'Bonjour, comment vas-tu ?',
    accepted: ['Bonjour, comment ça va ?', 'Bonjour, ça va ?', 'Bonjour, comment tu vas ?', 'Bonjour, tu vas bien ?', 'Bonjour, comment est-ce que tu vas ?'],
    title: 'Saluer quelqu’un', subtitle: 'Guten Morgen · Wie geht es dir?',
    words: ['guten-morgen', 'wie', 'wie-geht-es'],
    verbs: [],
    grammar: ['wie-geht-es', 'questions'],
    note: '« Wie geht es dir? » est une expression toute faite : on ne la traduit pas mot à mot (« comment va-t-il à toi ? »).',
    chunks: [
      { de: 'Guten Morgen', fr: 'bonjour', match: ['bonjour', 'bon matin'], concepts: ['word:guten-morgen'] },
      { de: 'wie geht es dir', fr: 'comment vas-tu', match: ['comment vas tu', 'comment ca va', 'ca va', 'comment tu vas', 'comment est ce que tu vas', 'tu vas bien'], concepts: ['grammar:wie-geht-es', 'word:wie-geht-es'] },
    ],
  },
  {
    id: 'a1-07',
    de: 'Meine Schwester ist Lehrerin.',
    fr: 'Ma sœur est professeure.',
    accepted: ['Ma sœur est professeur.', 'Ma sœur est prof.', 'Ma sœur est enseignante.', 'Ma sœur est institutrice.'],
    title: 'Parler de sa famille', subtitle: 'mein / meine',
    words: ['mein', 'schwester', 'sein', 'lehrerin'],
    verbs: [{ id: 'sein', person: 2 }],
    grammar: ['possessifs', 'verbes-irreguliers'],
    note: 'Pour un métier, l’allemand ne met pas d’article, comme le français : Sie ist Lehrerin = elle est professeure.',
    chunks: [
      { de: 'Meine Schwester', fr: 'ma sœur', match: ['ma soeur'], concepts: ['grammar:possessifs', 'word:schwester'] },
      { de: 'ist', fr: 'est', match: ['est'], concepts: ['verb:sein'] },
      { de: 'Lehrerin', fr: 'professeure', match: ['professeure', 'professeur', 'prof', 'enseignante', 'institutrice'], concepts: ['word:lehrerin'] },
    ],
  },
  {
    id: 'a1-08',
    de: 'Ich habe einen Bruder und eine Schwester.',
    fr: 'J’ai un frère et une sœur.',
    accepted: [],
    title: 'Le verbe haben', subtitle: 'avoir',
    words: ['ich', 'haben', 'ein', 'bruder', 'und', 'schwester'],
    verbs: [{ id: 'haben', person: 0 }],
    grammar: ['accusatif', 'article-indefini'],
    chunks: [
      { de: 'Ich habe', fr: 'j’ai', match: ['j ai'], concepts: ['verb:haben', 'word:haben'] },
      { de: 'einen Bruder', fr: 'un frère', match: ['un frere'], concepts: ['grammar:accusatif', 'word:bruder'] },
      { de: 'eine Schwester', fr: 'une sœur', match: ['une soeur'], concepts: ['grammar:article-indefini', 'word:schwester'] },
    ],
  },
  {
    id: 'a1-09',
    de: 'Ich trinke einen Kaffee.',
    fr: 'Je bois un café.',
    accepted: ['Je prends un café.'],
    title: 'Le verbe trinken', subtitle: 'boire',
    words: ['ich', 'trinken', 'ein', 'kaffee'],
    verbs: [{ id: 'trinken', person: 0 }],
    grammar: ['accusatif', 'present-reguliers'],
    chunks: [
      { de: 'Ich trinke', fr: 'je bois', match: ['je bois', 'je prends'], concepts: ['verb:trinken', 'word:trinken'] },
      { de: 'einen Kaffee', fr: 'un café', match: ['un cafe'], concepts: ['grammar:accusatif', 'word:kaffee'] },
    ],
  },
  {
    id: 'a1-10',
    de: 'Ich bin zu Hause.',
    fr: 'Je suis à la maison.',
    accepted: ['Je suis chez moi.'],
    title: 'Le verbe sein', subtitle: 'être',
    words: ['ich', 'sein', 'zu-hause'],
    verbs: [{ id: 'sein', person: 0 }],
    grammar: ['maison', 'verbes-irreguliers'],
    chunks: [
      { de: 'Ich bin', fr: 'je suis', match: ['je suis'], concepts: ['verb:sein', 'word:sein'] },
      { de: 'zu Hause', fr: 'à la maison', match: ['a la maison', 'chez moi'], concepts: ['grammar:maison', 'word:zu-hause'] },
    ],
  },

  // ——— Session 3 : âge et loisirs
  {
    id: 'a1-11',
    de: 'Wie alt bist du?',
    fr: 'Quel âge as-tu ?',
    accepted: ['Tu as quel âge ?', 'Quel âge est-ce que tu as ?', 'Quel âge tu as ?'],
    title: 'Demander l’âge', subtitle: 'Wie alt…?',
    words: ['wie', 'alt', 'sein', 'du'],
    verbs: [{ id: 'sein', person: 1 }],
    grammar: ['age', 'questions'],
    chunks: [
      { de: 'Wie alt', fr: 'quel âge', match: ['quel age'], concepts: ['grammar:age', 'word:alt', 'word:wie'] },
      { de: 'bist du', fr: 'as-tu', match: ['as tu', 'tu as'], concepts: ['verb:sein', 'grammar:questions'] },
    ],
  },
  {
    id: 'a1-12',
    de: 'Ich bin zwanzig Jahre alt.',
    fr: 'J’ai vingt ans.',
    accepted: [],
    title: 'Dire son âge', subtitle: 'sein + Jahre alt',
    words: ['ich', 'sein', 'zwanzig', 'jahr', 'alt'],
    verbs: [{ id: 'sein', person: 0 }],
    grammar: ['age', 'verbes-irreguliers'],
    chunks: [
      { de: 'Ich bin … alt', fr: 'j’ai … ans', match: ['j ai'], concepts: ['grammar:age', 'verb:sein'] },
      { de: 'zwanzig Jahre', fr: 'vingt ans', match: ['vingt ans'], concepts: ['word:zwanzig', 'word:jahr'] },
    ],
  },
  {
    id: 'a1-13',
    de: 'Heute spiele ich Fußball.',
    fr: 'Aujourd’hui, je joue au foot.',
    accepted: ['Aujourd’hui, je joue au football.', 'Je joue au foot aujourd’hui.', 'Je joue au football aujourd’hui.'],
    title: 'Le verbe en 2e position', subtitle: 'Heute spiele ich…',
    words: ['heute', 'spielen', 'ich', 'fussball'],
    verbs: [{ id: 'spielen', person: 0 }],
    grammar: ['verbe-position-2', 'present-reguliers'],
    chunks: [
      { de: 'Heute', fr: 'aujourd’hui', match: ['aujourd hui'], concepts: ['word:heute'] },
      { de: 'spiele ich', fr: 'je joue', match: ['je joue'], concepts: ['verb:spielen', 'word:spielen', 'grammar:verbe-position-2'] },
      { de: 'Fußball', fr: 'au foot', match: ['foot', 'football'], concepts: ['word:fussball'] },
    ],
  },
  {
    id: 'a1-14',
    de: 'Ich spiele gern Gitarre.',
    fr: 'J’aime jouer de la guitare.',
    accepted: ['J’aime bien jouer de la guitare.', 'J’adore jouer de la guitare.'],
    title: 'Aimer faire quelque chose', subtitle: 'verbe + gern',
    words: ['ich', 'spielen', 'gern', 'gitarre'],
    verbs: [{ id: 'spielen', person: 0 }],
    grammar: ['gern', 'present-reguliers'],
    note: 'Pour un instrument, l’allemand n’utilise ni préposition ni article : Gitarre spielen = jouer de la guitare.',
    chunks: [
      { de: 'spiele gern', fr: 'j’aime jouer', match: ['j aime jouer', 'j aime bien jouer', 'j adore jouer'], concepts: ['grammar:gern', 'verb:spielen', 'word:gern'] },
      { de: 'Gitarre', fr: 'de la guitare', match: ['guitare'], concepts: ['word:gitarre'] },
    ],
  },
  {
    id: 'a1-15',
    de: 'Das Wetter ist heute schön.',
    fr: 'Il fait beau aujourd’hui.',
    accepted: ['Aujourd’hui, il fait beau.', 'Le temps est beau aujourd’hui.', 'Aujourd’hui, le temps est beau.'],
    title: 'Parler de la météo', subtitle: 'Das Wetter ist schön',
    words: ['wetter', 'sein', 'heute', 'schoen'],
    verbs: [{ id: 'sein', person: 2 }],
    grammar: ['genre-articles', 'verbe-position-2'],
    note: 'Mot à mot : « le temps est beau aujourd’hui ». En français, on dit plus naturellement « il fait beau ».',
    chunks: [
      { de: 'Das Wetter ist … schön', fr: 'il fait beau', match: ['il fait beau', 'temps est beau'], concepts: ['word:wetter', 'word:schoen'] },
      { de: 'heute', fr: 'aujourd’hui', match: ['aujourd hui'], concepts: ['word:heute'] },
    ],
  },

  // ——— Session 4 : les langues et les déplacements
  {
    id: 'a1-16',
    de: 'Sprechen Sie Deutsch?',
    fr: 'Parlez-vous allemand ?',
    accepted: ['Vous parlez allemand ?', 'Est-ce que vous parlez allemand ?', 'Parlez-vous l’allemand ?', 'Vous parlez l’allemand ?', 'Est-ce que vous parlez l’allemand ?'],
    title: 'Le vouvoiement', subtitle: 'Sie = vous',
    words: ['sprechen', 'sie-politesse', 'deutsch'],
    verbs: [{ id: 'sprechen', person: 5 }],
    grammar: ['politesse-sie', 'questions'],
    chunks: [
      { de: 'Sprechen Sie', fr: 'parlez-vous', match: ['parlez vous', 'vous parlez'], concepts: ['verb:sprechen', 'grammar:politesse-sie', 'grammar:questions'] },
      { de: 'Deutsch', fr: 'allemand', match: ['allemand'], concepts: ['word:deutsch'] },
    ],
  },
  {
    id: 'a1-17',
    de: 'Sie spricht ein bisschen Französisch.',
    fr: 'Elle parle un peu français.',
    accepted: ['Elle parle un peu le français.', 'Elle parle un petit peu français.', 'Elle parle un petit peu le français.'],
    title: 'Le verbe sprechen', subtitle: 'parler',
    words: ['sie-elle', 'sprechen', 'bisschen', 'franzoesisch'],
    verbs: [{ id: 'sprechen', person: 2 }],
    grammar: ['verbes-irreguliers', 'politesse-sie'],
    chunks: [
      { de: 'Sie spricht', fr: 'elle parle', match: ['elle parle'], concepts: ['verb:sprechen', 'grammar:politesse-sie', 'word:sie-elle'] },
      { de: 'ein bisschen', fr: 'un peu', match: ['un peu', 'un petit peu'], concepts: ['word:bisschen'] },
      { de: 'Französisch', fr: 'français', match: ['francais'], concepts: ['word:franzoesisch'] },
    ],
  },
  {
    id: 'a1-18',
    de: 'Wir lernen zusammen Deutsch.',
    fr: 'Nous apprenons l’allemand ensemble.',
    accepted: [
      'Nous apprenons ensemble l’allemand.', 'On apprend l’allemand ensemble.', 'On apprend ensemble l’allemand.',
      'Nous étudions l’allemand ensemble.', 'Nous étudions ensemble l’allemand.', 'Ensemble, nous apprenons l’allemand.',
    ],
    title: 'Le verbe lernen', subtitle: 'apprendre',
    words: ['wir', 'lernen', 'zusammen', 'deutsch'],
    verbs: [{ id: 'lernen', person: 3 }],
    grammar: ['present-reguliers', 'pronoms-sujets'],
    note: 'Les noms de langues n’ont pas d’article en allemand : Deutsch lernen = apprendre l’allemand.',
    chunks: [
      { de: 'Wir lernen', fr: 'nous apprenons', match: ['nous apprenons', 'on apprend', 'nous etudions', 'on etudie'], concepts: ['verb:lernen', 'word:lernen', 'word:wir'] },
      { de: 'zusammen', fr: 'ensemble', match: ['ensemble'], concepts: ['word:zusammen'] },
      { de: 'Deutsch', fr: 'l’allemand', match: ['allemand'], concepts: ['word:deutsch'] },
    ],
  },
  {
    id: 'a1-19',
    de: 'Wo ist der Bahnhof?',
    fr: 'Où est la gare ?',
    accepted: ['Où se trouve la gare ?', 'La gare est où ?'],
    title: 'Demander son chemin', subtitle: 'Wo ist…?',
    words: ['wo', 'sein', 'bahnhof'],
    verbs: [{ id: 'sein', person: 2 }],
    grammar: ['genre-articles', 'questions'],
    note: 'der Bahnhof est masculin en allemand, alors que « la gare » est féminin en français.',
    chunks: [
      { de: 'Wo ist', fr: 'où est', match: ['ou est', 'ou se trouve', 'est ou'], concepts: ['word:wo', 'verb:sein'] },
      { de: 'der Bahnhof', fr: 'la gare', match: ['la gare'], concepts: ['word:bahnhof'] },
    ],
  },
  {
    id: 'a1-20',
    de: 'Fährst du nach Hause?',
    fr: 'Tu rentres à la maison ?',
    accepted: [
      'Est-ce que tu rentres à la maison ?', 'Rentres-tu à la maison ?', 'Tu rentres chez toi ?',
      'Est-ce que tu rentres chez toi ?', 'Rentres-tu chez toi ?', 'Tu vas à la maison ?', 'Tu vas chez toi ?',
    ],
    title: 'Le verbe fahren', subtitle: 'aller en véhicule',
    words: ['fahren', 'du', 'nach-hause'],
    verbs: [{ id: 'fahren', person: 1 }],
    grammar: ['questions', 'maison', 'verbes-irreguliers'],
    note: 'fahren veut dire aller avec un véhicule (voiture, bus, train). Avec « nach Hause », on le traduit naturellement par « rentrer ».',
    chunks: [
      { de: 'Fährst du', fr: 'tu rentres', match: ['tu rentres', 'rentres tu', 'tu vas', 'vas tu', 'tu retournes'], concepts: ['verb:fahren', 'word:fahren', 'grammar:questions'] },
      { de: 'nach Hause', fr: 'à la maison', match: ['a la maison', 'chez toi'], concepts: ['grammar:maison', 'word:nach-hause'] },
    ],
  },

  // ——— Session 5 : commander, refuser
  {
    id: 'a1-21',
    de: 'Ich möchte ein Wasser, bitte.',
    fr: 'Je voudrais une eau, s’il vous plaît.',
    accepted: combine(
      ['Je voudrais', 'J’aimerais'],
      ['une eau,', 'de l’eau,', 'un verre d’eau,'],
      ['s’il vous plaît.', 's’il te plaît.'],
    ),
    title: 'Commander poliment', subtitle: 'Ich möchte…',
    words: ['ich', 'moechten', 'ein', 'wasser', 'bitte'],
    verbs: [{ id: 'moechten', person: 0 }],
    grammar: ['modal-infinitif', 'article-indefini'],
    chunks: [
      { de: 'Ich möchte', fr: 'je voudrais', match: ['je voudrais', 'j aimerais'], concepts: ['verb:moechten', 'word:moechten', 'grammar:modal-infinitif'] },
      { de: 'ein Wasser', fr: 'une eau', match: ['une eau', 'de l eau', 'un verre d eau'], concepts: ['word:wasser'] },
      { de: 'bitte', fr: 's’il vous plaît', match: ['s il vous plait', 's il te plait'], concepts: ['word:bitte'] },
    ],
  },
  {
    id: 'a1-22',
    de: 'Ich möchte einen Kaffee trinken.',
    fr: 'Je voudrais boire un café.',
    accepted: combine(['Je voudrais', 'J’aimerais'], ['boire un café.', 'prendre un café.']),
    title: 'Ich möchte + infinitif', subtitle: 'le 2e verbe à la fin',
    words: ['ich', 'moechten', 'ein', 'kaffee', 'trinken'],
    verbs: [{ id: 'moechten', person: 0 }, { id: 'trinken', person: null }],
    grammar: ['modal-infinitif', 'accusatif'],
    chunks: [
      { de: 'Ich möchte … trinken', fr: 'je voudrais boire', match: ['je voudrais boire', 'j aimerais boire', 'je voudrais prendre', 'j aimerais prendre'], concepts: ['grammar:modal-infinitif', 'verb:moechten', 'word:trinken'] },
      { de: 'einen Kaffee', fr: 'un café', match: ['un cafe'], concepts: ['grammar:accusatif', 'word:kaffee'] },
    ],
  },
  {
    id: 'a1-23',
    de: 'Er trinkt keinen Alkohol.',
    fr: 'Il ne boit pas d’alcool.',
    accepted: [],
    title: 'La négation avec kein', subtitle: 'pas de',
    words: ['er', 'trinken', 'kein', 'alkohol'],
    verbs: [{ id: 'trinken', person: 2 }],
    grammar: ['negation', 'accusatif'],
    chunks: [
      { de: 'Er trinkt', fr: 'il boit', match: ['il ne boit', 'il boit'], concepts: ['verb:trinken', 'word:er'] },
      { de: 'keinen', fr: 'ne… pas de', match: ['pas d', 'pas de'], concepts: ['grammar:negation', 'word:kein'] },
      { de: 'Alkohol', fr: 'l’alcool', match: ['alcool'], concepts: ['word:alkohol'] },
    ],
  },
  {
    id: 'a1-24',
    de: 'Ich habe heute keine Zeit.',
    fr: 'Je n’ai pas le temps aujourd’hui.',
    accepted: ['Aujourd’hui, je n’ai pas le temps.', 'Je n’ai pas de temps aujourd’hui.', 'Aujourd’hui, je n’ai pas de temps.'],
    title: 'kein ou nicht ?', subtitle: 'la négation',
    words: ['ich', 'haben', 'heute', 'kein', 'zeit'],
    verbs: [{ id: 'haben', person: 0 }],
    grammar: ['negation', 'verbes-irreguliers'],
    chunks: [
      { de: 'Ich habe … keine', fr: 'je n’ai pas', match: ['je n ai pas'], concepts: ['verb:haben', 'grammar:negation', 'word:kein'] },
      { de: 'heute', fr: 'aujourd’hui', match: ['aujourd hui'], concepts: ['word:heute'] },
      { de: 'Zeit', fr: 'le temps', match: ['temps'], concepts: ['word:zeit'] },
    ],
  },
  {
    id: 'a1-25',
    de: 'Isst du gern Fisch?',
    fr: 'Aimes-tu le poisson ?',
    accepted: ['Tu aimes le poisson ?', 'Est-ce que tu aimes le poisson ?', 'Aimes-tu manger du poisson ?', 'Tu aimes manger du poisson ?', 'Est-ce que tu aimes manger du poisson ?'],
    title: 'Le verbe essen', subtitle: 'manger',
    words: ['essen', 'du', 'gern', 'fisch'],
    verbs: [{ id: 'essen', person: 1 }],
    grammar: ['gern', 'partitif', 'questions'],
    chunks: [
      { de: 'Isst du gern', fr: 'aimes-tu (manger)', match: ['aimes tu', 'tu aimes'], concepts: ['grammar:gern', 'grammar:questions', 'word:gern'] },
      { de: 'Fisch', fr: 'le poisson', match: ['poisson'], concepts: ['word:fisch'] },
    ],
  },

  // ——— Session 6 : la journée
  {
    id: 'a1-26',
    de: 'Ich stehe um sieben Uhr auf.',
    fr: 'Je me lève à sept heures.',
    accepted: ['Je me lève à 7 h.'],
    title: 'Les verbes séparables', subtitle: 'aufstehen (se lever)',
    words: ['ich', 'aufstehen', 'um', 'sieben', 'uhr'],
    verbs: [{ id: 'aufstehen', person: 0 }],
    grammar: ['verbes-separables', 'temps-am-um'],
    chunks: [
      { de: 'Ich stehe … auf', fr: 'je me lève', match: ['je me leve'], concepts: ['verb:aufstehen', 'word:aufstehen', 'grammar:verbes-separables'] },
      { de: 'um sieben Uhr', fr: 'à sept heures', match: ['a sept heures'], concepts: ['grammar:temps-am-um', 'word:sieben', 'word:uhr'] },
    ],
  },
  {
    id: 'a1-27',
    de: 'Was machst du am Wochenende?',
    fr: 'Que fais-tu le week-end ?',
    accepted: [
      'Qu’est-ce que tu fais le week-end ?', 'Tu fais quoi le week-end ?',
      'Que fais-tu ce week-end ?', 'Qu’est-ce que tu fais ce week-end ?', 'Tu fais quoi ce week-end ?',
    ],
    title: 'Le verbe machen', subtitle: 'faire',
    words: ['was', 'machen', 'du', 'wochenende'],
    verbs: [{ id: 'machen', person: 1 }],
    grammar: ['questions', 'temps-am-um'],
    chunks: [
      { de: 'Was machst du', fr: 'que fais-tu', match: ['que fais tu', 'qu est ce que tu fais', 'tu fais quoi'], concepts: ['verb:machen', 'word:machen', 'word:was', 'grammar:questions'] },
      { de: 'am Wochenende', fr: 'le week-end', match: ['le week end', 'ce week end'], concepts: ['grammar:temps-am-um', 'word:wochenende'] },
    ],
  },
  {
    id: 'a1-28',
    de: 'Am Abend lese ich ein Buch.',
    fr: 'Le soir, je lis un livre.',
    accepted: ['Je lis un livre le soir.'],
    title: 'Le verbe lesen', subtitle: 'lire',
    words: ['abend', 'lesen', 'ich', 'ein', 'buch'],
    verbs: [{ id: 'lesen', person: 0 }],
    grammar: ['verbe-position-2', 'temps-am-um'],
    chunks: [
      { de: 'Am Abend', fr: 'le soir', match: ['le soir', 'ce soir'], concepts: ['grammar:temps-am-um', 'word:abend'] },
      { de: 'lese ich', fr: 'je lis', match: ['je lis'], concepts: ['verb:lesen', 'word:lesen', 'grammar:verbe-position-2'] },
      { de: 'ein Buch', fr: 'un livre', match: ['un livre'], concepts: ['word:buch'] },
    ],
  },
  {
    id: 'a1-29',
    de: 'Ich nehme den Zug um acht Uhr.',
    fr: 'Je prends le train à huit heures.',
    accepted: ['À huit heures, je prends le train.'],
    title: 'Le verbe nehmen', subtitle: 'prendre',
    words: ['ich', 'nehmen', 'zug', 'um', 'acht', 'uhr'],
    verbs: [{ id: 'nehmen', person: 0 }],
    grammar: ['accusatif', 'temps-am-um'],
    chunks: [
      { de: 'Ich nehme', fr: 'je prends', match: ['je prends'], concepts: ['verb:nehmen', 'word:nehmen'] },
      { de: 'den Zug', fr: 'le train', match: ['le train'], concepts: ['grammar:accusatif', 'word:zug'] },
      { de: 'um acht Uhr', fr: 'à huit heures', match: ['a huit heures'], concepts: ['grammar:temps-am-um', 'word:acht'] },
    ],
  },
  {
    id: 'a1-30',
    de: 'Wir fahren mit dem Bus in die Stadt.',
    fr: 'Nous allons en ville en bus.',
    accepted: [
      'Nous allons en bus en ville.', 'On va en ville en bus.', 'On va en bus en ville.',
      'Nous allons en ville avec le bus.', 'On va en ville avec le bus.',
      'Nous prenons le bus pour aller en ville.', 'On prend le bus pour aller en ville.',
    ],
    title: 'Se déplacer', subtitle: 'fahren + mit dem Bus',
    words: ['wir', 'fahren', 'mit', 'bus', 'in', 'stadt'],
    verbs: [{ id: 'fahren', person: 3 }],
    grammar: ['mit-datif', 'verbes-irreguliers'],
    note: '« in die Stadt » = en ville, quand on y va. Pour dire qu’on y est déjà : in der Stadt.',
    chunks: [
      { de: 'Wir fahren', fr: 'nous allons', match: ['nous allons', 'on va', 'nous prenons', 'on prend'], concepts: ['verb:fahren', 'word:fahren'] },
      { de: 'mit dem Bus', fr: 'en bus', match: ['en bus', 'avec le bus', 'le bus', 'en autobus'], concepts: ['grammar:mit-datif', 'word:bus'] },
      { de: 'in die Stadt', fr: 'en ville', match: ['en ville', 'au centre ville'], concepts: ['word:stadt'] },
    ],
  },

  // ——— Session 7 : la maison et la ville
  {
    id: 'a1-31',
    de: 'Die Kinder spielen im Garten.',
    fr: 'Les enfants jouent dans le jardin.',
    accepted: ['Les enfants jouent au jardin.'],
    title: 'Le pluriel et « im »', subtitle: 'die Kinder · im Garten',
    words: ['kind', 'spielen', 'im', 'garten'],
    verbs: [{ id: 'spielen', person: 5 }],
    grammar: ['genre-articles', 'in-lieu'],
    chunks: [
      { de: 'Die Kinder', fr: 'les enfants', match: ['les enfants'], concepts: ['word:kind', 'grammar:genre-articles'] },
      { de: 'spielen', fr: 'jouent', match: ['jouent'], concepts: ['verb:spielen'] },
      { de: 'im Garten', fr: 'dans le jardin', match: ['dans le jardin', 'au jardin'], concepts: ['grammar:in-lieu', 'word:garten'] },
    ],
  },
  {
    id: 'a1-32',
    de: 'Ich kaufe Brot im Supermarkt.',
    fr: 'J’achète du pain au supermarché.',
    accepted: [],
    title: 'Le verbe kaufen', subtitle: 'acheter',
    words: ['ich', 'kaufen', 'brot', 'im', 'supermarkt'],
    verbs: [{ id: 'kaufen', person: 0 }],
    grammar: ['partitif', 'in-lieu'],
    chunks: [
      { de: 'Ich kaufe', fr: 'j’achète', match: ['j achete'], concepts: ['verb:kaufen', 'word:kaufen'] },
      { de: 'Brot', fr: 'du pain', match: ['pain'], concepts: ['word:brot'] },
      { de: 'im Supermarkt', fr: 'au supermarché', match: ['au supermarche', 'dans le supermarche'], concepts: ['grammar:in-lieu', 'word:supermarkt'] },
    ],
  },
  {
    id: 'a1-33',
    de: 'Mein Vater arbeitet in einem Krankenhaus.',
    fr: 'Mon père travaille dans un hôpital.',
    accepted: ['Mon père travaille à l’hôpital.'],
    title: 'Le verbe arbeiten', subtitle: 'travailler',
    words: ['mein', 'vater', 'arbeiten', 'in', 'krankenhaus'],
    verbs: [{ id: 'arbeiten', person: 2 }],
    grammar: ['present-reguliers', 'in-lieu', 'possessifs'],
    chunks: [
      { de: 'Mein Vater', fr: 'mon père', match: ['mon pere'], concepts: ['grammar:possessifs', 'word:vater'] },
      { de: 'arbeitet', fr: 'travaille', match: ['travaille'], concepts: ['verb:arbeiten', 'word:arbeiten'] },
      { de: 'in einem Krankenhaus', fr: 'dans un hôpital', match: ['dans un hopital', 'a l hopital'], concepts: ['grammar:in-lieu', 'word:krankenhaus'] },
    ],
  },
  {
    id: 'a1-34',
    de: 'Das Kind schläft nicht.',
    fr: 'L’enfant ne dort pas.',
    accepted: [],
    title: 'La négation avec nicht', subtitle: 'ne… pas',
    words: ['kind', 'schlafen', 'nicht'],
    verbs: [{ id: 'schlafen', person: 2 }],
    grammar: ['negation', 'verbes-irreguliers'],
    chunks: [
      { de: 'Das Kind', fr: 'l’enfant', match: ['l enfant'], concepts: ['word:kind'] },
      { de: 'schläft nicht', fr: 'ne dort pas', match: ['ne dort pas', 'dort pas'], concepts: ['verb:schlafen', 'word:schlafen', 'grammar:negation', 'word:nicht'] },
    ],
  },
  {
    id: 'a1-35',
    de: 'Wir essen um zwölf Uhr.',
    fr: 'Nous mangeons à midi.',
    accepted: ['Nous mangeons à douze heures.', 'On mange à midi.', 'On mange à douze heures.', 'Nous déjeunons à midi.', 'On déjeune à midi.'],
    title: 'Donner l’heure', subtitle: 'um … Uhr',
    words: ['wir', 'essen', 'um', 'zwoelf', 'uhr'],
    verbs: [{ id: 'essen', person: 3 }],
    grammar: ['temps-am-um', 'verbes-irreguliers'],
    chunks: [
      { de: 'Wir essen', fr: 'nous mangeons', match: ['nous mangeons', 'on mange', 'nous dejeunons', 'on dejeune'], concepts: ['verb:essen', 'word:essen'] },
      { de: 'um zwölf Uhr', fr: 'à midi', match: ['a midi', 'a douze heures'], concepts: ['grammar:temps-am-um', 'word:zwoelf'] },
    ],
  },
];
