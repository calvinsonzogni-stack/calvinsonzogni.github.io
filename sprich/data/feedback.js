/**
 * Vocabulaire de l'analyse invisible : catégories d'erreurs et importance.
 *
 * Les identifiants sont partagés avec le serveur (schéma de réponse du modèle) :
 * en ajouter un ici suffit, le schéma et l'interface suivent.
 */

export const ERROR_CATEGORIES = [
  { id: 'article', label: 'Articles et genre' },
  { id: 'case', label: 'Déclinaisons' },
  { id: 'conjugation', label: 'Conjugaison' },
  { id: 'auxiliary', label: 'Parfait : haben ou sein' },
  { id: 'word_order', label: 'Ordre des mots' },
  { id: 'preposition', label: 'Prépositions' },
  { id: 'vocabulary', label: 'Choix du mot' },
  { id: 'spelling', label: 'Orthographe' },
  { id: 'register', label: 'Tutoiement ou vouvoiement' },
  { id: 'phrasing', label: 'Tournure plus naturelle' },
  { id: 'other_language', label: 'Comment le dire en allemand' },
];

export const ERROR_CATEGORY_IDS = ERROR_CATEGORIES.map((category) => category.id);

/**
 * high   : gêne la compréhension ou erreur de base très visible
 * medium : vraie faute de grammaire ou de vocabulaire
 * low    : détail ou simple question de style
 */
export const IMPORTANCE_LEVELS = ['high', 'medium', 'low'];

export const VOCABULARY_TYPES = ['word', 'expression'];

/** Niveaux qu'un message de l'apprenant peut refléter (C1 : au-delà du B2 proposé). */
export const ESTIMATED_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'unknown'];

export function categoryLabel(id) {
  return ERROR_CATEGORIES.find((category) => category.id === id)?.label ?? 'Autre';
}
