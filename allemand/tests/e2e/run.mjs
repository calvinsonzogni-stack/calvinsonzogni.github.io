/**
 * Test de bout en bout du parcours complet, dans un vrai navigateur (Chromium via Playwright).
 *
 *   Accueil → exercice → tentative → cours → retour à la phrase (brouillon conservé)
 *   → correction → 5 phrases → mini-contrôle (sans cours) → résultat → progression
 *   → fermeture / réouverture → hors ligne → bibliothèque → paramètres
 *   → affichage ordinateur, tablette, téléphone (aucun défilement horizontal).
 *
 * Usage : node tests/e2e/run.mjs   (captures d'écran dans $SCREENSHOTS_DIR ou le dossier temporaire)
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { startServer } from './server.mjs';
import { getSentences } from '../../data/index.js';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const PORT = 4190;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.env.SCREENSHOTS_DIR ?? join(tmpdir(), 'allemand-express-e2e');
const SENTENCES = new Map(getSentences('A1').map((s) => [s.de, s]));

let step = 0;
function log(message) {
  step += 1;
  console.log(`✓ ${String(step).padStart(2, '0')}  ${message}`);
}

async function shot(page, name) {
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
}

async function readState(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('allemand-express')));
}

async function noHorizontalScroll(page, label) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 0, `${label} : défilement horizontal de ${overflow}px`);
}

async function currentSentence(page) {
  const de = (await page.locator('.phrase__text').first().textContent()).trim();
  const sentence = SENTENCES.get(de);
  assert.ok(sentence, `phrase inconnue : ${de}`);
  return sentence;
}

async function answer(page, text) {
  await page.fill('#answer', text);
  await page.click('button:has-text("Valider")');
  await page.waitForSelector('[data-feedback]');
}

/* ——————————————————————————————————————————————————————————— */

