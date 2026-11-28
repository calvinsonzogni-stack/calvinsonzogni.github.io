/**
 * Test de bout en bout, dans un vrai navigateur (Chromium via Playwright),
 * avec le vrai serveur et un faux modèle aux réponses scriptées.
 *
 *   Accueil (exemple traduisible) → nouvelle conversation (niveau, lieu, personne)
 *   → message d'ouverture → traduction à la demande → réponse en deux bulles
 *   → changement de niveau → erreur et message clair → départ du personnage
 *   → bilan (expressions, erreurs, mémoire, favoris) → vocabulaire → progression
 *   → liste des conversations → reprise → rechargement (sauvegarde)
 *   → paramètres (thème, traductions automatiques, corrections discrètes)
 *   → rencontre aléatoire → serveur injoignable
 *   → téléphone et tablette (pas de défilement horizontal, saisie toujours visible).
 *
 * Usage : npm run test:e2e   (captures d'écran dans $SCREENSHOTS_DIR ou le dossier temporaire)
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { startServer } from '../../server/node.mjs';
import { createFakeClaude } from './fake-claude.js';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const PORT = 4391;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.env.SCREENSHOTS_DIR ?? join(tmpdir(), 'sprich-e2e');
const THEM = '.msg--them:not([data-typing])';

let step = 0;
function log(message) {
  step += 1;
  console.log(`✓ ${String(step).padStart(2, '0')}  ${message}`);
}

async function shot(page, name, fullPage = false) {
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage });
}

async function noHorizontalScroll(page, label) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 0, `${label} : défilement horizontal de ${overflow}px`);
}

async function unlabelledButtons(page) {
  return page.evaluate(() => [...document.querySelectorAll('button, a[href]')]
    .filter((el) => el.offsetParent !== null)
    .filter((el) => !(el.getAttribute('aria-label') || el.textContent.trim() || el.getAttribute('title')))
    .map((el) => el.outerHTML.slice(0, 120)));
}

async function countThem(page) {
  return page.locator(THEM).count();
}

async function waitThem(page, count) {
  await page.waitForFunction((n) => document.querySelectorAll('.msg--them:not([data-typing])').length >= n, count, { timeout: 15000 });
}

async function send(page, text) {
  await page.fill('.composer__input', text);
  await page.click('[data-send]');
}

/* ——————————————————————————————————————————————————————————————— */

