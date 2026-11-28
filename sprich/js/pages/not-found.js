import { html } from '../ui/dom.js';
import { emptyState } from '../ui/components.js';

export default {
  nav: null,
  title: 'Page introuvable',
  render() {
    return html`
      <div class="page page--narrow">
        <h1 class="visually-hidden" tabindex="-1" data-page-title>Page introuvable</h1>
        ${emptyState({ emoji: '🧭', title: 'Hoppla ! Cette page n’existe pas.', text: 'Le lien est peut-être ancien. Reviens à l’accueil pour continuer.', action: { href: '#/', label: 'Retour à l’accueil' } })}
      </div>`;
  },
};
