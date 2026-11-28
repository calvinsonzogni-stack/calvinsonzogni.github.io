/**
 * Intégrité du contenu pédagogique : chaque référence doit exister,
 * et chaque traduction acceptée doit être reconnue comme correcte.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, getSentences, getWord, getVerb, getGrammar, GRAMMAR, VERBS, LEXICON, THEMES, PERSONS, SKILLS,
  LIBRARY_CATEGORIES,
} from '../../data/index.js';
import { checkTranslation, matchChunk } from '../../js/core/answer-checker.js';
import { normalizeFrench } from '../../js/core/text.js';

const sentences = LEVELS.filter((l) => l.available).flatMap((l) => getSentences(l.id));

test('chaque niveau disponible contient des sessions complètes', () => {
  for (const level of LEVELS.filter((l) => l.available)) {
    const count = getSentences(level.id).length;
    assert.ok(count >= 5, `${level.id} doit avoir au moins 5 phrases`);
  }
});

test('les identifiants de phrases sont uniques', () => {
  const ids = sentences.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('les identifiants du lexique sont uniques et les thèmes existent', () => {
  const ids = LEXICON.map((w) => w.id);
  assert.equal(new Set(ids).size, ids.length);
  const themes = new Set(THEMES.map((t) => t.id));
  for (const word of LEXICON) {
    assert.ok(themes.has(word.theme), `thème inconnu pour ${word.id}`);
    if (word.type === 'nom') assert.ok(['m', 'f', 'n'].includes(word.gender), `genre manquant : ${word.id}`);
    if (word.verb) assert.ok(getVerb(word.verb), `verbe inconnu : ${word.verb}`);
  }
});

test('chaque phrase référence des données existantes', () => {
  for (const s of sentences) {
    for (const id of s.words) assert.ok(getWord(id), `${s.id} : mot inconnu ${id}`);
    for (const id of s.grammar) assert.ok(getGrammar(id), `${s.id} : grammaire inconnue ${id}`);
    for (const v of s.verbs) {
      assert.ok(getVerb(v.id), `${s.id} : verbe inconnu ${v.id}`);
      assert.ok(v.person === null || (v.person >= 0 && v.person < PERSONS.length), `${s.id} : personne invalide`);
    }
    assert.ok(s.chunks.length > 0, `${s.id} : aucun segment clé`);
    for (const chunk of s.chunks) {
      for (const concept of chunk.concepts) {
        const [kind, id] = concept.split(':');
        const exists = { word: getWord, verb: getVerb, grammar: getGrammar }[kind]?.(id);
        assert.ok(exists, `${s.id} : notion inconnue ${concept}`);
      }
    }
  }
});

test('chaque traduction acceptée est corrigée comme « correcte »', () => {
  for (const s of sentences) {
    for (const translation of [s.fr, ...s.accepted]) {
      const result = checkTranslation(s, translation);
      const missing = result.chunks.filter((c) => c.status !== 'exact').map((c) => c.de);
      assert.equal(result.verdict, 'correct', `${s.id} : « ${translation} »`);
      assert.deepEqual(missing, [], `${s.id} : « ${translation} » ne contient pas ${missing.join(', ')}`);
    }
  }
});

test('les segments clés sont tous présents dans la traduction de référence', () => {
  for (const s of sentences) {
    const normalized = normalizeFrench(s.fr);
    for (const chunk of s.chunks) {
      assert.equal(matchChunk(normalized, chunk), 'exact', `${s.id} : segment « ${chunk.de} »`);
    }
  }
});

test('les tables de conjugaison sont complètes et les phrases à trous valides', () => {
  for (const verb of Object.values(VERBS)) {
    assert.equal(verb.present.length, 6, `${verb.id} : 6 formes attendues`);
    assert.ok(verb.examples.length >= 2, `${verb.id} : exemples manquants`);
    assert.equal(verb.quiz.frame.split('___').length, 2, `${verb.id} : un seul trou attendu`);
    assert.ok(/\{[Ss]\}/.test(verb.quiz.frame), `${verb.id} : sujet manquant dans la phrase à trous`);
    for (const p of verb.quiz.persons) assert.ok(PERSONS.some((x) => x.id === p), `${verb.id} : personne ${p}`);
  }
});

test('les questions de grammaire ont des options distinctes', () => {
  const categories = new Set(LIBRARY_CATEGORIES.map((c) => c.id));
  for (const point of Object.values(GRAMMAR)) {
    assert.ok(categories.has(point.category), `${point.id} : rubrique inconnue`);
    assert.ok(SKILLS[point.skill], `${point.id} : compétence inconnue`);
    assert.ok(point.quiz.length >= 2, `${point.id} : au moins 2 questions`);
    for (const item of point.quiz) {
      assert.ok(item.options.length >= 2, `${point.id} : options manquantes`);
      assert.equal(new Set(item.options).size, item.options.length, `${point.id} : options en double`);
      assert.ok(item.explain, `${point.id} : explication manquante`);
    }
  }
});
