/**
 * Niveau estimé, indicatif.
 *
 * Chaque message de l'utilisateur reçoit, lors de l'analyse discrète, un niveau
 * CECRL estimé. On en fait une moyenne mobile exponentielle (les messages
 * récents comptent plus) : le niveau évolue donc progressivement, sans sauter
 * d'un palier à l'autre sur un seul bon ou mauvais message.
 */

const SCALE = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const MIN_SAMPLES = 6;
const SMOOTHING = 0.15;
/**
 * La moyenne lissée s'approche d'un niveau sans jamais l'atteindre tout à fait :
 * on considère un niveau atteint à 70 % du chemin depuis le précédent. Assez
 * prudent pour ne pas surestimer, sans bloquer quelqu'un qui écrit
 * régulièrement à ce niveau.
 */
const LEVEL_UP_AT = 0.7;

/**
 * @returns {{ level: string|null, next: string|null, progress: number, samples: number, needed: number }}
 *   level    niveau atteint
 *   progress avancement vers le niveau suivant (0 à 1)
 *   needed   messages analysés encore nécessaires avant une première estimation
 */
export function estimateLevel(conversations) {
  const samples = conversations
    .flatMap((conversation) => conversation.analyses)
    .filter((analysis) => analysis.status === 'done' && analysis.result?.estimatedLevel)
    .sort((a, b) => a.at - b.at)
    .map((analysis) => SCALE.indexOf(analysis.result.estimatedLevel))
    .filter((index) => index >= 0);

  if (samples.length < MIN_SAMPLES) {
    return { level: null, next: null, progress: 0, samples: samples.length, needed: MIN_SAMPLES - samples.length };
  }

  // Point de départ : la moyenne des premiers messages, plus stable qu'un seul.
  let value = samples.slice(0, MIN_SAMPLES).reduce((sum, index) => sum + index, 0) / MIN_SAMPLES;
  for (const index of samples.slice(MIN_SAMPLES)) value += SMOOTHING * (index - value);

  const shifted = value + (1 - LEVEL_UP_AT);
  const index = Math.min(Math.floor(shifted), SCALE.length - 1);
  const atTop = index === SCALE.length - 1;
  return {
    level: SCALE[index],
    next: atTop ? null : SCALE[index + 1],
    progress: atTop ? 1 : Math.min(Math.max(shifted - index, 0), 1),
    samples: samples.length,
    needed: 0,
  };
}
