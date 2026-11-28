/**
 * Graphique d'évolution (une seule série : le score de chaque mini-contrôle).
 *
 * Le SVG est dessiné à la taille réelle du conteneur (et redessiné s'il change),
 * pour que les textes restent lisibles sur téléphone comme sur ordinateur.
 * Accessibilité : un tableau des valeurs pour les lecteurs d'écran, et le
 * graphique se parcourt aux flèches du clavier.
 */
import { html, escapeHtml } from './dom.js';

const HEIGHT = 220;
const PAD = { top: 14, right: 18, bottom: 30, left: 44 };
const TICKS = [0, 20, 40, 60, 80, 100];
const SVG_NS = 'http://www.w3.org/2000/svg';

export function lineChart(points, { label }) {
  return html`
    <figure class="chart" data-chart='${JSON.stringify(points)}'>
      <div class="chart__plot" tabindex="0" role="img" aria-label="${label}. Utilise les flèches gauche et droite pour parcourir les sessions.">
        <div class="chart__tooltip" hidden></div>
      </div>
      <table class="visually-hidden">
        <caption>${label}</caption>
        <thead><tr><th scope="col">Session</th><th scope="col">Score</th></tr></thead>
        <tbody>${points.map((p) => html`<tr><td>Session ${p.number}</td><td>${p.percent} %</td></tr>`)}</tbody>
      </table>
    </figure>`;
}

function el(name, attrs = {}) {
  const node = document.createElementNS(SVG_NS, name);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
}

function draw(plot, points, state) {
  plot.querySelector('svg')?.remove();
  const width = Math.max(260, plot.clientWidth);
  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i) => PAD.left + (points.length === 1 ? innerW / 2 : (innerW * i) / (points.length - 1));
  const y = (value) => PAD.top + innerH - (innerH * value) / 100;

  const svg = el('svg', { width, height: HEIGHT, viewBox: `0 0 ${width} ${HEIGHT}`, 'aria-hidden': 'true' });

  // Grille et axe des ordonnées (traits fins, discrets)
  for (const tick of TICKS) {
    svg.append(el('line', { class: 'chart__grid', x1: PAD.left, x2: width - PAD.right, y1: y(tick), y2: y(tick) }));
    const text = el('text', { class: 'chart__axis', x: PAD.left - 8, y: y(tick) + 4, 'text-anchor': 'end' });
    text.textContent = `${tick} %`;
    svg.append(text);
  }

  // Étiquettes des sessions
  points.forEach((p, i) => {
    const text = el('text', { class: 'chart__axis', x: x(i), y: HEIGHT - 8, 'text-anchor': 'middle' });
    text.textContent = `S${p.number}`;
    svg.append(text);
  });

  // Aire et courbe
  if (points.length > 1) {
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.percent)}`).join(' ');
    svg.append(el('path', { class: 'chart__area', d: `${line} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z` }));
    svg.append(el('path', { class: 'chart__line', d: line }));
  }

  // Repère vertical (survol)
  const crosshair = el('line', { class: 'chart__crosshair', y1: PAD.top, y2: PAD.top + innerH, visibility: 'hidden' });
  svg.append(crosshair);

  // Points (avec un anneau de la couleur du fond)
  const dots = points.map((p, i) => {
    const dot = el('circle', { class: 'chart__dot', cx: x(i), cy: y(p.percent), r: 4.5 });
    svg.append(dot);
    return dot;
  });

  plot.prepend(svg);
  Object.assign(state, { x, y, width, crosshair, dots });
}

export function mountLineChart(root) {
  const figure = root.querySelector('[data-chart]');
  if (!figure) return () => {};
  const points = JSON.parse(figure.dataset.chart);
  const plot = figure.querySelector('.chart__plot');
  const tooltip = figure.querySelector('.chart__tooltip');
  const state = { active: -1 };

  const show = (index) => {
    if (index < 0 || index >= points.length) return;
    state.active = index;
    const p = points[index];
    const px = state.x(index);
    state.crosshair.setAttribute('x1', px);
    state.crosshair.setAttribute('x2', px);
    state.crosshair.setAttribute('visibility', 'visible');
    state.dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
    const date = new Date(p.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    tooltip.innerHTML = `<strong>Session ${escapeHtml(p.number)}</strong> · ${escapeHtml(date)}<br>Score : ${escapeHtml(p.percent)} %`;
    tooltip.hidden = false;
    const left = Math.min(Math.max(px, 70), state.width - 70);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${state.y(p.percent) - 12}px`;
  };

  const hide = () => {
    state.active = -1;
    tooltip.hidden = true;
    state.crosshair?.setAttribute('visibility', 'hidden');
    state.dots?.forEach((dot) => dot.classList.remove('is-active'));
  };

  const nearest = (clientX) => {
    const offset = clientX - plot.getBoundingClientRect().left;
    let best = 0;
    points.forEach((_, i) => {
      if (Math.abs(state.x(i) - offset) < Math.abs(state.x(best) - offset)) best = i;
    });
    return best;
  };

  const onMove = (event) => show(nearest(event.clientX));
  const onKey = (event) => {
    if (event.key === 'ArrowRight') show(Math.min(points.length - 1, state.active + 1));
    else if (event.key === 'ArrowLeft') show(Math.max(0, state.active < 0 ? points.length - 1 : state.active - 1));
    else if (event.key === 'Escape') hide();
    else return;
    event.preventDefault();
  };
  const onFocus = () => show(points.length - 1);

  draw(plot, points, state);
  const observer = new ResizeObserver(() => {
    const active = state.active;
    draw(plot, points, state);
    if (active >= 0) show(active);
  });
  observer.observe(plot);

  plot.addEventListener('pointermove', onMove);
  plot.addEventListener('pointerleave', hide);
  plot.addEventListener('keydown', onKey);
  plot.addEventListener('focus', onFocus);
  plot.addEventListener('blur', hide);

  return () => {
    observer.disconnect();
    plot.removeEventListener('pointermove', onMove);
    plot.removeEventListener('pointerleave', hide);
    plot.removeEventListener('keydown', onKey);
    plot.removeEventListener('focus', onFocus);
    plot.removeEventListener('blur', hide);
  };
}