async function desktopJourney(browser, fake) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  // Accueil
  await page.goto(BASE);
  await page.waitForSelector('.hero__title');
  assert.match(await page.locator('.hero__title').textContent(), /Apprends l’allemand\s+en parlant/);
  const example = page.locator('.preview [data-action="translate"]').first();
  assert.equal(await page.locator('.preview .bubble__translation').first().isHidden(), true, 'traduction cachée par défaut');
  await example.click();
  assert.equal(await page.locator('.preview .bubble__translation').first().isVisible(), true);
  assert.match(await example.textContent(), /Masquer/);
  assert.deepEqual(await unlabelledButtons(page), []);
  await shot(page, 'desktop-01-accueil', true);
  log('Accueil : présentation et exemple traduisible');

  // Nouvelle conversation
  await page.click('text=Commencer à parler');
  await page.waitForSelector('.scenario-card');
  assert.equal(await page.locator('.scenario-card').count(), 9);
  await page.click('[data-action="set-level"][data-value="A2"]');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('sprich:v1:settings') ?? '{}').level === 'A2'); // sauvegarde groupée
  await page.click('[data-scenario="cafe"]');
  await page.waitForSelector('dialog[open] [data-person="anna"]');
  await page.waitForTimeout(300);
  await shot(page, 'desktop-02-choix-personne');
  await page.click('dialog [data-person="anna"]');
  await page.waitForURL(/#\/discussion\//);
  log('Nouvelle conversation : niveau, lieu et personne');

  // Ouverture
  await page.waitForSelector('[data-typing]');
  await waitThem(page, 1);
  assert.match(await page.locator(`${THEM} .bubble__text`).first().textContent(), /Bist du neu hier\?/);
  assert.equal(await page.locator('.bubble__translation').first().isHidden(), true, 'jamais de traduction automatique par défaut');
  assert.equal(fake.calls.at(-1).type === 'analyze' || fake.calls.some((call) => call.type === 'reply'), true);
  assert.equal(fake.calls.find((call) => call.type === 'reply').request.level, 'A2');
  log('Le personnage écrit (•••) puis ouvre la conversation');

  // Traduction à la demande
  const translate = page.locator('[data-action="translate"]').first();
  await translate.click();
  assert.match(await page.locator('.bubble__translation').first().textContent(), /première fois/);
  assert.match(await translate.textContent(), /Masquer/);
  await translate.click();
  assert.equal(await page.locator('.bubble__translation').first().isHidden(), true);
  await translate.click();
  log('Traduction : 🇫🇷 Traduire / 🇩🇪 Masquer');

  // Réponse en deux bulles (Entrée pour envoyer)
  await page.fill('.composer__input', 'Ich komme von Frankreich.');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.msg--me');
  assert.equal(await page.inputValue('.composer__input'), '');
  await waitThem(page, 3);
  const texts = await page.locator(`${THEM} .bubble__text`).allTextContents();
  assert.deepEqual(texts.slice(1), ['Oh echt? Cool! Du kommst aus Frankreich?', 'Aus welcher Stadt kommst du?']);
  const lastReply = fake.calls.filter((call) => call.type === 'reply').at(-1).request;
  assert.equal(lastReply.messages.at(-1).text, 'Ich komme von Frankreich.');
  await page.waitForTimeout(500);
  await shot(page, 'desktop-03-discussion');
  log('Réponse naturelle en deux bulles');

  // Niveau changé en cours de conversation
  await page.click('[data-action="level"]');
  await page.click('dialog [data-level="B1"]');
  assert.equal(await page.locator('[data-level-label]').textContent(), 'B1');
  log('Niveau modifiable pendant la conversation');

  // Mémoire : le faux modèle reçoit les faits extraits par l'analyse
  await page.waitForFunction(() => {
    const index = JSON.parse(localStorage.getItem('sprich:v1:conversations'));
    const conversation = JSON.parse(localStorage.getItem(`sprich:v1:conversation:${index.at(-1)}`));
    return conversation.memory.includes('Tu viens de France');
  }, null, { timeout: 10000 });

  // Erreur du service → message clair et bouton « Réessayer »
  await send(page, 'FEHLER bitte');
  await page.waitForSelector('.chat__notice--error');
  assert.match(await page.locator('.chat__notice--error').textContent(), /très demandé/);
  assert.equal(await page.locator('.chat__notice--error [data-action="retry"]').count(), 1);
  await shot(page, 'desktop-04-erreur');
  log('Erreur du service : message clair et « Réessayer »');

  // Départ du personnage → bilan
  await send(page, 'Ich muss los, tschüss!');
  await page.waitForSelector('[data-action="end"]', { timeout: 15000 });
  const replyAfterError = fake.calls.filter((call) => call.type === 'reply').at(-1).request;
  assert.equal(replyAfterError.level, 'B1');
  assert.deepEqual(replyAfterError.memory, ['Tu viens de France']);
  assert.deepEqual(replyAfterError.messages.slice(-2).map((m) => m.text), ['FEHLER bitte', 'Ich muss los, tschüss!']);
  await page.click('[data-action="end"]');
  await page.waitForURL(/#\/bilan\//);
  await page.waitForSelector('.debrief-header');
  await page.waitForFunction(() => !document.querySelector('.spinner'), null, { timeout: 10000 });
  log('Le personnage dit au revoir → « Voir le bilan »');

  // Bilan
  assert.match(await page.locator('.debrief-header__title').textContent(), /Deine Unterhaltung/);
  const learn = await page.locator('.learn-item__de').allTextContents();
  assert.ok(learn.some((text) => text.includes('neu hier')), learn.join(' | '));
  assert.ok(learn.some((text) => text.includes('die Stadt')));
  assert.match(await page.locator('.correction__original').first().textContent(), /von Frankreich/);
  assert.match(await page.locator('.correction__fixed').first().textContent(), /Ich komme aus Frankreich\./);
  assert.match(await page.locator('.correction__explanation').first().textContent(), /aus/);
  assert.match(await page.locator('.facts').textContent(), /Tu viens de France/);
  await page.locator('.learn-item [data-action="favorite"]').first().click();
  await page.waitForSelector('.learn-item [data-action="favorite"][aria-pressed="true"]');
  await shot(page, 'desktop-05-bilan', true);
  log('Bilan : expressions, erreurs importantes, mémoire, favori');

  // Vocabulaire
  await page.click('.sidebar [data-nav="vocabulary"]');
  await page.waitForSelector('[data-search]');
  assert.ok(await page.locator('.learn-item').count() >= 2);
  await page.fill('[data-search]', 'ville');
  assert.deepEqual(await page.locator('.learn-item__de').allTextContents(), ['die Stadt']);
  await page.fill('[data-search]', '');
  await page.click('[data-action="filter"][data-value="favorite"]');
  assert.equal(await page.locator('.learn-item').count(), 1);
  await page.click('[data-action="filter"][data-value="all"]');
  await shot(page, 'desktop-06-vocabulaire', true);
  log('Vocabulaire : recherche, filtres, favoris');

  // Progression
  await page.click('.sidebar [data-nav="progress"]');
  await page.waitForSelector('.stat__value');
  const stats = await page.locator('.stat__value').allTextContents();
  assert.equal(stats[0], '1');
  assert.ok(Number(stats[1]) > 10, 'mots rencontrés');
  assert.match(await page.locator('.motivation').textContent(), /Série actuelle : 1 jour/);
  await shot(page, 'desktop-07-progression', true);
  log('Progression : chiffres réels et série');

  // Conversations → reprise
  await page.click('.sidebar [data-nav="conversations"]');
  await page.waitForSelector('.conversation-row');
  assert.match(await page.locator('.section').last().textContent(), /Terminées/);
  await page.click('.conversation-row');
  await page.waitForSelector('[data-action="resume"]');
  await page.click('[data-action="resume"]');
  await page.waitForSelector('.composer__input');
  log('Conversation terminée : relecture et reprise');

  // Sauvegarde : rechargement
  await page.reload();
  await page.waitForSelector('.chat__messages');
  assert.ok(await countThem(page) >= 4);
  log('Tout est conservé après rechargement');

  // Paramètres
  await page.click('.sidebar [data-nav="settings"]');
  await page.waitForSelector('.connection-status.is-ok');
  await page.click('[data-action="theme"][data-value="dark"]');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.click('[data-action="auto-translate"]');
  await page.click('[data-action="corrections"][data-value="subtle"]');
  await shot(page, 'desktop-08-parametres-sombre', true);
  await page.waitForFunction(() => {
    const settings = JSON.parse(localStorage.getItem('sprich:v1:settings'));
    return settings.autoTranslate === true && settings.corrections === 'subtle' && settings.theme === 'dark';
  });
  log('Paramètres : thème sombre, traductions, corrections');

  // Rencontre aléatoire, avec traductions automatiques et corrections discrètes
  await page.click('.sidebar [data-nav="home"]');
  await page.click('.quick-actions [data-action="random"]');
  await page.waitForSelector('.scene-card .chip--gold');
  await waitThem(page, 1);
  assert.equal(await page.locator('.bubble__translation').first().isVisible(), true, 'traduction automatique activée');
  await send(page, 'Ich komme von Frankreich.');
  await page.waitForSelector('.msg__flag', { timeout: 15000 });
  await page.click('.msg__flag');
  await page.waitForSelector('dialog[open] .correction__fixed');
  await shot(page, 'desktop-09-discussion-sombre');
  await page.keyboard.press('Escape');
  log('Rencontre aléatoire + repère de correction discret');

  // Serveur injoignable (adresse modifiée dans les paramètres)
  await page.goto(`${BASE}#/parametres`);
  await page.fill('[data-setting="apiBaseUrl"]', 'http://localhost:9');
  await page.waitForSelector('.connection-status.is-error', { timeout: 10000 });
  await page.goto(`${BASE}#/nouvelle/lena`);
  await page.waitForSelector('.notice--warning');
  await page.click('[data-scenario="train"]');
  await page.waitForSelector('.chat__notice--error', { timeout: 15000 });
  assert.match(await page.locator('.chat__notice--error').textContent(), /Impossible de joindre le serveur/);
  assert.equal(await page.locator('.chat__notice--error a[href="#/parametres"]').count(), 1);
  await page.click('.chat__notice--error a[href="#/parametres"]');
  await page.fill('[data-setting="apiBaseUrl"]', '');
  await page.waitForSelector('.connection-status.is-ok', { timeout: 10000 });
  await page.click('[data-action="theme"][data-value="light"]');
  log('Serveur injoignable : avertissement, lien vers les paramètres, retour à la normale');

  const unexpected = errors.filter((error) => !/localhost:9|ERR_CONNECTION_REFUSED|Failed to load resource/.test(error));
  assert.deepEqual(unexpected, [], 'aucune erreur JavaScript');
  await context.close();
}

async function responsive(browser, deviceName, label) {
  const context = await browser.newContext({ ...devices[deviceName] });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto(BASE);
  await page.waitForSelector('.hero__title');
  await noHorizontalScroll(page, `${label} accueil`);
  assert.equal(await page.locator('.tabbar').isVisible(), true, 'barre d’onglets en bas');
  await shot(page, `${label}-01-accueil`, true);

  await page.goto(`${BASE}#/nouvelle/sophie`);
  await page.waitForSelector('.scenario-card');
  await noHorizontalScroll(page, `${label} nouvelle conversation`);
  await page.click('[data-scenario="train"]');
  await waitThem(page, 1);
  assert.equal(await page.locator('.tabbar').isVisible(), false, 'discussion en plein écran');
  const composer = await page.locator('.composer').boundingBox();
  const height = await page.evaluate(() => window.innerHeight);
  assert.ok(composer.y + composer.height <= height + 1, 'zone de saisie visible en bas');
  await send(page, 'Ich komme von Frankreich.');
  await waitThem(page, 3);
  await noHorizontalScroll(page, `${label} discussion`);
  await page.waitForTimeout(400);
  await shot(page, `${label}-02-discussion`);

  for (const [path, name] of [['#/personnes', 'personnes'], ['#/vocabulaire', 'vocabulaire'], ['#/progression', 'progression'], ['#/parametres', 'parametres'], ['#/conversations', 'conversations']]) {
    await page.goto(`${BASE}${path}`);
    await page.waitForSelector('[data-page-title]');
    await page.waitForTimeout(200);
    await noHorizontalScroll(page, `${label} ${name}`);
    await shot(page, `${label}-${name}`, true);
  }
  assert.deepEqual(errors, []);
  await context.close();
  log(`${label} : mise en page vérifiée`);
}

/* ——————————————————————————————————————————————————————————————— */

await mkdir(SHOTS, { recursive: true });
const fake = createFakeClaude({ latency: 250 });
const { server } = await startServer({ port: PORT, env: {}, claude: fake, logger: { warn() {}, error: console.error } });
const browser = await chromium.launch();
try {
  await desktopJourney(browser, fake);
  await responsive(browser, 'iPhone 13', 'telephone');
  await responsive(browser, 'iPad (gen 7)', 'tablette');
  console.log(`\nTout est bon. Captures d’écran : ${SHOTS}`);
} finally {
  await browser.close();
  server.close();
}
