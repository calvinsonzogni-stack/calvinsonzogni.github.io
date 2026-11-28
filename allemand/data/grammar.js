/**
 * Points de grammaire.
 *
 * - `category`   : rubrique de la bibliothèque (verbes, grammaire, articles, pronoms, prepositions)
 * - `skill`      : compétence suivie dans « Mes points à améliorer » (data/skills.js)
 * - `summary`    : la règle en une ligne (encadré « Grammaire »)
 * - `explanation`: paragraphes courts, pour un débutant complet
 * - `table`      : tableau facultatif { head: [...], rows: [[...], ...] }
 * - `examples`   : phrases d'exemple { de, fr }
 * - `quiz`       : questions du mini-contrôle.
 *                  Convention : la PREMIÈRE option est la bonne réponse
 *                  (les options sont mélangées au moment de poser la question).
 */

export const GRAMMAR = {
  'pronoms-sujets': {
    id: 'pronoms-sujets',
    title: 'Les pronoms personnels',
    category: 'pronoms',
    skill: 'pronoms',
    summary: 'ich = je · du = tu · er / sie / es = il / elle · wir = nous · ihr = vous · sie = ils / elles',
    explanation: [
      'Les pronoms sujets indiquent qui fait l’action, exactement comme en français.',
      '« ich » s’écrit sans majuscule, sauf en début de phrase. « ihr » est le « vous » que l’on utilise quand on tutoie plusieurs personnes.',
      '« Sie » avec une majuscule est le « vous » de politesse.',
    ],
    table: {
      head: ['Allemand', 'Français'],
      rows: [
        ['ich', 'je'], ['du', 'tu'], ['er / sie / es', 'il / elle / (neutre)'],
        ['wir', 'nous'], ['ihr', 'vous (plusieurs amis)'], ['sie', 'ils / elles'], ['Sie', 'vous (politesse)'],
      ],
    },
    examples: [
      { de: 'Ich wohne in Paris.', fr: 'J’habite à Paris.' },
      { de: 'Du kommst aus Frankreich.', fr: 'Tu viens de France.' },
      { de: 'Ihr lernt Deutsch.', fr: 'Vous apprenez l’allemand.' },
    ],
    quiz: [
      { prompt: 'Comment dit-on « nous » en allemand ?', options: ['wir', 'ihr', 'sie', 'er'], explain: '« wir » = nous. « ihr » = vous (quand on tutoie plusieurs personnes).' },
      { prompt: 'Dans « Ihr wohnt in Berlin », que signifie « ihr » ?', options: ['vous (plusieurs personnes)', 'ils', 'nous', 'elle'], explain: '« ihr » est le « vous » utilisé avec plusieurs personnes que l’on tutoie.' },
    ],
  },

  'present-reguliers': {
    id: 'present-reguliers',
    title: 'Le présent des verbes réguliers',
    category: 'verbes',
    skill: 'conjugaison',
    summary: 'radical + -e, -st, -t, -en, -t, -en',
    explanation: [
      'Pour conjuguer un verbe régulier, on enlève -en à l’infinitif pour trouver le radical : wohnen → wohn-.',
      'On ajoute ensuite la terminaison qui correspond à la personne.',
      'Si le radical se termine par -t ou -d, on ajoute un -e- pour pouvoir prononcer : du arbeitest, er arbeitet.',
    ],
    table: {
      head: ['Personne', 'Terminaison', 'wohnen'],
      rows: [
        ['ich', '-e', 'wohne'], ['du', '-st', 'wohnst'], ['er / sie / es', '-t', 'wohnt'],
        ['wir', '-en', 'wohnen'], ['ihr', '-t', 'wohnt'], ['sie / Sie', '-en', 'wohnen'],
      ],
    },
    examples: [
      { de: 'Ich wohne in Berlin.', fr: 'J’habite à Berlin.' },
      { de: 'Du lernst Deutsch.', fr: 'Tu apprends l’allemand.' },
      { de: 'Er arbeitet heute.', fr: 'Il travaille aujourd’hui.' },
    ],
    quiz: [
      { prompt: 'Complète : « Du ___ in Berlin. » (wohnen)', options: ['wohnst', 'wohne', 'wohnt', 'wohnen'], explain: 'Avec « du », la terminaison est -st : du wohnst.' },
      { prompt: 'Complète : « Er ___ in einem Krankenhaus. » (arbeiten)', options: ['arbeitet', 'arbeit', 'arbeitst', 'arbeiten'], explain: 'Le radical arbeit- finit par -t : on ajoute -e- avant la terminaison → er arbeitet.' },
      { prompt: 'Quelle est la terminaison avec « wir » ?', options: ['-en', '-st', '-t', '-e'], explain: 'Avec wir (et sie / Sie), la forme est identique à l’infinitif : wir wohnen.' },
    ],
  },

  'verbes-irreguliers': {
    id: 'verbes-irreguliers',
    title: 'Les verbes irréguliers au présent',
    category: 'verbes',
    skill: 'conjugaison',
    summary: 'sein, haben et les verbes qui changent de voyelle avec du et er / sie / es',
    explanation: [
      '« sein » (être) et « haben » (avoir) sont irréguliers : il faut les apprendre par cœur.',
      'Certains verbes changent de voyelle, mais seulement avec du et er / sie / es : e → i (sprechen → du sprichst), e → ie (lesen → du liest), a → ä (fahren → du fährst).',
      'Avec ich, wir, ihr et sie / Sie, ces verbes gardent leur voyelle normale.',
    ],
    table: {
      head: ['', 'sein', 'haben', 'fahren', 'sprechen'],
      rows: [
        ['ich', 'bin', 'habe', 'fahre', 'spreche'],
        ['du', 'bist', 'hast', 'fährst', 'sprichst'],
        ['er / sie / es', 'ist', 'hat', 'fährt', 'spricht'],
        ['wir', 'sind', 'haben', 'fahren', 'sprechen'],
        ['ihr', 'seid', 'habt', 'fahrt', 'sprecht'],
        ['sie / Sie', 'sind', 'haben', 'fahren', 'sprechen'],
      ],
    },
    examples: [
      { de: 'Du sprichst gut Deutsch.', fr: 'Tu parles bien allemand.' },
      { de: 'Er fährt nach Berlin.', fr: 'Il va à Berlin.' },
      { de: 'Wir sind zu Hause.', fr: 'Nous sommes à la maison.' },
    ],
    quiz: [
      { prompt: 'Complète : « Sie ___ ein bisschen Französisch. » (sprechen, « elle »)', options: ['spricht', 'sprecht', 'sprechen', 'sprichst'], explain: 'sprechen change de voyelle avec er / sie / es : e → i → sie spricht.' },
      { prompt: 'Quelle forme de « sein » va avec « wir » ?', options: ['sind', 'seid', 'ist', 'bin'], explain: 'wir sind = nous sommes. « seid » va avec ihr.' },
      { prompt: 'Complète : « ___ du nach Hause? » (fahren)', options: ['Fährst', 'Fahrst', 'Fährt', 'Fahren'], explain: 'Avec du, fahren prend un ä : du fährst.' },
    ],
  },

  'genre-articles': {
    id: 'genre-articles',
    title: 'Les articles der, die, das',
    category: 'articles',
    skill: 'articles',
    summary: 'der = masculin · die = féminin · das = neutre · die = pluriel',
    explanation: [
      'L’allemand a trois genres : masculin (der), féminin (die) et neutre (das). Au pluriel, l’article est toujours die.',
      'Le genre ne correspond pas toujours au français : der Bahnhof (masculin) = la gare (féminin). Apprends toujours un nom avec son article.',
      'Tous les noms prennent une majuscule : der Bruder, die Arbeit, das Buch.',
    ],
    table: {
      head: ['Genre', 'Article', 'Exemple'],
      rows: [
        ['masculin', 'der', 'der Bahnhof (la gare)'],
        ['féminin', 'die', 'die Stadt (la ville)'],
        ['neutre', 'das', 'das Buch (le livre)'],
        ['pluriel', 'die', 'die Kinder (les enfants)'],
      ],
    },
    examples: [
      { de: 'Der Bahnhof ist hier.', fr: 'La gare est ici.' },
      { de: 'Das Wetter ist schön.', fr: 'Il fait beau.' },
      { de: 'Die Kinder spielen.', fr: 'Les enfants jouent.' },
    ],
    quiz: [
      { prompt: 'Quel est l’article de « Bahnhof » (la gare) ?', options: ['der', 'die', 'das'], explain: 'Bahnhof est masculin en allemand, même si « gare » est féminin en français : der Bahnhof.' },
      { prompt: 'Quel article utilise-t-on devant un nom au pluriel ?', options: ['die', 'der', 'das', 'den'], explain: 'Au pluriel, l’article est toujours die : die Kinder.' },
      { prompt: 'Pourquoi écrit-on « Arbeit » avec une majuscule ?', options: ['Tous les noms prennent une majuscule', 'C’est le début de la phrase', 'C’est un mot important', 'C’est un nom propre'], explain: 'En allemand, tous les noms communs commencent par une majuscule.' },
    ],
  },

  'article-indefini': {
    id: 'article-indefini',
    title: 'Les articles ein et eine',
    category: 'articles',
    skill: 'articles',
    summary: 'ein = un (masculin, neutre) · eine = une (féminin)',
    explanation: [
      '« ein » et « eine » correspondent à « un » et « une ».',
      'On utilise ein devant un nom masculin ou neutre, eine devant un nom féminin : ein Buch, eine Schwester.',
      'Il n’y a pas de pluriel : « des livres » se dit simplement « Bücher ».',
    ],
    examples: [
      { de: 'Ich lese ein Buch.', fr: 'Je lis un livre.' },
      { de: 'Ich habe eine Schwester.', fr: 'J’ai une sœur.' },
      { de: 'Das ist ein Krankenhaus.', fr: 'C’est un hôpital.' },
    ],
    quiz: [
      { prompt: 'Complète : « Ich habe ___ Schwester. »', options: ['eine', 'ein', 'einen', 'einer'], explain: 'Schwester est féminin (die Schwester) → eine.' },
      { prompt: 'Complète : « Am Abend lese ich ___ Buch. »', options: ['ein', 'eine', 'einen'], explain: 'Buch est neutre (das Buch) → ein.' },
    ],
  },

  accusatif: {
    id: 'accusatif',
    title: 'L’accusatif : den et einen',
    category: 'articles',
    skill: 'articles',
    summary: 'Masculin complément : der → den · ein → einen · kein → keinen',
    explanation: [
      'Le complément d’objet direct (ce qu’on boit, ce qu’on a, ce qu’on prend…) se met à l’accusatif.',
      'Bonne nouvelle : seul le masculin change ! der devient den, ein devient einen, kein devient keinen.',
      'Le féminin, le neutre et le pluriel ne changent pas : eine Schwester, ein Wasser.',
    ],
    table: {
      head: ['Genre', 'Sujet', 'Complément'],
      rows: [
        ['masculin', 'der / ein', 'den / einen'],
        ['féminin', 'die / eine', 'die / eine'],
        ['neutre', 'das / ein', 'das / ein'],
      ],
    },
    examples: [
      { de: 'Ich trinke einen Kaffee.', fr: 'Je bois un café.' },
      { de: 'Ich nehme den Zug.', fr: 'Je prends le train.' },
      { de: 'Ich habe einen Bruder.', fr: 'J’ai un frère.' },
    ],
    quiz: [
      { prompt: 'Complète : « Ich habe ___ Bruder. »', options: ['einen', 'ein', 'eine'], explain: 'Bruder est masculin et complément du verbe → einen.' },
      { prompt: 'Complète : « Ich nehme ___ Zug um acht Uhr. »', options: ['den', 'der', 'das', 'dem'], explain: 'Zug est masculin et complément du verbe → den.' },
      { prompt: 'Pourquoi dit-on « einen Kaffee » dans « Ich trinke einen Kaffee » ?', options: ['Kaffee est masculin et complément du verbe', 'Kaffee est au pluriel', 'Kaffee est féminin', 'On met toujours einen après un verbe'], explain: 'Au masculin, ein devient einen quand le nom est complément d’objet.' },
    ],
  },

  partitif: {
    id: 'partitif',
    title: 'Pas d’article pour « du, de la, des »',
    category: 'articles',
    skill: 'articles',
    summary: 'Brot = du pain · Wasser = de l’eau · Fisch = du poisson',
    explanation: [
      'En français, on dit « du pain » ou « de l’eau ». En allemand, on ne met simplement pas d’article : Ich kaufe Brot.',
      'C’est pareil pour une chose en général : Isst du gern Fisch? = Tu aimes le poisson ?',
    ],
    examples: [
      { de: 'Ich kaufe Brot.', fr: 'J’achète du pain.' },
      { de: 'Er isst Fisch.', fr: 'Il mange du poisson.' },
      { de: 'Wir trinken Wasser.', fr: 'Nous buvons de l’eau.' },
    ],
    quiz: [
      { prompt: 'Comment traduire « J’achète du pain » ?', options: ['Ich kaufe Brot.', 'Ich kaufe das Brot.', 'Ich kaufe der Brot.', 'Ich kaufe von Brot.'], explain: 'Pas d’article en allemand pour « du / de la » : Ich kaufe Brot.' },
      { prompt: 'Dans « Isst du gern Fisch? », pourquoi n’y a-t-il pas d’article ?', options: ['On parle du poisson en général', 'C’est une erreur', 'Fisch est un verbe', 'Fisch est au pluriel'], explain: 'On parle du poisson en général : pas d’article.' },
    ],
  },

  negation: {
    id: 'negation',
    title: 'La négation : nicht et kein',
    category: 'grammaire',
    skill: 'negation',
    summary: 'kein + nom sans article · nicht pour tout le reste',
    explanation: [
      '« kein » s’utilise devant un nom qui aurait « ein » ou pas d’article : Ich habe keine Zeit (je n’ai pas le temps).',
      '« kein » prend les mêmes terminaisons que « ein » : kein, keine, keinen.',
      '« nicht » nie un verbe, un adjectif ou toute la phrase : Das Kind schläft nicht (l’enfant ne dort pas).',
    ],
    examples: [
      { de: 'Ich habe keine Zeit.', fr: 'Je n’ai pas le temps.' },
      { de: 'Er trinkt keinen Alkohol.', fr: 'Il ne boit pas d’alcool.' },
      { de: 'Das Kind schläft nicht.', fr: 'L’enfant ne dort pas.' },
    ],
    quiz: [
      { prompt: 'Complète : « Ich habe heute ___ Zeit. »', options: ['keine', 'nicht', 'kein', 'keinen'], explain: 'Zeit est un nom féminin sans article → keine.' },
      { prompt: 'Complète : « Das Kind schläft ___. »', options: ['nicht', 'kein', 'keine'], explain: 'On nie le verbe (dormir) : on utilise nicht.' },
      { prompt: 'Complète : « Er trinkt ___ Alkohol. »', options: ['keinen', 'nicht', 'keine', 'kein'], explain: 'Alkohol est masculin et complément du verbe → keinen.' },
    ],
  },

  'verbe-position-2': {
    id: 'verbe-position-2',
    title: 'Le verbe en 2e position',
    category: 'grammaire',
    skill: 'ordre',
    summary: 'Dans une phrase affirmative, le verbe conjugué est toujours le 2e élément.',
    explanation: [
      'Dans une phrase affirmative, le verbe conjugué occupe toujours la 2e place.',
      'Si la phrase commence par autre chose que le sujet (Heute, Am Abend…), le sujet passe juste après le verbe.',
      'En français on dit « Aujourd’hui, je joue » ; en allemand on inverse : Heute spiele ich.',
    ],
    table: {
      head: ['1re place', '2e place (verbe)', 'Suite'],
      rows: [
        ['Ich', 'spiele', 'heute Fußball.'],
        ['Heute', 'spiele', 'ich Fußball.'],
        ['Am Abend', 'lese', 'ich ein Buch.'],
      ],
    },
    examples: [
      { de: 'Heute spiele ich Fußball.', fr: 'Aujourd’hui, je joue au foot.' },
      { de: 'Morgen gehe ich zur Arbeit.', fr: 'Demain, je vais au travail.' },
      { de: 'Am Abend lese ich ein Buch.', fr: 'Le soir, je lis un livre.' },
    ],
    quiz: [
      { prompt: 'Quelle phrase est correcte ?', options: ['Heute spiele ich Fußball.', 'Heute ich spiele Fußball.', 'Heute spiele Fußball ich.', 'Spiele heute ich Fußball.'], explain: 'Le verbe reste en 2e position : Heute (1) spiele (2) ich…' },
      { prompt: 'Complète : « Am Abend ___ ein Buch. »', options: ['lese ich', 'ich lese', 'lesen ich', 'ich lesen'], explain: '« Am Abend » occupe la 1re place : le verbe vient ensuite, puis le sujet.' },
    ],
  },

  questions: {
    id: 'questions',
    title: 'Poser une question',
    category: 'grammaire',
    skill: 'ordre',
    summary: 'Mot interrogatif + verbe + sujet · ou verbe en 1re position',
    explanation: [
      'Avec un mot interrogatif (wo = où, was = quoi, wie = comment), le verbe vient juste après : Wo wohnst du?',
      'Pour une question à laquelle on répond par oui ou non, le verbe se place en premier : Sprichst du Deutsch?',
      'Il n’existe pas d’équivalent de « est-ce que » : l’ordre des mots suffit.',
    ],
    table: {
      head: ['Mot', 'Sens'],
      rows: [['wo', 'où'], ['was', 'que, quoi'], ['wie', 'comment'], ['wann', 'quand'], ['wer', 'qui']],
    },
    examples: [
      { de: 'Wo wohnst du?', fr: 'Où habites-tu ?' },
      { de: 'Was machst du?', fr: 'Que fais-tu ?' },
      { de: 'Sprichst du Deutsch?', fr: 'Tu parles allemand ?' },
    ],
    quiz: [
      { prompt: 'Comment poser la question « Tu rentres à la maison ? »', options: ['Fährst du nach Hause?', 'Du fährst nach Hause?', 'Nach Hause du fährst?', 'Fahren du nach Hause?'], explain: 'Question fermée (oui / non) : le verbe se place en premier.' },
      { prompt: 'Quelle question est correcte ?', options: ['Was machst du am Wochenende?', 'Was du machst am Wochenende?', 'Was am Wochenende du machst?'], explain: 'Après le mot interrogatif « was », le verbe vient tout de suite.' },
      { prompt: 'Que signifie « wo » ?', options: ['où', 'quoi', 'comment', 'quand'], explain: 'wo = où. Attention, ce n’est pas « ou » sans accent !' },
    ],
  },

  'modal-infinitif': {
    id: 'modal-infinitif',
    title: 'Ich möchte… : je voudrais',
    category: 'grammaire',
    skill: 'ordre',
    summary: 'möchte + … + infinitif à la fin de la phrase',
    explanation: [
      '« Ich möchte » signifie « je voudrais ». C’est la façon polie de demander quelque chose.',
      'On peut l’utiliser directement avec un nom : Ich möchte ein Wasser.',
      'Avec un autre verbe, celui-ci part tout à la fin de la phrase, à l’infinitif : Ich möchte einen Kaffee trinken.',
    ],
    table: {
      head: ['Sujet', 'möchten', 'Complément', 'Infinitif (fin)'],
      rows: [
        ['Ich', 'möchte', 'einen Kaffee', 'trinken.'],
        ['Wir', 'möchten', 'nach Berlin', 'fahren.'],
      ],
    },
    examples: [
      { de: 'Ich möchte einen Tee, bitte.', fr: 'Je voudrais un thé, s’il vous plaît.' },
      { de: 'Wir möchten Deutsch lernen.', fr: 'Nous voudrions apprendre l’allemand.' },
      { de: 'Ich möchte nach Berlin fahren.', fr: 'Je voudrais aller à Berlin.' },
    ],
    quiz: [
      { prompt: 'Quelle phrase est correcte ?', options: ['Ich möchte einen Kaffee trinken.', 'Ich möchte trinken einen Kaffee.', 'Ich trinken möchte einen Kaffee.'], explain: 'Le deuxième verbe (trinken) va à la fin de la phrase.' },
      { prompt: 'Que signifie « Ich möchte » ?', options: ['Je voudrais', 'Je dois', 'Je peux', 'Je sais'], explain: 'Ich möchte = je voudrais : c’est la demande polie.' },
    ],
  },

  'verbes-separables': {
    id: 'verbes-separables',
    title: 'Les verbes à particule séparable',
    category: 'verbes',
    skill: 'ordre',
    summary: 'aufstehen → Ich stehe … auf',
    explanation: [
      'Certains verbes commencent par une petite particule (auf, an, mit…). Exemple : aufstehen = se lever.',
      'Quand on conjugue le verbe, la particule se détache et part à la fin de la phrase : Ich stehe um sieben Uhr auf.',
      'À l’infinitif, le verbe reste en un seul mot : Ich möchte früh aufstehen.',
    ],
    table: {
      head: ['Sujet', 'Verbe', 'Complément', 'Particule'],
      rows: [
        ['Ich', 'stehe', 'um sieben Uhr', 'auf.'],
        ['Er', 'steht', 'früh', 'auf.'],
      ],
    },
    examples: [
      { de: 'Er steht früh auf.', fr: 'Il se lève tôt.' },
      { de: 'Wann stehst du auf?', fr: 'À quelle heure te lèves-tu ?' },
      { de: 'Wir stehen um acht Uhr auf.', fr: 'Nous nous levons à huit heures.' },
    ],
    quiz: [
      { prompt: 'Où va la particule « auf » de « aufstehen » ?', options: ['À la fin de la phrase', 'Juste après le sujet', 'Au début de la phrase', 'Elle disparaît'], explain: 'Le verbe conjugué reste en 2e position, la particule part à la fin.' },
      { prompt: 'Quelle phrase est correcte ?', options: ['Er steht um sieben Uhr auf.', 'Er aufsteht um sieben Uhr.', 'Er auf steht um sieben Uhr.'], explain: 'La particule « auf » se sépare et se place à la fin.' },
    ],
  },

  gern: {
    id: 'gern',
    title: 'Aimer faire : gern',
    category: 'grammaire',
    skill: 'expressions',
    summary: 'verbe + gern = aimer faire',
    explanation: [
      'Pour dire qu’on aime faire quelque chose, on ajoute « gern » après le verbe : Ich spiele gern Gitarre = J’aime jouer de la guitare.',
      'Mot à mot, cela veut dire « je joue volontiers de la guitare ».',
      'Pour dire qu’on n’aime pas : nicht gern. Ich esse nicht gern Fisch.',
    ],
    examples: [
      { de: 'Ich lese gern.', fr: 'J’aime lire.' },
      { de: 'Wir essen gern Fisch.', fr: 'Nous aimons le poisson.' },
      { de: 'Er trinkt nicht gern Kaffee.', fr: 'Il n’aime pas le café.' },
    ],
    quiz: [
      { prompt: 'Comment dire « J’aime lire » ?', options: ['Ich lese gern.', 'Ich gern lese.', 'Gern ich lese.', 'Ich lesen gern.'], explain: 'gern se place après le verbe conjugué : Ich lese gern.' },
      { prompt: 'Que signifie « Ich spiele gern Fußball » ?', options: ['J’aime jouer au foot.', 'Je joue souvent au foot.', 'Je joue mal au foot.', 'Je vais jouer au foot.'], explain: 'verbe + gern = aimer faire.' },
    ],
  },

  possessifs: {
    id: 'possessifs',
    title: 'Mon, ma : mein et meine',
    category: 'pronoms',
    skill: 'pronoms',
    summary: 'mein (masculin, neutre) · meine (féminin, pluriel)',
    explanation: [
      '« mein » et « meine » signifient « mon », « ma », « mes ».',
      'Ils suivent le genre du nom allemand, comme ein / eine : mein Bruder (der), meine Schwester (die), mein Buch (das).',
      'Au pluriel : meine Kinder (mes enfants). Même logique avec dein / deine (ton, ta).',
    ],
    table: {
      head: ['Genre', 'mon / ma', 'ton / ta'],
      rows: [
        ['masculin', 'mein', 'dein'], ['féminin', 'meine', 'deine'],
        ['neutre', 'mein', 'dein'], ['pluriel', 'meine', 'deine'],
      ],
    },
    examples: [
      { de: 'Mein Vater arbeitet viel.', fr: 'Mon père travaille beaucoup.' },
      { de: 'Meine Kinder spielen.', fr: 'Mes enfants jouent.' },
      { de: 'Das ist dein Buch.', fr: 'C’est ton livre.' },
    ],
    quiz: [
      { prompt: 'Complète : « ___ Schwester ist Lehrerin. »', options: ['Meine', 'Mein', 'Meinen'], explain: 'Schwester est féminin (die) → meine.' },
      { prompt: 'Complète : « Das ist ___ Bruder. »', options: ['mein', 'meine', 'meinen'], explain: 'Bruder est masculin (der) et sujet de la phrase → mein.' },
    ],
  },

  'politesse-sie': {
    id: 'politesse-sie',
    title: 'Sie (vous) et sie (elle, ils)',
    category: 'pronoms',
    skill: 'pronoms',
    summary: 'Sie = vous de politesse · sie = elle ou ils / elles',
    explanation: [
      '« Sie » avec une majuscule est le vouvoiement : Sprechen Sie Deutsch? = Parlez-vous allemand ?',
      '« sie » en minuscule veut dire « elle » (verbe en -t : sie spricht) ou « ils / elles » (verbe en -en : sie sprechen).',
      'En début de phrase, la majuscule ne t’aide pas : regarde la forme du verbe ! Sie spricht = elle parle.',
    ],
    examples: [
      { de: 'Sie spricht Französisch.', fr: 'Elle parle français.' },
      { de: 'Wo wohnen Sie?', fr: 'Où habitez-vous ?' },
      { de: 'Kommen Sie aus Berlin?', fr: 'Venez-vous de Berlin ?' },
    ],
    quiz: [
      { prompt: 'Dans « Sie spricht ein bisschen Französisch », qui parle ?', options: ['Elle', 'Vous', 'Ils', 'Nous'], explain: 'Le verbe se termine par -t (spricht) : c’est « elle ».' },
      { prompt: 'Comment demander poliment « Parlez-vous allemand ? »', options: ['Sprechen Sie Deutsch?', 'Sprichst du Deutsch?', 'Spricht sie Deutsch?', 'Sprecht ihr Deutsch?'], explain: 'Vouvoiement : Sie + verbe en -en.' },
    ],
  },

  'zu-contraction': {
    id: 'zu-contraction',
    title: 'zum et zur',
    category: 'prepositions',
    skill: 'prepositions',
    summary: 'zur = zu + der · zum = zu + dem',
    explanation: [
      '« zu » signifie « à » ou « vers » quand on va quelque part.',
      'Après « zu », l’article change et se colle à zu : devant un nom féminin, zu + der → zur ; devant un nom masculin ou neutre, zu + dem → zum.',
      'Exemple : die Arbeit est féminin, donc Ich gehe zur Arbeit = Je vais au travail.',
    ],
    table: {
      head: ['Genre', 'Article', 'Avec zu', 'Exemple'],
      rows: [
        ['féminin', 'die', 'zur', 'zur Arbeit (au travail)'],
        ['masculin', 'der', 'zum', 'zum Bahnhof (à la gare)'],
        ['neutre', 'das', 'zum', 'zum Krankenhaus (à l’hôpital)'],
      ],
    },
    examples: [
      { de: 'Ich gehe zur Arbeit.', fr: 'Je vais au travail.' },
      { de: 'Wir gehen zum Bahnhof.', fr: 'Nous allons à la gare.' },
      { de: 'Er geht zur Schule.', fr: 'Il va à l’école.' },
    ],
    quiz: [
      { prompt: 'Pourquoi dit-on « zur Arbeit » ?', options: ['Arbeit est féminin : zu + der = zur', 'Arbeit est masculin : zu + dem = zur', 'zur veut dire « avec »', 'Il n’y a pas de raison'], explain: 'die Arbeit est féminin : zu + der se contracte en zur.' },
      { prompt: 'Complète : « Wir gehen ___ Bahnhof. »', options: ['zum', 'zur', 'zu'], explain: 'Bahnhof est masculin : zu + dem = zum.' },
      { prompt: 'Complète : « Ich gehe ___ Arbeit. »', options: ['zur', 'zum', 'zu'], explain: 'Arbeit est féminin : zu + der = zur.' },
    ],
  },

  'in-lieu': {
    id: 'in-lieu',
    title: 'in et im : à, en, dans',
    category: 'prepositions',
    skill: 'prepositions',
    summary: 'in Berlin = à Berlin · im = in + dem (dans le)',
    explanation: [
      'Pour dire où l’on est ou où l’on habite, on utilise « in » : in Berlin (à Berlin), in Frankreich (en France).',
      'Devant un nom masculin ou neutre avec article, « in dem » se contracte en « im » : im Garten (dans le jardin), im Supermarkt (au supermarché).',
      'Devant un nom féminin : in der Stadt (en ville). Avec ein : in einem Krankenhaus (dans un hôpital).',
    ],
    table: {
      head: ['Allemand', 'Français'],
      rows: [
        ['in Berlin', 'à Berlin'], ['in Frankreich', 'en France'], ['im Garten', 'dans le jardin'],
        ['im Supermarkt', 'au supermarché'], ['in der Stadt', 'en ville'],
      ],
    },
    examples: [
      { de: 'Ich wohne in Paris.', fr: 'J’habite à Paris.' },
      { de: 'Wir sind im Garten.', fr: 'Nous sommes dans le jardin.' },
      { de: 'Sie arbeitet in der Stadt.', fr: 'Elle travaille en ville.' },
    ],
    quiz: [
      { prompt: 'Que signifie « im » ?', options: ['in + dem (dans le)', 'in + die', 'ich + mein', 'in + mit'], explain: 'im est la contraction de in + dem.' },
      { prompt: 'Comment dit-on « J’habite à Berlin » ?', options: ['Ich wohne in Berlin.', 'Ich wohne zu Berlin.', 'Ich wohne nach Berlin.', 'Ich wohne am Berlin.'], explain: 'Pour une ville où l’on se trouve, on utilise in.' },
    ],
  },

  'mit-datif': {
    id: 'mit-datif',
    title: 'mit : avec, en (transport)',
    category: 'prepositions',
    skill: 'prepositions',
    summary: 'mit dem Bus = en bus · après mit : der / das → dem, die → der',
    explanation: [
      '« mit » veut dire « avec ». On l’utilise aussi pour les transports : mit dem Bus = en bus, mit dem Zug = en train.',
      'Après « mit », l’article change : der et das deviennent dem, die devient der. On dit donc mit dem Bus (der Bus).',
    ],
    table: {
      head: ['Nom', 'Avec mit', 'Français'],
      rows: [
        ['der Bus', 'mit dem Bus', 'en bus'],
        ['der Zug', 'mit dem Zug', 'en train'],
        ['das Auto', 'mit dem Auto', 'en voiture'],
        ['die Schwester', 'mit der Schwester', 'avec la sœur'],
      ],
    },
    examples: [
      { de: 'Ich fahre mit dem Zug nach Berlin.', fr: 'Je vais à Berlin en train.' },
      { de: 'Er spielt mit dem Kind.', fr: 'Il joue avec l’enfant.' },
      { de: 'Sie fährt mit dem Auto.', fr: 'Elle y va en voiture.' },
    ],
    quiz: [
      { prompt: 'Comment dit-on « en bus » ?', options: ['mit dem Bus', 'mit der Bus', 'in dem Bus', 'zu Bus'], explain: 'Bus est masculin : après mit, der devient dem → mit dem Bus.' },
      { prompt: 'Complète : « Ich fahre ___ Zug nach Berlin. »', options: ['mit dem', 'mit den', 'mit der', 'mit das'], explain: 'Zug est masculin : mit + dem.' },
    ],
  },

  maison: {
    id: 'maison',
    title: 'zu Hause ou nach Hause ?',
    category: 'prepositions',
    skill: 'prepositions',
    summary: 'zu Hause = être à la maison · nach Hause = rentrer à la maison',
    explanation: [
      '« zu Hause » indique où l’on est : Ich bin zu Hause (je suis à la maison).',
      '« nach Hause » indique où l’on va : Ich gehe nach Hause (je rentre à la maison).',
      'Astuce : pas de mouvement → zu Hause ; mouvement → nach Hause.',
    ],
    examples: [
      { de: 'Wir sind heute zu Hause.', fr: 'Nous sommes à la maison aujourd’hui.' },
      { de: 'Wir gehen nach Hause.', fr: 'Nous rentrons à la maison.' },
      { de: 'Er fährt mit dem Bus nach Hause.', fr: 'Il rentre chez lui en bus.' },
    ],
    quiz: [
      { prompt: 'Complète : « Ich bin ___. »', options: ['zu Hause', 'nach Hause'], explain: 'On est à la maison, sans mouvement → zu Hause.' },
      { prompt: 'Complète : « Wir gehen jetzt ___. »', options: ['nach Hause', 'zu Hause'], explain: 'On se déplace vers la maison → nach Hause.' },
    ],
  },

  'aus-origine': {
    id: 'aus-origine',
    title: 'Dire d’où l’on vient : aus',
    category: 'prepositions',
    skill: 'prepositions',
    summary: 'kommen aus = venir de',
    explanation: [
      'Pour dire d’où l’on vient, on utilise « kommen aus » : Ich komme aus Frankreich = Je viens de France.',
      'La plupart des pays n’ont pas d’article en allemand : aus Frankreich, aus Deutschland.',
    ],
    examples: [
      { de: 'Er kommt aus Deutschland.', fr: 'Il vient d’Allemagne.' },
      { de: 'Woher kommst du?', fr: 'D’où viens-tu ?' },
      { de: 'Wir kommen aus Paris.', fr: 'Nous venons de Paris.' },
    ],
    quiz: [
      { prompt: 'Comment dit-on « Je viens de France » ?', options: ['Ich komme aus Frankreich.', 'Ich komme von Frankreich.', 'Ich komme in Frankreich.', 'Ich komme nach Frankreich.'], explain: 'Pour l’origine, on utilise kommen aus.' },
      { prompt: 'Que signifie « aus » dans « Er kommt aus Deutschland » ?', options: ['de (origine)', 'vers', 'dans', 'avec'], explain: 'aus indique l’origine : de.' },
    ],
  },

  'temps-am-um': {
    id: 'temps-am-um',
    title: 'Dire quand : um et am',
    category: 'prepositions',
    skill: 'prepositions',
    summary: 'um + heure · am + moment de la journée, jour ou week-end',
    explanation: [
      'Pour donner l’heure, on utilise « um » : um sieben Uhr = à sept heures.',
      '« Uhr » veut dire « heure(s) » quand on donne l’heure.',
      'Pour un moment de la journée, un jour ou le week-end, on utilise « am » : am Abend (le soir), am Montag (lundi), am Wochenende (le week-end).',
    ],
    table: {
      head: ['Allemand', 'Français'],
      rows: [
        ['um sieben Uhr', 'à sept heures'], ['um zwölf Uhr', 'à midi'], ['am Morgen', 'le matin'],
        ['am Abend', 'le soir'], ['am Wochenende', 'le week-end'],
      ],
    },
    examples: [
      { de: 'Der Zug kommt um acht Uhr.', fr: 'Le train arrive à huit heures.' },
      { de: 'Am Morgen trinke ich einen Kaffee.', fr: 'Le matin, je bois un café.' },
      { de: 'Am Wochenende spiele ich Fußball.', fr: 'Le week-end, je joue au foot.' },
    ],
    quiz: [
      { prompt: 'Comment dit-on « à huit heures » ?', options: ['um acht Uhr', 'am acht Uhr', 'in acht Uhr', 'zu acht Uhr'], explain: 'Pour l’heure, on utilise um.' },
      { prompt: 'Comment dit-on « le soir » ?', options: ['am Abend', 'um Abend', 'im Abend', 'zum Abend'], explain: 'Pour un moment de la journée, on utilise am.' },
    ],
  },

  age: {
    id: 'age',
    title: 'Dire son âge',
    category: 'grammaire',
    skill: 'expressions',
    summary: 'Ich bin 20 Jahre alt = J’ai 20 ans',
    explanation: [
      'En français, on « a » un âge. En allemand, on « est » âgé : Ich bin zwanzig Jahre alt (mot à mot : je suis vingt ans vieux).',
      'Pour demander l’âge : Wie alt bist du? (Quel âge as-tu ?). Au vouvoiement : Wie alt sind Sie?',
    ],
    examples: [
      { de: 'Mein Bruder ist acht Jahre alt.', fr: 'Mon frère a huit ans.' },
      { de: 'Wie alt sind Sie?', fr: 'Quel âge avez-vous ?' },
      { de: 'Sie ist zwölf Jahre alt.', fr: 'Elle a douze ans.' },
    ],
    quiz: [
      { prompt: 'Comment dit-on « J’ai vingt ans » ?', options: ['Ich bin zwanzig Jahre alt.', 'Ich habe zwanzig Jahre.', 'Ich habe zwanzig Jahre alt.', 'Ich bin zwanzig alt Jahre.'], explain: 'En allemand, on utilise sein (être) : Ich bin … Jahre alt.' },
      { prompt: 'Quel verbe utilise-t-on pour dire son âge en allemand ?', options: ['sein (être)', 'haben (avoir)', 'machen (faire)', 'gehen (aller)'], explain: 'On « est » âgé : Ich bin zwanzig Jahre alt.' },
    ],
  },

  'wie-geht-es': {
    id: 'wie-geht-es',
    title: 'Demander comment ça va',
    category: 'grammaire',
    skill: 'expressions',
    summary: 'Wie geht es dir? = Comment vas-tu ?',
    explanation: [
      '« Wie geht es dir? » signifie « Comment vas-tu ? » (on tutoie). Au vouvoiement : « Wie geht es Ihnen? ».',
      'Pour répondre : Mir geht es gut (je vais bien) ou Es geht (ça va, couci-couça).',
      '« Guten Morgen » = bonjour le matin, « Guten Tag » = bonjour dans la journée, « Guten Abend » = bonsoir.',
    ],
    examples: [
      { de: 'Mir geht es gut, danke.', fr: 'Je vais bien, merci.' },
      { de: 'Wie geht es Ihnen?', fr: 'Comment allez-vous ?' },
      { de: 'Guten Abend!', fr: 'Bonsoir !' },
    ],
    quiz: [
      { prompt: 'Comment répondre « Je vais bien » ?', options: ['Mir geht es gut.', 'Ich gehe gut.', 'Ich bin gehen gut.', 'Es geht mir Morgen.'], explain: 'On dit : Mir geht es gut.' },
      { prompt: 'Quand dit-on « Guten Morgen » ?', options: ['Le matin', 'Le soir', 'Pour dire au revoir', 'La nuit'], explain: 'Guten Morgen = bonjour le matin.' },
    ],
  },
};

export function getGrammar(id) {
  return GRAMMAR[id];
}
