import test from 'node:test';
import assert from 'node:assert/strict';
import { getSentences, getSentence } from '../../data/index.js';
import { seededRandom } from '../../js/core/random.js';
import {
  pickSentences, createSession, submitAnswer, goToNext, retry, currentEntry, translationSummary, SESSION_LENGTH,
} from '../../js/core/session.js';
import { buildQuiz, checkQuizAnswer, scoreQuiz, QUIZ_PLAN } from '../../js/core/quiz.js';
import {
  createProgress, recordTranslation, recordQuizAnswer, skillMastery, difficulties, streak, wordsLearned,
} from '../../js/core/progress.js';
import { checkTranslation } from '../../js/core/answer-checker.js';
import { buildSentenceLesson } from '../../js/core/lesson.js';
import { toDayKey, shiftDayKey } from '../../js/core/dates.js';

test('première session : les 5 premières phrases du parcours', () => {
  const ids = pickSentences({ level: 'A1', progress: createProgress(), rng: seededRandom(1) });
  assert.deepEqual(ids, getSentences('A1').slice(0, 5).map((s) => s.id));
});

test('une phrase ratée revient dans la session suivante', () => {
  const progress = createProgress();
  const failed = getSentence('a1-02');
  recordTranslation(progress, failed, checkTranslation(failed, 'Bonjour'));
  for (const id of ['a1-01', 'a1-03', 'a1-04', 'a1-05']) {
    const s = getSentence(id);
    recordTranslation(progress, s, checkTranslation(s, s.fr));
  }
  const ids = pickSentences({ level: 'A1', progress, rng: seededRandom(2) });
  assert.equal(ids.length, SESSION_LENGTH);
  assert.ok(ids.includes('a1-02'));
  assert.deepEqual(ids.slice(0, 4), ['a1-06', 'a1-07', 'a1-08', 'a1-09']);
});

test('parcours terminé : on continue avec des phrases déjà vues, sans doublon', () => {
  const progress = createProgress();
  for (const s of getSentences('A1')) recordTranslation(progress, s, checkTranslation(s, s.fr));
  const ids = pickSentences({ level: 'A1', progress, rng: seededRandom(3) });
  assert.equal(ids.length, SESSION_LENGTH);
  assert.equal(new Set(ids).size, SESSION_LENGTH);
});

test('déroulé d’une session : correction, nouvel essai, phrase suivante, mini-contrôle', () => {
  const ids = getSentences('A1').slice(0, 5).map((s) => s.id);
  const session = createSession({ level: 'A1', sentenceIds: ids, number: 1 });

  const first = submitAnswer(session, 'Je vais demain à travail');
  assert.equal(first.result.verdict, 'incorrect');
  assert.ok(first.isFirstAttempt);
  assert.equal(currentEntry(session).view, 'feedback');

  retry(session);
  assert.equal(currentEntry(session).view, 'answer');
  assert.equal(currentEntry(session).draft, 'Je vais demain à travail', 'le brouillon est conservé');
  const second = submitAnswer(session, 'Je vais demain au travail');
  assert.equal(second.result.verdict, 'correct');
  assert.equal(second.isFirstAttempt, false);

  for (let i = 0; i < 4; i += 1) goToNext(session);
  assert.equal(session.index, 4);
  assert.equal(session.phase, 'translate');
  goToNext(session);
  assert.equal(session.phase, 'quiz-intro');
  assert.deepEqual(translationSummary(session), { correct: 0, almost: 0, incorrect: 5 });
});

test('mini-contrôle : 10 questions variées, tirées des 5 phrases', () => {
  const ids = getSentences('A1').slice(0, 5).map((s) => s.id);
  const questions = buildQuiz({ sentenceIds: ids, progress: createProgress(), rng: seededRandom(4) });
  assert.equal(questions.length, 10);
  const count = (c) => questions.filter((q) => q.category === c).length;
  assert.equal(count('vocabulaire'), QUIZ_PLAN.vocabulaire);
  assert.equal(count('verbes'), QUIZ_PLAN.verbes);
  assert.equal(count('grammaire'), QUIZ_PLAN.grammaire);
  assert.equal(new Set(questions.map((q) => q.id)).size, 10);

  const allowedConcepts = new Set(ids.flatMap((id) => {
    const s = getSentence(id);
    return [...s.words.map((w) => `word:${w}`), ...s.verbs.map((v) => `verb:${v.id}`), ...s.grammar.map((g) => `grammar:${g}`)];
  }));
  for (const q of questions) {
    assert.ok(allowedConcepts.has(q.concept), `${q.concept} ne vient pas de la session`);
    if (q.kind === 'choice') {
      assert.ok(q.options.includes(q.answer));
      assert.equal(new Set(q.options).size, q.options.length, `options en double : ${q.prompt}`);
    }
  }
});

