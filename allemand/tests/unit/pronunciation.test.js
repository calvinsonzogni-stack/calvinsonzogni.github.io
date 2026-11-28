/**
 * Prononciation écrite : chaque mot allemand affiché dans l'application
 * doit avoir sa prononciation, sinon la ligne n'apparaîtrait pas.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { getSentences, GRAMMAR, VERBS, LEXICON, displayGerman } from '../../data/index.js';
import { PRONUNCIATION } from '../../data/pronunciation.js';
import { pronounce, missingWords } from '../../js/core/pronunciation.js';

const displayedTexts = [
  ...getSentences('A1').map((s) => s.de),
  ...Object.values(GRAMMAR).flatMap((g) => g.examples.map((e) => e.de)),
  ...Object.values(VERBS).flatMap((v) => v.examples.map((e) => e.de)),
  ...LEXICON.map((w) => displayGerman(w, { withPlural: true })),
];

test('chaque texte allemand affiché a une prononciation complète', () => {
  const missing = [...new Set(displayedTexts.flatMap(missingWords))];
  assert.deepEqual(missing, [], `mots sans prononciation : ${missing.join(', ')}`);
  for (const text of displayedTexts) assert.ok(pronounce(text), text);
});

test('le dictionnaire est propre : clés en minuscules, une seule syllabe accentuée', () => {
  for (const [word, figure] of Object.entries(PRONUNCIATION)) {
    assert.equal(word, word.toLowerCase(), word);
    assert.match(figure, /^[a-zàâçèéêëîïôûüœ’A-ZÀÂÈÉÊËÎÏÔÛÜŒ-]+$/u, `${word} : caractères inattendus`);
    const syllables = figure.split('-');
    const stressed = syllables.filter((syllable) => syllable === syllable.toUpperCase() && /\p{L}/u.test(syllable));
    if (syllables.length > 1) assert.equal(stressed.length, 1, `${word} : une syllabe accentuée attendue`);
    else assert.equal(figure, figure.toLowerCase(), `${word} : un mot d'une syllabe reste en minuscules`);
  }
});

test('assemblage d’une phrase, ponctuation conservée', () => {
  assert.equal(pronounce('Ich gehe morgen zur Arbeit.'), 'ich’ GUÉ-e MOR-guenn tsour AR-baït');
  assert.equal(pronounce('Guten Morgen, wie geht es dir?'), 'GOU-tenn MOR-guenn, vi guét èss dir ?');
  assert.equal(pronounce('das Kind, die Kinder'), 'dass kinnt, di KINN-da');
  assert.equal(pronounce('Ich spreche Klingonisch.'), null, 'mot inconnu : rien n’est affiché');
});
