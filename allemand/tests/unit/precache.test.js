/**
 * Le service worker doit mettre en cache TOUS les fichiers de l'application,
 * sinon le mode hors ligne casse dès qu'un fichier est ajouté.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SHIPPED = ['js', 'data', 'styles', 'assets'];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  }));
  return files.flat();
}

test('la liste de pré-cache du service worker correspond aux fichiers livrés', async () => {
  const source = await readFile(join(ROOT, 'sw.js'), 'utf8');
  const listed = new Set([...source.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]));

  const shipped = (await Promise.all(SHIPPED.map((dir) => walk(join(ROOT, dir)))))
    .flat()
    .map((file) => relative(ROOT, file).split('\\').join('/'))
    .filter((file) => !file.endsWith('.md') && !file.startsWith('assets/icons/source'));

  const missing = shipped.filter((file) => !listed.has(file));
  const stale = [...listed].filter((file) => !['index.html', 'manifest.webmanifest'].includes(file)
    && !shipped.includes(file));

  assert.deepEqual(missing, [], 'fichiers absents du pré-cache');
  assert.deepEqual(stale, [], 'fichiers listés mais inexistants');
});
