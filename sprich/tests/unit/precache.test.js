/**
 * Mode hors ligne : la liste du service worker doit contenir tous les fichiers
 * de l'application (et seulement des fichiers qui existent).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FOLDERS = ['styles', 'js', 'data', 'shared', 'assets'];

async function listFiles(folder) {
  const entries = await readdir(join(ROOT, folder), { withFileTypes: true, recursive: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => `./${relative(ROOT, join(entry.parentPath ?? entry.path, entry.name)).split('\\').join('/')}`);
}

async function precacheList() {
  const source = await readFile(join(ROOT, 'sw.js'), 'utf8');
  const block = source.match(/const PRECACHE = \[([\s\S]*?)\];/)[1];
  return [...block.matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

test('chaque fichier de l’application est mis en cache pour le mode hors ligne', async () => {
  const precache = new Set(await precacheList());
  const files = (await Promise.all(FOLDERS.map(listFiles))).flat();
  const missing = files.filter((file) => !precache.has(file));
  assert.deepEqual(missing, [], `À ajouter dans sw.js (PRECACHE) : ${missing.join(', ')}`);
});

test('la liste du service worker ne référence que des fichiers existants', async () => {
  const missing = (await precacheList()).filter((file) => file !== './' && !existsSync(join(ROOT, file)));
  assert.deepEqual(missing, []);
});

test('aucun secret dans les fichiers envoyés au navigateur', async () => {
  const files = (await Promise.all(FOLDERS.map(listFiles))).flat().filter((file) => file.endsWith('.js'));
  for (const file of files) {
    const source = await readFile(join(ROOT, file), 'utf8');
    assert.doesNotMatch(source, /sk-ant-[a-z0-9]/i, `${file} contient ce qui ressemble à une clé API`);
    assert.doesNotMatch(source, /@anthropic-ai\/sdk|ANTHROPIC_API_KEY/, `${file} ne doit pas appeler l’API Anthropic directement`);
  }
});
