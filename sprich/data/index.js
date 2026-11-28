/**
 * Point d'accès unique au contenu, utilisé par l'interface ET par le serveur.
 */
import { CHARACTERS } from './characters.js';
import { SCENARIOS } from './scenarios.js';

export { CHARACTERS } from './characters.js';
export { SCENARIOS } from './scenarios.js';
export * from './levels.js';
export * from './feedback.js';

const charactersById = new Map(CHARACTERS.map((character) => [character.id, character]));
const scenariosById = new Map(SCENARIOS.map((scenario) => [scenario.id, scenario]));

export function getCharacter(id) {
  return charactersById.get(id) ?? null;
}

export function getScenario(id) {
  return scenariosById.get(id) ?? null;
}

export function getSituation(scenarioId, situationId) {
  return getScenario(scenarioId)?.situations.find((situation) => situation.id === situationId) ?? null;
}

export function charactersForScenario(scenarioId) {
  return CHARACTERS.filter((character) => character.scenarios.includes(scenarioId));
}

export function scenariosForCharacter(characterId) {
  const character = getCharacter(characterId);
  return character ? SCENARIOS.filter((scenario) => character.scenarios.includes(scenario.id)) : [];
}

/** Remplace {name}, {city}, {home}, {workplace} par les informations du personnage. */
export function fillTemplate(text, character) {
  const values = {
    name: character.name,
    city: character.city,
    home: character.persona.home ?? '',
    workplace: character.persona.workplace ?? '',
  };
  return text.replace(/\{(\w+)\}/g, (match, key) => (key in values ? values[key] : match));
}
