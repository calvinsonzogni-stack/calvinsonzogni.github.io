/**
 * Schémas JSON imposés aux réponses du modèle (structured outputs).
 * Les listes de valeurs viennent de `data/` : une seule source de vérité.
 */
import { ERROR_CATEGORY_IDS, IMPORTANCE_LEVELS, VOCABULARY_TYPES, ESTIMATED_LEVELS } from '../data/index.js';

const string = { type: 'string' };

function object(properties) {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

export const REPLY_SCHEMA = object({
  messages: {
    type: 'array',
    description: 'One to three chat bubbles, in the order they are sent.',
    items: object({
      de: { type: 'string', description: 'The bubble, in German, exactly as the character writes it.' },
      fr: { type: 'string', description: 'Natural French translation of this bubble.' },
    }),
  },
  leaving: { type: 'boolean', description: 'True only if the character says goodbye and ends the conversation in this reply.' },
});

export const ANALYSIS_SCHEMA = object({
  errors: {
    type: 'array',
    items: object({
      original: string,
      correction: string,
      category: { type: 'string', enum: ERROR_CATEGORY_IDS },
      explanation: string,
      importance: { type: 'string', enum: IMPORTANCE_LEVELS },
    }),
  },
  vocabulary: {
    type: 'array',
    items: object({
      de: string,
      fr: string,
      type: { type: 'string', enum: VOCABULARY_TYPES },
      example: string,
      exampleFr: string,
      forms: { type: 'array', items: string },
    }),
  },
  facts: { type: 'array', items: string },
  estimatedLevel: { type: 'string', enum: ESTIMATED_LEVELS },
});
