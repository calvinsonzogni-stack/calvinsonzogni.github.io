/** Paramètres : niveau, objectif quotidien, prononciation, installation, réinitialisation. */
import { LEVELS } from '../../data/index.js';
import { html } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { pageHeader } from '../ui/components.js';

const GOALS = [5, 10, 15, 20, 30, 45];

function settingRow({ id, label, hint, control }) {
  return html`
    <div class="setting">
      <div class="setting__text">
        <label class="setting__label" for="${id}">${label}</label>
        ${hint ? html`<p class="setting__hint" id="${id}-hint">${hint}</p>` : ''}
      </div>
      <div class="setting__control">${control}</div>
    </div>`;
}

function installSection(install) {
  if (install.installed) {
    return html`<p class="muted">${icon('check-circle')} L’application est installée sur cet appareil.</p>`;
  }
  if (install.canPrompt) {
    return html`
      <p class="muted">Installe Allemand Express pour l’ouvrir comme une application, même hors connexion.</p>
      <button type="button" class="btn btn--secondary" data-action="install">${icon('download')} Installer l’application</button>`;
  }
  return html`
    <p class="muted">Pour l’installer sur ton téléphone : ouvre le menu du navigateur (ou le bouton Partager sur iPhone),
      puis choisis « Sur l’écran d’accueil ». L’application fonctionnera aussi hors connexion.</p>`;
}

export default {
  nav: 'settings',
  title: 'Paramètres',

  render({ state, audio, install, store }) {
    const { settings } = state;
    const audioAvailable = audio.isAvailable();

    return html`
      ${pageHeader({ icon: 'settings', title: 'Paramètres' })}
      <div class="stack stack--lg settings">
        <section class="card" aria-labelledby="profile-title">
          <h2 class="card-title" id="profile-title">${icon('user')} Profil</h2>
          ${settingRow({
            id: 'setting-level',
            label: 'Niveau actuel',
            hint: 'Les niveaux suivants arrivent bientôt.',
            control: html`
              <select id="setting-level" class="select" data-setting="level" aria-describedby="setting-level-hint">
                ${LEVELS.map((level) => html`
                  <option value="${level.id}" ${level.id === settings.level ? html`selected` : ''} ${level.available ? '' : html`disabled`}>
                    ${level.label} – ${level.name}${level.available ? '' : ' (bientôt)'}
                  </option>`)}
              </select>`,
          })}
          ${settingRow({
            id: 'setting-goal',
            label: 'Objectif quotidien',
            hint: 'Temps d’entraînement actif visé chaque jour.',
            control: html`
              <select id="setting-goal" class="select" data-setting="dailyGoalMinutes" aria-describedby="setting-goal-hint">
                ${GOALS.map((minutes) => html`
                  <option value="${minutes}" ${minutes === settings.dailyGoalMinutes ? html`selected` : ''}>${minutes} minutes</option>`)}
              </select>`,
          })}
        </section>

        <section class="card" aria-labelledby="audio-title">
          <h2 class="card-title" id="audio-title">${icon('volume')} Prononciation</h2>
          ${settingRow({
            id: 'setting-audio',
            label: 'Écouter les phrases allemandes',
            hint: audioAvailable
              ? 'Affiche le bouton 🔊 à côté des phrases et des mots allemands.'
              : 'La synthèse vocale n’est pas disponible sur ce navigateur.',
            control: html`
              <span class="switch">
                <input id="setting-audio" type="checkbox" role="switch" data-setting="audio"
                  ${settings.audio && audioAvailable ? html`checked` : ''} ${audioAvailable ? '' : html`disabled`}
                  aria-describedby="setting-audio-hint">
                <span class="switch__track"></span>
              </span>`,
          })}
          ${settingRow({
            id: 'setting-phonetic',
            label: 'Afficher la prononciation écrite',
            hint: 'Écrit sous chaque phrase allemande comment la prononcer, avec les sons du français (ex. ich’ GUÉ-e).',
            control: html`
              <span class="switch">
                <input id="setting-phonetic" type="checkbox" role="switch" data-setting="phonetic"
                  ${settings.phonetic ? html`checked` : ''} aria-describedby="setting-phonetic-hint">
                <span class="switch__track"></span>
              </span>`,
          })}
          ${audioAvailable ? html`
            <button type="button" class="btn btn--secondary btn--sm" data-speak="Guten Tag! Ich lerne Deutsch.">
              ${icon('volume')} Tester la voix
            </button>` : ''}
        </section>

        <section class="card" aria-labelledby="app-title">
          <h2 class="card-title" id="app-title">${icon('download')} Application</h2>
          <div class="stack">${installSection(install)}</div>
          ${store.persistent ? '' : html`
            <p class="field-error">${icon('alert')} Ton navigateur bloque l’enregistrement : ta progression sera perdue à la fermeture.</p>`}
        </section>

        <section class="card card--danger" aria-labelledby="reset-title">
          <h2 class="card-title" id="reset-title">${icon('retry')} Réinitialiser ma progression</h2>
          <p class="muted">Efface tes résultats, ta série, tes statistiques et la session en cours. Tes réglages sont conservés.</p>
          <div class="actions"><button type="button" class="btn btn--danger" data-action="ask-reset">Réinitialiser</button></div>
        </section>
      </div>

      <dialog class="dialog" id="reset-dialog" aria-labelledby="reset-dialog-title" aria-describedby="reset-dialog-text">
        <form method="dialog">
          <h2 class="dialog__title" id="reset-dialog-title">Tout recommencer ?</h2>
          <p class="dialog__text" id="reset-dialog-text">Toute ta progression sera définitivement effacée. Cette action est irréversible.</p>
          <div class="actions actions--end">
            <button class="btn btn--secondary" value="cancel" autofocus>Annuler</button>
            <button class="btn btn--primary" value="confirm">Oui, réinitialiser</button>
          </div>
        </form>
      </dialog>`;
  },

  mount(root, { store, install, toast, rerender }) {
    const dialog = root.querySelector('#reset-dialog');

    const onChange = (event) => {
      const field = event.target.closest('[data-setting]');
      if (!field) return;
      const key = field.dataset.setting;
      const value = field.type === 'checkbox' ? field.checked : field.value;
      store.update((state) => {
        state.settings[key] = key === 'dailyGoalMinutes' ? Number(value) : value;
      });
      toast('Réglage enregistré');
    };

    const onClick = async (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action === 'ask-reset') dialog.showModal();
      if (action === 'install') {
        await install.prompt();
        rerender();
      }
    };

    const onClose = () => {
      if (dialog.returnValue !== 'confirm') return;
      store.reset({ keepSettings: true });
      toast('Progression réinitialisée');
      rerender({ focus: '[data-page-title]' });
    };

    root.addEventListener('change', onChange);
    root.addEventListener('click', onClick);
    dialog.addEventListener('close', onClose);
    return () => {
      root.removeEventListener('change', onChange);
      root.removeEventListener('click', onClick);
      dialog.removeEventListener('close', onClose);
    };
  },
};
