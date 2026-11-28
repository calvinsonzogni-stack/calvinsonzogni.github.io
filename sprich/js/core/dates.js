/**
 * Dates et durées, en heure locale et en français.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** « 2026-11-28 » en heure locale. */
export function dayKey(time) {
  const date = new Date(time);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function startOfDay(time) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Lundi 0 h de la semaine de `time`. */
export function startOfWeek(time) {
  const date = new Date(startOfDay(time));
  const offset = (date.getDay() + 6) % 7; // lundi = 0
  date.setDate(date.getDate() - offset);
  return date.getTime();
}

/** Les `count` derniers jours (le plus ancien en premier), aujourd'hui inclus. */
export function lastDays(now, count) {
  const days = [];
  const today = new Date(startOfDay(now));
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    days.push(date.getTime());
  }
  return days;
}

/** 4 h 32 · 12 min · < 1 min */
export function formatDuration(ms) {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return ms > 0 ? '< 1 min' : '0 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${String(rest).padStart(2, '0')}` : `${hours} h`;
}

const clockFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const weekdayFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });
const shortDateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const shortWeekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });

export function formatClock(time) {
  return clockFormat.format(time);
}

export function formatWeekdayShort(time) {
  return shortWeekday.format(time).replace('.', '');
}

/** à l'instant · il y a 5 min · 14:32 · hier · mardi · 3 nov. */
export function formatRelative(time, now = Date.now()) {
  const diff = now - time;
  if (diff < 60_000) return 'à l’instant';
  if (diff < 60 * 60_000) return `il y a ${Math.floor(diff / 60_000)} min`;
  const today = startOfDay(now);
  if (time >= today) return formatClock(time);
  if (time >= today - DAY_MS) return 'hier';
  if (time >= today - 6 * DAY_MS) return weekdayFormat.format(time);
  return shortDateFormat.format(time);
}

/** Libellé d'un séparateur de jour dans une conversation. */
export function formatDayLabel(time, now = Date.now()) {
  const today = startOfDay(now);
  if (time >= today) return 'Aujourd’hui';
  if (time >= today - DAY_MS) return 'Hier';
  const label = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(time);
  return label.charAt(0).toUpperCase() + label.slice(1);
}
