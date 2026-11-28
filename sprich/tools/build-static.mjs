/**
 * Copie les fichiers publics de l'application dans dist/ (publication Netlify).
 * Seul ce qui est envoyé au navigateur est copié : ni le code serveur, ni les
 * tests, ni les dépendances, ni aucun fichier caché.
 *
 * Usage : npm run build
 */
import { cp, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIST = join(ROOT, 'dist');
export const PUBLIC_ENTRIES = ['index.html', 'manifest.webmanifest', 'sw.js', 'styles', 'js', 'data', 'shared', 'assets'];

await rm(DIST, { recursive: true, force: true });
for (const entry of PUBLIC_ENTRIES) {
  await cp(join(ROOT, entry), join(DIST, entry), { recursive: true, filter: (source) => !source.split(/[\\/]/).pop().startsWith('.') });
}
const { size } = await stat(join(DIST, 'index.html'));
console.log(`✓ dist/ prêt (${PUBLIC_ENTRIES.length} éléments, index.html ${size} o)`);
