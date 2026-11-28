/**
 * Configuration publique de l'application. AUCUN SECRET ICI : ce fichier est
 * envoyé à tous les navigateurs. La clé API se trouve uniquement sur le serveur.
 *
 * API_BASE_URL : adresse du serveur de conversation.
 *   ''  (vide)   même adresse que l'application — c'est le cas avec `npm start`
 *                et avec le Worker Cloudflare, qui servent l'app et l'API ensemble.
 *   'https://sprich-mit-deutschland.ton-compte.workers.dev'
 *                si l'application est hébergée ailleurs (GitHub Pages…). Penser
 *                alors à autoriser ce site côté serveur (ALLOWED_ORIGINS).
 *
 * L'adresse peut aussi être changée par chaque utilisateur dans Paramètres.
 */
export const API_BASE_URL = '';

export const APP_NAME = 'Sprich mit Deutschland';
