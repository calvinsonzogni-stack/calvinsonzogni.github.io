/**
 * Choix d'une rencontre : situation au hasard, et mode « Rencontre aléatoire »
 * (personne, ville, contexte et niveau tirés au sort).
 */
import { CHARACTERS, getScenario, isLevelInRange, LEVEL_IDS } from '../../data/index.js';

function pick(items, random) {
  return items[Math.floor(random() * items.length) % items.length];
}

function weightedPick(items, weight, random) {
  const total = items.reduce((sum, item) => sum + weight(item), 0);
  let threshold = random() * total;
  for (const item of items) {
    threshold -= weight(item);
    if (threshold < 0) return item;
  }
  return items[items.length - 1];
}

export function pickSituation(scenarioId, random = Math.random) {
  return pick(getScenario(scenarioId).situations, random);
}

/** Un scénario au hasard parmi ceux du personnage. */
export function pickScenarioFor(character, random = Math.random) {
  return getScenario(pick(character.scenarios, random));
}

/**
 * Rencontre aléatoire. Les personnes dont le niveau recommandé correspond à
 * celui de l'utilisateur sortent trois fois plus souvent. Une fois sur quatre,
 * la conversation se fait un cran au-dessus (si la personne s'y prête), pour
 * un petit défi.
 */
export function pickEncounter({ level, random = Math.random, characters = CHARACTERS }) {
  const character = weightedPick(characters, (candidate) => (isLevelInRange(level, candidate.levelRange) ? 3 : 1), random);
  const scenario = pickScenarioFor(character, random);
  const situation = pick(scenario.situations, random);
  const harder = LEVEL_IDS[LEVEL_IDS.indexOf(level) + 1];
  const challenge = harder && isLevelInRange(harder, character.levelRange) && random() < 0.25;
  return {
    characterId: character.id,
    scenarioId: scenario.id,
    situationId: situation.id,
    level: challenge ? harder : level,
  };
}
