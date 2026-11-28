/**
 * Ma progression : niveau, réussite, série, mots appris, évolution,
 * points à améliorer et notions à retravailler.
 */
import { getLevel } from '../../data/index.js';
import { html, cx, pluralize } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { pageHeader, progressBar, emptyState } from '../ui/components.js';
import { lineChart, mountLineChart } from '../ui/chart.js';
import {
  successRate, streak, wordsLearned, skillMastery, difficulties, sessionScores, secondsToday,
} from '../core/progress.js';

function statCard({ iconName, tone, value, label }) {
  return html`
    <li class="card stat">
      <span class="${cx('stat__icon', `stat__icon--${tone}`)}">${icon(iconName)}</span>
      <span class="stat__value">${value}</span>
      <span class="stat__label">${label}</span>
    </li>`;
}

function goalCard(progress, goal) {
  const minutes = Math.floor(secondsToday(progress) / 60);
  const reached = minutes >= goal;
  return html`
    <section class="card goal" aria-labelledby="goal-title">
      <div class="goal__head">
        <h2 class="card-title" id="goal-title">${icon('clock')} Objectif du jour</h2>
        <strong>${Math.min(minutes, goal)} / ${goal} min</strong>
      </div>
      ${progressBar((minutes / goal) * 100, { label: 'Objectif du jour', tone: reached ? 'success' : 'amber' })}
      <p class="field-hint">${reached
        ? 'Objectif atteint, bravo ! Tout ce que tu fais en plus est du bonus.'
        : `Encore ${pluralize(goal - minutes, 'minute')} d’entraînement aujourd’hui.`}</p>
    </section>`;
}

function skillsCard(skills) {
  return html`
    <section class="card" aria-labelledby="skills-title">
      <h2 class="card-title" id="skills-title">${icon('target')} Mes points à améliorer</h2>
      ${skills.length ? html`
        <ul class="skill-list" role="list">
          ${skills.map((skill) => html`
            <li class="skill">
              <span class="skill__label">${skill.label}</span>
              <span class="skill__value">${skill.percent} %</span>
              <span class="skill__bar">${progressBar(skill.percent, { label: `${skill.label} : ${skill.percent} %` })}</span>
            </li>`)}
        </ul>
        <p class="field-hint">Calculé sur tes derniers résultats : la note remonte quand tu progresses.</p>`
      : emptyState({ icon: 'target', title: 'Pas encore de données', text: 'Traduis quelques phrases pour voir tes points forts et tes points faibles.' })}
    </section>`;
}

function chartCard(points) {
  return html`
    <section class="card" aria-labelledby="chart-title">
      <h2 class="card-title" id="chart-title">${icon('trend')} Évolution</h2>
      <p class="card-subtitle">Score de tes derniers mini-contrôles</p>
      ${points.length
        ? lineChart(points, { label: 'Score des derniers mini-contrôles, en pourcentage' })
        : emptyState({ icon: 'trend', title: 'Aucun mini-contrôle terminé', text: 'Ton évolution apparaîtra ici après ta première série de 5 phrases.' })}
    </section>`;
}

function difficultiesCard(items) {
  return html`
    <section class="card" aria-labelledby="notions-title">
      <h2 class="card-title" id="notions-title">${icon('bulb')} Notions à retravailler</h2>
      ${items.length ? html`
        <p class="card-subtitle">Ces notions t’ont posé problème plusieurs fois. Elles reviendront dans tes prochaines séries.</p>
        <ul class="link-list" role="list">
          ${items.map((item) => html`
            <li>
              <a class="link-list__item" href="${item.href}">
                <span>${item.label}</span>
                <span class="link-list__meta">${item.percent} % ${icon('chevron-right')}</span>
              </a>
            </li>`)}
        </ul>`
      : html`<p class="muted">Aucune difficulté répétée pour l’instant. Continue comme ça !</p>`}
    </section>`;
}

export default {
  nav: 'progress',
  title: 'Ma progression',

  render({ state }) {
    const { progress, settings, session } = state;
    const rate = successRate(progress);
    const days = streak(progress);
    const level = getLevel(settings.level);
    const hasActivity = progress.totals.translations > 0;

    return html`
      ${pageHeader({ icon: 'chart', title: 'Ma progression' })}
      <div class="stack stack--lg">
        <ul class="stat-grid" role="list">
          ${statCard({ iconName: 'star', tone: 'gold', value: level.label, label: 'Niveau actuel' })}
          ${statCard({ iconName: 'target', tone: 'red', value: rate === null ? '—' : `${rate} %`, label: 'Taux de réussite' })}
          ${statCard({ iconName: 'flame', tone: 'orange', value: pluralize(days, 'jour'), label: 'Série d’apprentissage' })}
          ${statCard({ iconName: 'book', tone: 'blue', value: wordsLearned(progress), label: 'Mots appris' })}
        </ul>

        ${!hasActivity ? html`
          <section class="card">
            ${emptyState({
              icon: 'sparkle',
              title: 'Ta progression commence ici',
              text: 'Traduis tes 5 premières phrases : tes statistiques se rempliront au fur et à mesure.',
              action: html`<a class="btn btn--primary" href="#/exercice">${session ? 'Reprendre l’exercice' : 'Commencer un exercice'} ${icon('arrow-right')}</a>`,
            })}
          </section>` : ''}

        ${goalCard(progress, settings.dailyGoalMinutes)}

        <div class="progress-grid">
          ${chartCard(sessionScores(progress))}
          ${skillsCard(skillMastery(progress))}
        </div>

        ${hasActivity ? difficultiesCard(difficulties(progress)) : ''}
      </div>`;
  },

  mount(root) {
    return mountLineChart(root);
  },
};
