/**
 * Rendu HTML sûr.
 *
 * `html` est une étiquette de gabarit : toute valeur insérée est échappée,
 * sauf si elle provient déjà de `html` ou de `raw`. Les textes écrits par le
 * modèle ou par l'utilisateur ne peuvent donc jamais injecter de HTML.
 */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

class SafeHtml {
  constructor(value) {
    this.value = value;
  }

  toString() {
    return this.value;
  }
}

/** Marque une chaîne comme HTML de confiance (icônes SVG internes uniquement). */
export function raw(value) {
  return new SafeHtml(String(value));
}

function serialize(value) {
  if (value === null || value === undefined || value === false) return '';
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(serialize).join('');
  return escapeHtml(value);
}

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((value, i) => {
    out += serialize(value) + strings[i + 1];
  });
  return new SafeHtml(out);
}

/** Classes conditionnelles : cx('btn', isActive && 'is-active'). */
export function cx(...names) {
  return names.filter(Boolean).join(' ');
}

export function render(target, content) {
  target.innerHTML = serialize(content);
}

/** Crée un élément à partir de HTML sûr. */
export function fragment(content) {
  const template = document.createElement('template');
  template.innerHTML = serialize(content).trim();
  return template.content.firstElementChild;
}

/** Délégation d'événements : un seul écouteur pour tous les éléments [data-action]. */
export function onAction(root, eventName, handlers) {
  const listener = (event) => {
    const trigger = event.target.closest('[data-action]');
    if (!trigger || !root.contains(trigger)) return;
    const handler = handlers[trigger.dataset.action];
    if (handler) handler(event, trigger);
  };
  root.addEventListener(eventName, listener);
  return () => root.removeEventListener(eventName, listener);
}

export function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count > 1 ? pluralForm : singular}`;
}

const numberFormat = new Intl.NumberFormat('fr-FR');

export function formatNumber(value) {
  return numberFormat.format(value);
}