async function fullJourney(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  // Accueil
  await page.goto(BASE);
  await page.waitForSelector('.hero__title');
  assert.match(await page.locator('.hero__title').textContent(), /Apprends l’allemand\s+à ton rythme/);
  await shot(page, 'desktop-01-accueil');
  log('Accueil affiché');

  // Commencer un exercice
  await page.click('text=Commencer un exercice');
  await page.waitForSelector('#answer');
  assert.equal(new URL(page.url()).hash, '#/exercice');
  assert.match(await page.locator('.page-header__meta').textContent(), /Phrase 1 sur 5/);
  let sentence = await currentSentence(page);
  assert.equal(sentence.id, 'a1-01');
  assert.equal(await page.locator('.phrase .phonetic').first().textContent(), 'ich’ GUÉ-e MOR-guenn tsour AR-baït');
  log('Phrase 1 sur 5 : « Ich gehe morgen zur Arbeit. », avec sa prononciation écrite');

  // Valider sans réponse → message d'erreur compréhensible
  await page.click('button:has-text("Valider")');
  assert.ok(await page.locator('#answer-error').isVisible());
  log('Réponse vide refusée avec un message clair');

  // Tentative, puis cours
  await page.fill('#answer', 'Je vais demain à');
  await page.waitForTimeout(350); // sauvegarde différée du brouillon
  await page.click('a:has-text("Voir le cours")');
  await page.waitForSelector('.lesson');
  assert.equal(new URL(page.url()).hash, '#/exercice/cours');
  assert.match(await page.locator('h1').textContent(), /Le verbe gehen/);
  assert.match(await page.locator('.lesson').textContent(), /zur = zu \+ der/);
  assert.equal((await page.locator('.is-highlight td').nth(1).textContent()).trim(), 'gehe');
  assert.equal(await page.locator('.nav-link[aria-current="page"]').first().textContent(), 'Cours');
  await shot(page, 'desktop-02-cours');
  log('Cours contextuel : vocabulaire, conjugaison (ich gehe surligné), grammaire « zur »');

  // Retour à la phrase : même phrase, brouillon conservé
  await page.locator('a:has-text("Retour à la phrase")').first().click();
  await page.waitForSelector('#answer');
  assert.equal(await page.inputValue('#answer'), 'Je vais demain à');
  assert.match(await page.locator('.page-header__meta').textContent(), /Phrase 1 sur 5/);
  log('Retour à la phrase exacte, réponse en cours conservée');

  // Réponse incorrecte
  await answer(page, 'Je vais demain à travail');
  assert.match(await page.locator('.feedback').textContent(), /Pas tout à fait/);
  assert.match(await page.locator('.takeaway').textContent(), /zur Arbeit/);
  assert.equal(await page.locator('.diff-wrong').first().textContent(), 'à');
  await shot(page, 'desktop-03-correction-incorrecte');
  log('« Je vais demain à travail » → Pas tout à fait, « zur Arbeit = au travail » à retenir');

  // Réessayer
  await page.click('button:has-text("Réessayer")');
  assert.equal(await page.inputValue('#answer'), 'Je vais demain à travail');
  await answer(page, 'je vais demain au travail');
  assert.match(await page.locator('.feedback').textContent(), /Correct, bien rattrapé/);
  await shot(page, 'desktop-04-correction-correcte');
  log('Nouvel essai sans majuscule ni point : Correct');

  // Phrases 2 à 5
  for (let i = 2; i <= 5; i += 1) {
    await page.click('button:has-text("Phrase suivante")');
    await page.waitForSelector('#answer');
    assert.match(await page.locator('.page-header__meta').textContent(), new RegExp(`Phrase ${i} sur 5`));
    sentence = await currentSentence(page);
    if (i === 3) {
      // Faute de frappe : « habiets » → presque juste
      await answer(page, sentence.fr.replace('habites', 'habiets'));
      assert.match(await page.locator('.feedback').textContent(), /Presque/);
      await shot(page, 'desktop-05-correction-presque');
    } else {
      await answer(page, sentence.fr);
      assert.match(await page.locator('.feedback').textContent(), /Correct/);
    }
  }
  log('Phrases 2 à 5 traduites (dont une faute de frappe → « Presque ! »)');

  // Mini-contrôle
  await page.click('button:has-text("Passer au mini-contrôle")');
  await page.waitForSelector('.quiz-intro');
  assert.match(await page.locator('.quiz-intro').textContent(), /Tu viens de terminer 5 phrases/);
  await shot(page, 'desktop-06-minicontrole-intro');
  await page.click('button:has-text("Commencer le mini-contrôle")');
  await page.waitForSelector('.quiz-card');
  log('Mini-contrôle proposé après la 5e phrase');

  // Pas de cours pendant le contrôle
  await page.click('.sidebar a:has-text("Cours")');
  await page.waitForSelector('.lock');
  await page.click('text=Reprendre le mini-contrôle');
  await page.waitForSelector('.quiz-card');
  log('Cours verrouillés pendant le mini-contrôle');

  const state = await readState(page);
  const questions = state.session.quiz.questions;
  assert.equal(questions.length, 10);
  const categories = new Set(questions.map((q) => q.category));
  assert.deepEqual([...categories].sort(), ['grammaire', 'verbes', 'vocabulaire']);
  const sessionIds = new Set(state.session.entries.map((e) => e.sentenceId));
  assert.equal(sessionIds.size, 5);

  let wrongOnPurpose = null;
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    assert.match(await page.locator('.page-header__meta').textContent(), new RegExp(`Question ${i + 1} sur 10`));
    const answerWrong = q.kind === 'choice' && wrongOnPurpose === null;
    if (q.kind === 'choice') {
      const option = answerWrong ? q.options.find((o) => o !== q.answer) : q.answer;
      await page.locator('.choice', { hasText: option }).first().locator('input').check();
      if (answerWrong) wrongOnPurpose = i;
    } else {
      // Sans tréma ni ß : « ae », « ss » doivent être acceptés
      const typed = q.answer.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
      await page.fill('#q-input', typed);
    }
    if (i === 1) await shot(page, 'desktop-07-minicontrole-question');
    await page.click('button:has-text("Valider")');
    await page.waitForSelector('[data-feedback]');
    const feedbackText = await page.locator('.quiz-feedback').textContent();
    assert.match(feedbackText, answerWrong ? /Pas tout à fait/ : /Bonne réponse/);
    await page.click(i === questions.length - 1 ? 'button:has-text("Voir mon résultat")' : 'button:has-text("Suivant")');
  }
  log('10 questions : vocabulaire, verbes (saisie sans tréma acceptée), grammaire');

  await page.waitForSelector('.results');
  assert.match(await page.locator('.results__score').textContent(), /9\s*\/\s*10/);
  assert.equal(await page.locator('.result-row').count(), 3);
  await shot(page, 'desktop-08-resultats');
  log('Résultat : 9 / 10, détail par catégorie');

  await page.click('button:has-text("Continuer")');
  await page.waitForSelector('.stat-grid');
  assert.equal(new URL(page.url()).hash, '#/progression');
  await page.waitForSelector('.chart svg');
  assert.equal(await page.locator('.chart__dot').count(), 1);
  const statsText = await page.locator('.stat-grid').textContent();
  assert.match(statsText, /A1/);
  assert.match(statsText, /1 jour/);
  assert.doesNotMatch(statsText, /—/);
  assert.ok(await page.locator('.skill').count() >= 3);
  await shot(page, 'desktop-09-progression');
  log('Progression : niveau, réussite, série, mots appris, graphique, points à améliorer');

  await page.waitForTimeout(350); // écriture différée
  const saved = await readState(page);
  assert.equal(saved.session, null);
  assert.equal(saved.progress.history.length, 1);
  assert.equal(saved.progress.sentences['a1-01'].lastVerdict, 'incorrect', 'la 1re tentative compte');
  log('Résultats enregistrés (la première tentative compte pour la progression)');

  // Fermer et rouvrir l'application
  await page.close();
  const reopened = await context.newPage();
  reopened.on('pageerror', (error) => errors.push(String(error)));
  await reopened.goto(`${BASE}#/progression`);
  await reopened.waitForSelector('.chart svg');
  assert.match(await reopened.locator('.stat-grid').textContent(), /1 jour/);
  log('Application fermée puis rouverte : progression intacte');

  // Reprise d'une session interrompue
  await reopened.goto(`${BASE}#/exercice`);
  await reopened.waitForSelector('#answer');
  const second = await currentSentence(reopened);
  assert.equal(second.id, 'a1-06', 'la session suivante continue le parcours');
  await reopened.fill('#answer', 'Bonjour, comment');
  await reopened.waitForTimeout(350);
  await reopened.reload();
  await reopened.waitForSelector('#answer');
  assert.equal(await reopened.inputValue('#answer'), 'Bonjour, comment');
  await reopened.goto(BASE);
  assert.match(await reopened.locator('.hero__cta').textContent(), /Reprendre l’exercice\s*Phrase 1 sur 5/);
  log('Session interrompue : phrase et brouillon retrouvés après rechargement');

  // Hors ligne
  await reopened.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 10000 })
    .catch(async () => { await reopened.reload(); });
  await reopened.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await reopened.reload();
  await reopened.waitForSelector('.hero__title');
  await reopened.goto(`${BASE}#/cours/verbes/fahren`);
  await reopened.waitForSelector('.table--conjugation');
  await context.setOffline(false);
  log('Hors ligne : l’application et les cours restent disponibles');

  // Bibliothèque
  await reopened.goto(`${BASE}#/cours`);
  await reopened.waitForSelector('.category-grid');
  assert.equal(await reopened.locator('.category-card').count(), 6);
  assert.ok(await reopened.locator('#level option[value="A2"]').isDisabled());
  await shot(reopened, 'desktop-10-bibliotheque');
  await reopened.click('text=Les prépositions');
  await reopened.click('text=zum et zur');
  await reopened.waitForSelector('.grammar-card');
  await reopened.goto(`${BASE}#/cours/vocabulaire/nourriture`);
  await reopened.waitForSelector('text=der Kaffee');
  await reopened.goto(`${BASE}#/cours/verbes/fahren`);
  assert.match(await reopened.locator('.table--conjugation').textContent(), /fährst/);
  log('Bibliothèque : rubriques, fiches de grammaire, vocabulaire par thème, verbes');

  // Paramètres
  await reopened.goto(`${BASE}#/parametres`);
  await reopened.waitForSelector('#setting-goal');
  await reopened.selectOption('#setting-goal', '10');
  await reopened.waitForTimeout(350);
  assert.equal((await readState(reopened)).settings.dailyGoalMinutes, 10);
  const audioToggle = reopened.locator('#setting-audio');
  if (await audioToggle.isEnabled()) {
    await audioToggle.uncheck({ force: true });
    await reopened.goto(`${BASE}#/cours/verbes/fahren`);
    assert.ok(await reopened.evaluate(() => document.body.classList.contains('audio-off')));
    await reopened.goto(`${BASE}#/parametres`);
  }
  await reopened.locator('#setting-phonetic').uncheck({ force: true });
  await reopened.goto(`${BASE}#/cours/verbes/fahren`);
  assert.equal(await reopened.locator('.phonetic').first().isVisible(), false, 'prononciation masquée');
  await reopened.goto(`${BASE}#/parametres`);
  await reopened.locator('#setting-phonetic').check({ force: true });
  await shot(reopened, 'desktop-11-parametres');
  await reopened.click('button:has-text("Réinitialiser")');
  assert.ok(await reopened.locator('#reset-dialog').isVisible());
  await reopened.click('#reset-dialog button:has-text("Annuler")');
  assert.equal((await readState(reopened)).progress.history.length, 1, 'annuler ne supprime rien');
  await reopened.click('button:has-text("Réinitialiser")');
  await reopened.click('#reset-dialog button:has-text("Oui, réinitialiser")');
  await reopened.waitForTimeout(100);
  const afterReset = await readState(reopened);
  assert.equal(afterReset.progress.history.length, 0);
  assert.equal(afterReset.settings.dailyGoalMinutes, 10, 'les réglages sont conservés');
  log('Paramètres : objectif, audio, prononciation écrite, réinitialisation avec confirmation');

  assert.deepEqual(errors, [], 'aucune erreur JavaScript');
  log('Aucune erreur dans la console');
  await context.close();
}

