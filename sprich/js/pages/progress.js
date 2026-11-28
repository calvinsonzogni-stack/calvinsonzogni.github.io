/**
 * Meine Fortschritte : chiffres réels, calculés à partir des conversations.
 * Motivation discrète : pas de points, pas de classement.
 */
import { html, plural, formatNumber, cx } from '../ui/dom.js';
import { pageHeader, emptyState } from '../ui/components.js';
import { computeStats } from '../core/stats.js';
import { estimateLevel } from '../core/level-estimate.js';
import { formatDuration, formatWeekdayShort, startOfDay } from '../core/dates.js';
import { categoryLabel } from '../../data/index.js';

function statTile(label, value, hint = '') {
  return html`
    <div class="card stat">
      <span class="stat__label">${label}</span>
      <span class="stat__value">${value}</span>
      ${hint ? html`<span class="stat__hint">${hint}</span>` : ''}
    </div>`;
}

function levelCard(estimate) {
  if (!estimate.level) {
    return html`
      <div class="card card--pad level-card">
        <div>
          <p class="stat__label">Niveau estimé</p>
          <p class="level-card__level" style="color: var(--text-3)">—</p>
        </div>
        <p class="page-header__subtitle" style="margin:0">Encore ${plural(estimate.needed, 'message')} et une première estimation apparaîtra.</p>
      </div>`;
  }
  const percent = Math.round(estimate.progress * 100);
  return html`
    <div class="card card--pad level-card">
      <div>
        <p class="stat__label">Niveau actuel</p>
        <div class="level-card__value"><span class="level-card__level">${estimate.level}</span><span class="chip">indicatif</span></div>
      </div>
      ${estimate.next ? html`
        <div>
          <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="Progression vers ${estimate.next}">
            <div class="progress__bar" style="width: ${percent}%"></div>
          </div>
          <div class="level-card__progress"><span>${estimate.level}</span><span>vers ${estimate.next}</span></div>
        </div>` : ''}
      <p class="stat__hint">Estimé d’après tes ${estimate.samples} derniers messages analysés. Il évolue doucement, au fil de tes conversations.</p>
    </div>`;
}

function weekChart(days) {
  const max = Math.max(...days.map((day) => day.messages), 1);
  const today = startOfDay(Date.now());
  return html`
    <div class="card card--pad">
      <div class="week-chart" role="img" aria-label="Messages envoyés ces 7 derniers jours : ${days.map((day) => `${formatWeekdayShort(day.day)} ${day.messages}`).join(', ')}">
        ${days.map((day) => html`
          <div class="week-chart__day" title="${plural(day.messages, 'message')}">
            <div class="${cx('week-chart__bar', day.messages > 0 && 'is-active')}" style="height: ${Math.max((day.messages / max) * 100, 3)}%"></div>
            <span class="${cx('week-chart__label', day.day === today && 'is-today')}">${formatWeekdayShort(day.day)}</span>
          </div>`)}
      </div>
    </div>`;
}

export default {
  nav: 'progress',
  title: 'Meine Fortschritte',

  render(ctx) {
    const conversations = Object.values(ctx.state.conversations);
    const stats = computeStats({ conversations, vocabulary: ctx.state.vocabulary });
    const estimate = estimateLevel(conversations);
    const header = pageHeader({ title: 'Meine Fortschritte', subtitle: 'Ta progression, à ton rythme.' });

    if (!stats.conversations) {
      return html`
        <div class="page">
          ${header}
          ${emptyState({ emoji: '📈', title: 'Tout commence par une conversation', text: 'Tes statistiques, ton vocabulaire et ton niveau estimé apparaîtront ici après tes premiers échanges.', action: { href: '#/nouvelle', label: 'Commencer à parler' } })}
        </div>`;
    }

    return html`
      <div class="page">
        ${header}
        <div class="motivation">
          <span class="chip chip--gold">🔥 Série actuelle : ${plural(stats.streak, 'jour')}</span>
          <span class="chip">💬 ${plural(stats.conversationsThisWeek, 'conversation')} cette semaine</span>
          <span class="chip">🧠 ${plural(stats.newVocabularyThisWeek, 'nouveau mot', 'nouveaux mots')} cette semaine</span>
        </div>

        <section class="section">
          <div class="grid grid--4">
            ${statTile('Conversations', formatNumber(stats.conversations))}
            ${statTile('Mots rencontrés', formatNumber(stats.wordsEncountered), 'mots différents lus')}
            ${statTile('Expressions', formatNumber(stats.expressions), 'dans ton vocabulaire')}
            ${statTile('Temps de conversation', formatDuration(stats.totalTime))}
          </div>
        </section>

        <section class="section grid grid--2">
          <div>
            <div class="section__header"><h2 class="section__title">Niveau estimé</h2></div>
            ${levelCard(estimate)}
          </div>
          <div>
            <div class="section__header"><h2 class="section__title">Ces 7 derniers jours</h2><span class="section__hint">messages envoyés</span></div>
            ${weekChart(stats.lastSevenDays)}
          </div>
        </section>

        ${stats.focusAreas.length ? html`
          <section class="section">
            <div class="section__header"><h2 class="section__title">À surveiller</h2><span class="section__hint">Ce qui revient le plus ces 30 derniers jours</span></div>
            <div class="card">
              ${stats.focusAreas.map((area) => html`
                <div class="focus-item">
                  <span class="focus-item__count">${area.count}</span>
                  <div>
                    <p class="focus-item__title">${categoryLabel(area.category)}</p>
                    <p class="focus-item__example">Par exemple : <span lang="de" class="correction__fixed">${area.example.correction}</span></p>
                  </div>
                </div>`)}
            </div>
          </section>` : ''}
      </div>`;
  },
};
