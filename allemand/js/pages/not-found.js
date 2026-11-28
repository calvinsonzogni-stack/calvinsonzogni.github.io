import { html } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { emptyState } from '../ui/components.js';

export default {
  nav: null,
  title: 'Page introuvable',
  render() {
    return html`
      <section class="card">
        <h1 class="visually-hidden" tabindex="-1" data-page-title>Page introuvable</h1>
        ${emptyState({
          icon: 'map-pin',
          title: 'Cette page n’existe pas.',
          text: 'Retourne à l’accueil pour continuer ton apprentissage.',
          action: html`<a class="btn btn--primary" href="#/">${icon('home')} Accueil</a>`,
        })}
      </section>`;
  },
};
