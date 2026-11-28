/**
 * Cohérence du contenu : chaque personnage et chaque scénario est complet,
 * et toutes les références (niveaux, scénarios, variables) existent.
 * Ajouter un personnage incomplet fait échouer ces tests avec un message clair.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, SCENARIOS, LEVEL_IDS, getCharacter, fillTemplate, charactersForScenario, levelIndex } from '../../data/index.js';

const TEXT_FIELDS = ['id', 'name', 'city', 'occupation', 'tagline', 'description'];
const PERSONA_TEXT = ['background', 'personality', 'speakingStyle', 'register'];
const PERSONA_LISTS = ['currentLife', 'expressions', 'likes', 'dislikes'];
const TEMPLATE_VARIABLES = new Set(['name', 'city', 'home', 'workplace']);

test('les identifiants de personnages sont uniques et en minuscules', () => {
  const ids = CHARACTERS.map((character) => character.id);
  assert.equal(new Set(ids).size, ids.length);
  ids.forEach((id) => assert.match(id, /^[a-z0-9-]+$/, id));
});

for (const character of CHARACTERS) {
  test(`personnage complet : ${character.name}`, () => {
    TEXT_FIELDS.forEach((field) => assert.ok(character[field]?.trim(), `${character.id}.${field} manquant`));
    assert.ok(Number.isInteger(character.age) && character.age >= 18, `${character.id}.age : adulte uniquement`);
    assert.ok(['f', 'm'].includes(character.gender), `${character.id}.gender`);
    assert.ok(character.traits.length >= 2 && character.interests.length >= 2, `${character.id} : traits et centres d’intérêt`);

    const [min, max] = character.levelRange;
    assert.ok(LEVEL_IDS.includes(min) && LEVEL_IDS.includes(max), `${character.id}.levelRange`);
    assert.ok(levelIndex(min) <= levelIndex(max), `${character.id}.levelRange dans l’ordre`);

    assert.equal(character.avatar.gradient.length, 2);
    character.avatar.gradient.forEach((color) => assert.match(color, /^#[0-9a-f]{6}$/i));

    PERSONA_TEXT.forEach((field) => assert.ok(character.persona[field]?.trim(), `${character.id}.persona.${field} manquant`));
    PERSONA_LISTS.forEach((field) => assert.ok(character.persona[field]?.length >= 2, `${character.id}.persona.${field} : au moins 2 éléments`));
    assert.ok(['du', 'Sie'].includes(character.persona.register));

    assert.ok(character.scenarios.length >= 3, `${character.id} : au moins 3 scénarios`);
    for (const scenarioId of character.scenarios) {
      assert.ok(SCENARIOS.some((scenario) => scenario.id === scenarioId), `${character.id} : scénario inconnu ${scenarioId}`);
    }
    if (character.scenarios.includes('flatshare')) assert.ok(character.persona.home, `${character.id} : persona.home requis pour « flatshare »`);
    if (character.scenarios.includes('work')) assert.ok(character.persona.workplace, `${character.id} : persona.workplace requis pour « work »`);
    if (character.age >= 40) assert.ok(!character.scenarios.includes('flirt'), `${character.id} : pas de scénario « flirt »`);
  });
}

test('les scénarios du cahier des charges sont tous présents', () => {
  const ids = SCENARIOS.map((scenario) => scenario.id);
  assert.deepEqual(ids, ['cafe', 'bar', 'party', 'supermarket', 'train', 'work', 'flatshare', 'street', 'flirt']);
});

for (const scenario of SCENARIOS) {
  test(`scénario complet : ${scenario.title}`, () => {
    ['id', 'emoji', 'title', 'summary'].forEach((field) => assert.ok(scenario[field]?.trim(), `${scenario.id}.${field}`));
    assert.ok(scenario.situations.length >= 2, `${scenario.id} : au moins 2 situations`);
    assert.equal(new Set(scenario.situations.map((situation) => situation.id)).size, scenario.situations.length);
    assert.ok(charactersForScenario(scenario.id).length >= 1, `${scenario.id} : personne ne peut y être rencontré`);
    for (const situation of scenario.situations) {
      for (const text of [situation.scene, situation.prompt]) {
        assert.ok(text?.trim(), `${scenario.id}/${situation.id} : texte vide`);
        for (const [, variable] of text.matchAll(/\{(\w+)\}/g)) {
          assert.ok(TEMPLATE_VARIABLES.has(variable), `${scenario.id}/${situation.id} : variable inconnue {${variable}}`);
        }
      }
    }
  });
}

test('les variables des scènes sont remplacées pour chaque personnage compatible', () => {
  for (const scenario of SCENARIOS) {
    for (const character of charactersForScenario(scenario.id)) {
      for (const situation of scenario.situations) {
        const filled = fillTemplate(`${situation.scene} ${situation.prompt}`, character);
        assert.doesNotMatch(filled, /\{\w+\}/, `${scenario.id}/${situation.id} avec ${character.id}`);
      }
    }
  }
});

test('les quatre personnages du cahier des charges existent', () => {
  for (const [id, city, age] of [['anna', 'Heidelberg', 22], ['lena', 'München', 21], ['mia', 'Berlin', 23], ['sophie', 'Köln', 24]]) {
    const character = getCharacter(id);
    assert.equal(character?.city, city);
    assert.equal(character?.age, age);
  }
});
