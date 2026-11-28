/**
 * Serveur Node : sert l'application ET l'API sur la même adresse.
 *
 *   npm start                 → http://localhost:3000/
 *   PORT=8080 npm start       → autre port
 *
 * La clé API est lue dans la variable d'environnement ANTHROPIC_API_KEY, ou
 * dans un fichier `.env` à la racine du projet (voir .env.example). Ce fichier
 * n'est jamais servi au navigateur ni enregistré dans Git.
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfig } from './config.js';
import { createClaude } from './claude.js';
import { createHandler } from './handler.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MAX_BODY_BYTES = 256 * 1024;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

// Jamais servis : fichiers cachés (.env…), dépendances, code serveur, tests, outils.
const PRIVATE_SEGMENTS = new Set(['node_modules', 'server', 'tests', 'tools']);

function isPrivate(path) {
  return path.split('/').some((segment) => segment.startsWith('.') || PRIVATE_SEGMENTS.has(segment));
}

async function serveStatic(request, response) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    pathname = '/';
  }
  const relative = normalize(pathname).replace(/^([/\\])+/, '').split(sep).join('/');
  if (relative.split('/').includes('..') || isPrivate(relative)) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Introuvable');
    return;
  }
  let file = join(ROOT, relative);
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    response.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Introuvable');
  }
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('too_large'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

async function serveApi(handle, request, response) {
  const url = new URL(request.url, `http://${request.headers.host ?? 'localhost'}`);
  const hasBody = !['GET', 'HEAD', 'OPTIONS'].includes(request.method);
  let body;
  try {
    body = hasBody ? await readBody(request) : undefined;
  } catch {
    response.writeHead(413, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ error: { code: 'invalid_request', message: 'Requête trop volumineuse.' } }));
    return;
  }
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  const webRequest = new Request(url, { method: request.method, headers, body });
  const result = await handle(webRequest, { clientIp: request.socket.remoteAddress ?? null });
  response.writeHead(result.status, Object.fromEntries(result.headers));
  response.end(Buffer.from(await result.arrayBuffer()));
}

/**
 * Démarre le serveur. `claude` peut être remplacé (tests de bout en bout avec
 * un faux modèle) ; par défaut, le vrai client est créé à partir de la configuration.
 */
export function startServer({ port = 3000, env = process.env, claude, logger = console } = {}) {
  const config = readConfig(env);
  const client = claude ?? (config.apiKey ? createClaude(config) : null);
  const handle = createHandler({ config, claude: client, logger });

  const server = createServer((request, response) => {
    const isApi = (request.url ?? '').startsWith('/api/');
    const task = isApi ? serveApi(handle, request, response) : serveStatic(request, response);
    task.catch((error) => {
      logger.error('[server] erreur inattendue', error);
      if (!response.headersSent) response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Erreur interne');
    });
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, config })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.loadEnvFile?.(join(ROOT, '.env'));
  } catch {
    // Pas de fichier .env : on utilise les variables d'environnement existantes.
  }
  const port = Number(process.env.PORT ?? 3000);
  const { config } = await startServer({ port });
  console.log(`\n  Sprich mit Deutschland 🇩🇪  →  http://localhost:${port}/\n`);
  if (!config.apiKey) {
    console.warn('  ⚠  ANTHROPIC_API_KEY n’est pas définie : l’interface s’affiche, mais les conversations');
    console.warn('     ne fonctionneront pas. Copie .env.example en .env et ajoute ta clé.\n');
  } else {
    console.log(`  Modèle : ${config.chatModel} (conversation), ${config.analysisModel} (analyse)\n`);
  }
}
