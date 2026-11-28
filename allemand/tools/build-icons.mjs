/**
 * Génère les icônes PNG de l'application à partir de assets/icons/favicon.svg.
 * Usage : node tools/build-icons.mjs (nécessite Playwright et Chromium).
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ICONS = fileURLToPath(new URL('../assets/icons/', import.meta.url));

const svg = await readFile(`${ICONS}favicon.svg`, 'utf8');
// Version « maskable » : fond plein, motif réduit dans la zone de sécurité (80 %).
const maskable = svg
  .replace('<rect width="512" height="512" rx="112" fill="#ffffff"/>', '<rect width="512" height="512" fill="#ffffff"/>')
  .replace('<g clip-path="url(#bubble)">', '<g transform="translate(256 262) scale(0.78) translate(-256 -262)"><g clip-path="url(#bubble)">')
  .replace('</g>\n</svg>', '</g></g>\n</svg>');
// Icône Apple : fond plein (iOS arrondit lui-même les coins).
const apple = maskable.replace('scale(0.78)', 'scale(0.9)');

const targets = [
  { file: 'icon-32.png', size: 32, source: svg },
  { file: 'icon-192.png', size: 192, source: svg },
  { file: 'icon-512.png', size: 512, source: svg },
  { file: 'icon-maskable-512.png', size: 512, source: maskable },
  { file: 'apple-touch-icon.png', size: 180, source: apple },
];

const browser = await chromium.launch();
for (const { file, size, source } of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${source}`);
  await page.screenshot({ path: `${ICONS}${file}`, omitBackground: true });
  await page.close();
  console.log(`✓ ${file}`);
}
await browser.close();
