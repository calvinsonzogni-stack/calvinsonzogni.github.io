/**
 * Niveaux du Cadre européen (CECRL).
 * Un niveau devient accessible dès qu'il possède du contenu : il suffit
 * d'ajouter ses phrases dans `data/sentences/` et de passer `available` à true.
 */
export const LEVELS = [
  { id: 'A1', label: 'A1', name: 'Débutant', available: true },
  { id: 'A2', label: 'A2', name: 'Élémentaire', available: false },
  { id: 'B1', label: 'B1', name: 'Intermédiaire', available: false },
  { id: 'B2', label: 'B2', name: 'Intermédiaire avancé', available: false },
  { id: 'C1', label: 'C1', name: 'Avancé', available: false },
];

export const DEFAULT_LEVEL = 'A1';

export function getLevel(id) {
  return LEVELS.find((level) => level.id === id) ?? LEVELS[0];
}
