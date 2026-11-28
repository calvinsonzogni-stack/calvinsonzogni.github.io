/** Accueil : une seule action évidente, commencer (ou reprendre) un exercice. */
import { html, pluralize } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { progressBar } from '../ui/components.js';
import { streak, secondsToday } from '../core/progress.js';

function resumeLabel(session) {
  if (!session) return null;
  if (session.phase === 'translate') return `Phrase ${session.index + 1} sur ${session.entries.length}`;
  if (session.phase === 'quiz-intro') return 'Mini-contrôle à faire';
  if (session.phase === 'quiz') return `Mini-contrôle, question ${session.quiz.index + 1} sur ${session.quiz.questions.length}`;
  return 'Résultats du mini-contrôle';
}

const FEATURES = [
  { href: '#/exercice', icon: 'target', title: 'Traduction', text: 'Entraîne-toi avec des phrases du quotidien.' },
  { href: '#/cours', icon: 'book', title: 'Cours', text: 'Des explications simples et claires.' },
  { href: '#/progression', icon: 'chart', title: 'Progression', text: 'Suis ton niveau et tes réussites.' },
];

export default {
  nav: 'home',
  title: 'Accueil',

  render({ state }) {
    const { session, settings, progress } = state;
    const days = streak(progress);
    const minutes = Math.floor(secondsToday(progress) / 60);
    const goal = settings.dailyGoalMinutes;
    const resume = resumeLabel(session);

    return html`
      <section class="hero card card--flush animate-in" aria-labelledby="hero-title">
        <div class="hero__media" aria-hidden="true">
          <img class="hero__image" src="assets/img/berlin.svg" alt="" width="800" height="520" decoding="async">
        </div>
        <div class="hero__top">
          <span class="chip chip--streak">${icon('flame')} Série : ${pluralize(days, 'jour')}</span>
          <a class="hero__profile icon-btn" href="#/parametres" aria-label="Paramètres du profil">${icon('user')}</a>
        </div>
        <div class="hero__content">
          <h1 id="hero-title" class="hero__title" tabindex="-1" data-page-title>
            Apprends l’allemand<br> <span class="hero__accent">à ton rythme</span>
          </h1>
          <p class="hero__text">Traduis, comprends et progresse grâce à des exercices ciblés.</p>
          <div class="hero__cta">
            <a class="btn btn--primary btn--lg" href="#/exercice">
              ${icon('play')} ${resume ? 'Reprendre l’exercice' : 'Commencer un exercice'} ${icon('arrow-right')}
            </a>
            ${resume ? html`<p class="hero__resume">${resume}</p>` : ''}
          </div>
          <div class="hero__goal">
            <div class="hero__goal-label">
              <span>${icon('clock')} Objectif du jour</span>
              <strong>${Math.min(minutes, goal)} / ${goal} min</strong>
            </div>
            ${progressBar((minutes / goal) * 100, { label: 'Objectif du jour', tone: minutes >= goal ? 'success' : 'amber' })}
          </div>
        </div>
      </section>

      <ul class="feature-grid" role="list">
        ${FEATURES.map((feature, i) => html`
          <li class="animate-in" style="animation-delay: ${80 + i * 50}ms">
            <a class="card card-link feature" href="${feature.href}">
              <span class="feature__icon">${icon(feature.icon)}</span>
              <span class="feature__title">${feature.title}</span>
              <span class="feature__text">${feature.text}</span>
            </a>
          </li>`)}
      </ul>`;
  },
};