test('chaque session du parcours produit un mini-contrôle complet', () => {
  const all = getSentences('A1');
  for (let i = 0; i < all.length; i += 5) {
    const ids = all.slice(i, i + 5).map((s) => s.id);
    for (let seed = 0; seed < 20; seed += 1) {
      const questions = buildQuiz({ sentenceIds: ids, progress: createProgress(), rng: seededRandom(seed) });
      assert.equal(questions.length, 10, `session ${i / 5 + 1}`);
    }
  }
});

test('questions de verbe : une autre personne que dans la phrase, trémas facultatifs', () => {
  const questions = buildQuiz({ sentenceIds: ['a1-20'], progress: createProgress(), rng: seededRandom(5) });
  const fahren = questions.find((q) => q.concept === 'verb:fahren');
  assert.ok(fahren);
  assert.notEqual(fahren.answer, 'fährst', 'la phrase utilise déjà « du fährst »');
  assert.ok(checkQuizAnswer(fahren, fahren.answer));
  assert.ok(checkQuizAnswer(fahren, ` ${fahren.answer.toUpperCase()} `));
  assert.equal(checkQuizAnswer(fahren, ''), false);
});

test('verbe séparable : la particule est acceptée en plus', () => {
  const questions = buildQuiz({ sentenceIds: ['a1-26'], progress: createProgress(), rng: seededRandom(6) });
  const q = questions.find((x) => x.concept === 'verb:aufstehen');
  assert.ok(checkQuizAnswer(q, q.answer));
  assert.ok(checkQuizAnswer(q, `${q.answer} auf`));
});

test('score par catégorie', () => {
  const questions = [{ category: 'vocabulaire' }, { category: 'vocabulaire' }, { category: 'grammaire' }];
  const result = scoreQuiz(questions, [{ correct: true }, { correct: false }, { correct: true }]);
  assert.deepEqual(result, {
    score: 2, total: 3,
    byCategory: { vocabulaire: { correct: 1, total: 2 }, grammaire: { correct: 1, total: 1 } },
  });
});

test('mémoire des difficultés : deux erreurs récentes sur une notion', () => {
  const progress = createProgress();
  const q = { concept: 'grammar:accusatif' };
  recordQuizAnswer(progress, q, false);
  assert.equal(difficulties(progress).length, 0, 'une seule erreur ne suffit pas');
  recordQuizAnswer(progress, q, false);
  const list = difficulties(progress);
  assert.equal(list[0].id, 'grammar:accusatif');
  assert.equal(list[0].href, '#/cours/articles/accusatif');
  assert.equal(skillMastery(progress)[0].label, 'Articles');
  recordQuizAnswer(progress, q, true);
  recordQuizAnswer(progress, q, true);
  recordQuizAnswer(progress, q, true);
  assert.equal(difficulties(progress).length, 0, 'la notion est retravaillée');
});

test('mots appris et série de jours', () => {
  const progress = createProgress();
  const s = getSentence('a1-01');
  recordTranslation(progress, s, checkTranslation(s, s.fr));
  assert.equal(wordsLearned(progress), s.words.length);

  const today = toDayKey();
  progress.days[shiftDayKey(today, -1)] = { actions: 3, seconds: 0 };
  progress.days[shiftDayKey(today, -2)] = { actions: 1, seconds: 0 };
  assert.equal(streak(progress, today), 3);
  delete progress.days[today];
  assert.equal(streak(progress, today), 2, 'la série tient encore tant qu’on peut jouer aujourd’hui');
});

test('cours contextuel : construit à partir de la phrase, sans la répéter en exemple', () => {
  const s = getSentence('a1-01');
  const lesson = buildSentenceLesson(s);
  assert.equal(lesson.title, 'Le verbe gehen');
  assert.deepEqual(lesson.vocabulary.map((w) => w.id), s.words);
  assert.equal(lesson.verbs[0].table.find((row) => row.highlight).form, 'gehe');
  assert.ok(lesson.grammar.some((g) => g.id === 'zu-contraction'));
  assert.ok(lesson.examples.length >= 3);
  assert.ok(lesson.examples.every((e) => e.de !== s.de));
});
