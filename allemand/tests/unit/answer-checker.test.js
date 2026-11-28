import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeFrench, normalizeGerman, typoDistance, numberToFrenchWords } from '../../js/core/text.js';
import { checkTranslation, buildDiff } from '../../js/core/answer-checker.js';
import { getSentence } from '../../data/index.js';

const gehen = getSentence('a1-01');

test('normalisation : majuscules, accents, ponctuation, apostrophes, espaces', () => {
  assert.equal(normalizeFrench('  Je vais au TRAVAIL.  '), 'je vais au travail');
  assert.equal(normalizeFrench('Où habites-tu ?'), 'ou habites tu');
  assert.equal(normalizeFrench('J’ai une sœur'), normalizeFrench("J'ai une soeur"));
  assert.equal(normalizeFrench('Aujourd`hui,   il fait beau !'), 'aujourd hui il fait beau');
  assert.equal(normalizeFrench('Je me lève à 7h'), 'je me leve a sept heures');
  assert.equal(normalizeFrench('à 7 h 00'), 'a sept heures');
  assert.equal(normalizeFrench("J'ai 20 ans"), 'j ai vingt ans');
  assert.equal(normalizeFrench('svp'), 's il vous plait');
});

test('nombres en lettres', () => {
  assert.equal(numberToFrenchWords(7), 'sept');
  assert.equal(numberToFrenchWords(21), 'vingt et un');
  assert.equal(numberToFrenchWords(35), 'trente cinq');
});

test('normalisation allemande : trémas et ß', () => {
  assert.equal(normalizeGerman('Fährst'), 'faehrst');
  assert.equal(normalizeGerman('faehrst'), 'faehrst');
  assert.equal(normalizeGerman('heißt'), 'heisst');
});

test('distance de frappe : une inversion compte pour une faute', () => {
  assert.equal(typoDistance('travial', 'travail'), 1);
  assert.equal(typoDistance('demian', 'demain'), 1);
});

test('réponse correcte, avec ou sans point final', () => {
  assert.equal(checkTranslation(gehen, 'Je vais au travail demain.').verdict, 'correct');
  assert.equal(checkTranslation(gehen, 'je vais demain au travail').verdict, 'correct');
  assert.equal(checkTranslation(gehen, 'Demain je vais au travail').verdict, 'correct');
});

test('réponse vide', () => {
  assert.equal(checkTranslation(gehen, '   ').verdict, 'empty');
});

test('faute de frappe : presque correct', () => {
  const result = checkTranslation(gehen, 'Je vais au travial demain');
  assert.equal(result.verdict, 'almost');
  assert.ok(result.hasTypo);
});

test('« à travail » au lieu de « au travail » : incorrect, avec le bon segment à retenir', () => {
  const result = checkTranslation(gehen, 'Je vais demain à travail');
  assert.equal(result.verdict, 'incorrect');
  const missing = result.chunks.filter((c) => c.status === 'missing');
  assert.deepEqual(missing.map((c) => c.de), ['zur Arbeit']);
  assert.equal(result.expected, 'Je vais demain au travail.');
});

test('formulation différente mais juste sur l’essentiel : presque correct', () => {
  const lesen = getSentence('a1-28');
  assert.equal(checkTranslation(lesen, 'Ce soir, je lis un livre').verdict, 'almost');
});

test('négation oubliée : incorrect', () => {
  const schlafen = getSentence('a1-34');
  const result = checkTranslation(schlafen, "L'enfant dort");
  assert.equal(result.verdict, 'incorrect');
});

test('négation ajoutée : incorrect, même si les segments sont présents', () => {
  const result = checkTranslation(gehen, 'Je vais pas au travail demain');
  assert.equal(result.verdict, 'incorrect');
  assert.ok(result.polarityMismatch);
});

test('comparaison mot à mot', () => {
  const diff = buildDiff('Je vais demain à travail', 'Je vais demain au travail.');
  const wrong = diff.answer.filter((p) => p.word && !p.ok).map((p) => p.text);
  const missing = diff.expected.filter((p) => p.word && !p.ok).map((p) => p.text);
  assert.deepEqual(wrong, ['à']);
  assert.deepEqual(missing, ['au']);
});
