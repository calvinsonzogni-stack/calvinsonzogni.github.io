/**
 * Prononciation « à la française » des mots allemands.
 *
 * Elle est écrite pour un francophone débutant, avec les sons du français :
 * - la syllabe accentuée est en MAJUSCULES (AR-baït) ;
 * - les syllabes sont séparées par des tirets ;
 * - « nn » / « mm » évitent les sons nasaux du français (inn, ènn : jamais « in », « en ») ;
 * - quelques notations pour les sons qui n'existent pas en français (voir LEGEND).
 *
 * La prononciation d'une phrase est assemblée mot à mot (js/core/pronunciation.js).
 * Un test vérifie que chaque mot allemand affiché dans l'application figure ici.
 */

export const LEGEND = [
  { symbol: 'MAJUSCULES', text: 'la syllabe à accentuer' },
  { symbol: 'ch', text: 'comme dans « chat »' },
  { symbol: 'ch’', text: '« ch » très doux et soufflé, comme un chat qui feule doucement (ich, nicht)' },
  { symbol: 'kh', text: 'son raclé au fond de la gorge, comme la jota espagnole (acht, Buch)' },
  { symbol: 'h', text: 'toujours prononcé : on souffle (Haus, haben)' },
  { symbol: 'r', text: 'en fin de mot, très léger, presque muet (der, wir)' },
  { symbol: 'u / eu', text: 'comme en français : « ü » = u, « ö » = eu' },
  { symbol: 'nn / mm', text: 'jamais nasal : « inn » se dit « i-n », pas « in »' },
];

export const PRONUNCIATION = {
  // — Pronoms et petits mots
  ich: 'ich’', du: 'dou', er: 'èr', es: 'èss', sie: 'zi', wir: 'vir', ihr: 'ir',
  mir: 'mir', dir: 'dir', ihnen: 'I-nenn',
  der: 'dèr', die: 'di', das: 'dass', den: 'dén', dem: 'dém',
  ein: 'aïnn', eine: 'AÏ-ne', einen: 'AÏ-nenn', einem: 'AÏ-nemm',
  kein: 'kaïnn', keine: 'KAÏ-ne', keinen: 'KAÏ-nenn',
  mein: 'maïnn', meine: 'MAÏ-ne', dein: 'daïnn',
  und: 'ount', nicht: 'nich’t', sehr: 'zér', viel: 'fil', hier: 'hir', bitte: 'BI-te', danke: 'DANN-ke',
  aus: 'aous', in: 'inn', im: 'imm', mit: 'mit', zu: 'tsou', zum: 'tsoumm', zur: 'tsour',
  um: 'oumm', am: 'amm', nach: 'nakh', auf: 'aouf',
  wo: 'vo', was: 'vass', wie: 'vi', wann: 'vann', woher: 'vo-HÈR',

  // — Noms
  abend: 'A-bennt', alkohol: 'AL-ko-hol', apfel: 'AP-fel', arbeit: 'AR-baït', auto: 'AOU-to',
  baby: 'BÉ-bi', bahnhof: 'BANN-hof', bisschen: 'BIS-ch’enn', brot: 'brot', bruder: 'BROU-da',
  buch: 'boukh', bus: 'bouss', deutsch: 'doïtch', fisch: 'fich', fußball: 'FOUSS-bal',
  französisch: 'frann-TSEU-zich', garten: 'GAR-tenn', gitarre: 'gui-TA-re', hause: 'HAOU-ze',
  jahr: 'yar', jahre: 'YA-re', kaffee: 'KA-fé', kind: 'kinnt', kinder: 'KINN-da',
  krankenhaus: 'KRANN-kenn-haous', lehrerin: 'LÉ-re-rinn', morgen: 'MOR-guenn', schule: 'CHOU-le',
  schwester: 'CHVÈS-ta', sport: 'chport', stadt: 'chtatt', supermarkt: 'ZOU-pa-markt', tag: 'tak',
  tee: 'té', uhr: 'our', vater: 'FA-ta', wasser: 'VA-sa', wetter: 'VÈ-ta',
  wochenende: 'VO-khenn-ènn-de', zeit: 'tsaït', zug: 'tsouk',

  // — Noms propres
  anna: 'A-na', berlin: 'bèr-LINN', deutschland: 'DOÏTCH-lannt', frankreich: 'FRANNK-raïch’',
  lukas: 'LOU-kass', paris: 'pa-RISS', paul: 'paoul',

  // — Adjectifs, adverbes, nombres
  alt: 'alt', früh: 'fru', gern: 'guèrn', gut: 'gout', guten: 'GOU-tenn', heute: 'HOÏ-te',
  jeden: 'YÉ-denn', nett: 'nètt', schön: 'cheun', zusammen: 'tsou-ZA-menn',
  acht: 'akht', sieben: 'ZI-benn', zwölf: 'tsveulf', zwanzig: 'TSVANN-tsich’',

  // — Verbes (infinitifs et formes conjuguées utilisées)
  sein: 'zaïnn', bin: 'binn', bist: 'bist', ist: 'ist', sind: 'zinnt',
  haben: 'HA-benn', habe: 'HA-be', hast: 'hast', hat: 'hat',
  gehen: 'GUÉ-enn', gehe: 'GUÉ-e', gehst: 'guést', geht: 'guét',
  kommen: 'KO-menn', komme: 'KO-me', kommst: 'kommst', kommt: 'kommt',
  wohnen: 'VO-nenn', wohne: 'VO-ne', wohnst: 'vonnst', wohnt: 'vonnt',
  heißen: 'HAÏ-senn', heiße: 'HAÏ-se', heißt: 'haïst',
  trinken: 'TRINN-kenn', trinke: 'TRINN-ke', trinkst: 'trinnkst', trinkt: 'trinnkt',
  essen: 'È-senn', esse: 'È-se', isst: 'ist',
  sprechen: 'CHPRÈ-ch’enn', spreche: 'CHPRÈ-ch’e', sprichst: 'chprich’st', spricht: 'chprich’t',
  fahren: 'FA-renn', fahre: 'FA-re', fährst: 'fèrst', fährt: 'fèrt',
  arbeiten: 'AR-baï-tenn', arbeite: 'AR-baï-te', arbeitest: 'AR-baï-test', arbeitet: 'AR-baï-tet',
  lernen: 'LÈR-nenn', lerne: 'LÈR-ne', lernst: 'lèrnst', lernt: 'lèrnt',
  spielen: 'CHPI-lenn', spiele: 'CHPI-le', spielst: 'chpilst', spielt: 'chpilt',
  kaufen: 'KAOU-fenn', kaufe: 'KAOU-fe', kaufst: 'kaoufst', kauft: 'kaouft',
  möchten: 'MEUCH’-tenn', möchte: 'MEUCH’-te', möchtest: 'MEUCH’-test',
  aufstehen: 'AOUF-chté-enn', stehen: 'CHTÉ-enn', stehe: 'CHTÉ-e', stehst: 'chtést', steht: 'chtét',
  lesen: 'LÉ-zenn', lese: 'LÉ-ze', liest: 'list',
  machen: 'MA-khenn', mache: 'MA-khe', machst: 'makhst', macht: 'makht',
  schlafen: 'CHLA-fenn', schlafe: 'CHLA-fe', schläfst: 'chlèfst', schläft: 'chlèft',
  nehmen: 'NÉ-menn', nehme: 'NÉ-me', nimmst: 'nimmst', nimmt: 'nimmt',
};
