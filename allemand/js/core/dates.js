/** Dates au format « AAAA-MM-JJ », dans le fuseau horaire de l'utilisateur. */

export function toDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDayKey(dayKey, days) {
  const [y, m, d] = dayKey.split('-').map(Number);
  return toDayKey(new Date(y, m - 1, d + days));
}
