/**
 * Démo locale SANS clé API : l'application complète avec un faux modèle aux
 * réponses scriptées (voir fake-claude.js). Utile pour découvrir l'interface
 * ou travailler sur le design. Pour de vraies conversations : `npm start`.
 *
 *   node tests/e2e/demo-server.mjs [port]
 */
import { startServer } from '../../server/node.mjs';
import { createFakeClaude } from './fake-claude.js';

const port = Number(process.argv[2] ?? 4321);
await startServer({ port, env: {}, claude: createFakeClaude() });
console.log(`Démo (faux modèle) : http://localhost:${port}/`);