/* ——— Tailles d'écran ———————————————————————————————————————— */

const ROUTES = [
  ['accueil', '/'],
  ['exercice', '/exercice'],
  ['cours-contextuel', '/exercice/cours'],
  ['bibliotheque', '/cours'],
  ['grammaire', '/cours/prepositions/zu-contraction'],
  ['progression', '/progression'],
  ['parametres', '/parametres'],
];

async function responsive(browser, name, options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  for (const [label, route] of ROUTES) {
    await page.goto(`${BASE}#${route}`);
    await page.waitForSelector('[data-page-title]');
    await page.waitForTimeout(150);
    await noHorizontalScroll(page, `${name} ${label}`);
    await shot(page, `${name}-${label}`);
  }

  // Un parcours rapide sur l'écran tactile : correction et mini-contrôle
  await page.goto(`${BASE}#/exercice`);
  for (let i = 0; i < 5; i += 1) {
    const sentence = await currentSentence(page);
    await answer(page, i === 0 ? 'Je ne sais pas' : sentence.fr);
    if (i === 0) {
      await noHorizontalScroll(page, `${name} correction`);
      await shot(page, `${name}-correction`);
    }
    await page.click(i === 4 ? 'button:has-text("Passer au mini-contrôle")' : 'button:has-text("Phrase suivante")');
  }
  await page.click('button:has-text("Commencer le mini-contrôle")');
  await page.waitForSelector('.quiz-card');
  await noHorizontalScroll(page, `${name} mini-contrôle`);
  await shot(page, `${name}-minicontrole`);
  log(`${name} : ${ROUTES.length} écrans + correction + mini-contrôle, sans défilement horizontal`);
  await context.close();
}

/* ——————————————————————————————————————————————————————————— */

await mkdir(SHOTS, { recursive: true });
const server = await startServer(PORT);
const browser = await chromium.launch();
try {
  await fullJourney(browser);
  await responsive(browser, 'telephone', { ...devices['iPhone 13'] });
  await responsive(browser, 'android', { ...devices['Pixel 7'] });
  await responsive(browser, 'tablette', { ...devices['iPad (gen 7)'] });
  await responsive(browser, 'ordinateur', { viewport: { width: 1440, height: 900 } });
  console.log(`\nTous les tests de bout en bout sont passés. Captures : ${SHOTS}`);
} catch (error) {
  console.error('\n✗ Échec :', error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
