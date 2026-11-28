/**
 * Paramètres : niveau, traductions, audio, corrections, thème, connexion, données.
 * Chaque réglage est enregistré immédiatement.
 */
import { html, onAction, render, cx } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { confirmDialog, levelSegmented, pageHeader, segmented, selectSegment, SPEEDS, toggle } from '../ui/components.js';
import { getLevel } from '../../data/index.js';
import { API_BASE_URL } from '../config.js';

const THEMES = [
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
  { value: 'system', label: 'Système' },
];

const GENDERS = [
  { value: '', label: 'Neutre' },
  { value: 'f', label: 'Féminin' },
  { value: 'm', label: 'Masculin' },
];

const RATE_LABELS = { 0.75: '🐢 0,75×', 1: '▶ 1×', 1.25: '⚡ 1,25×' };

const CORRECTIONS = [
  { value: 'after', label: 'Après la conversation', hint: 'Recommandé : rien ne t’interrompt, tout est dans le bilan.' },
  { value: 'subtle', label: 'Discrètes pendant la conversation', hint: 'Un petit point apparaît à côté d’un message à améliorer ; touche-le pour voir la suggestion.' },
];

function connectionLine(state) {
  const labels = {
    unknown: 'Pas encore vérifiée',
    checking: 'Vérification…',
    ok: 'Connecté au serveur de conversation',
    not_ready: 'Serveur joignable, mais sans clé API',
    error: state.error?.message ?? 'Serveur injoignable',
  };
  const tone = state.status === 'ok' ? 'is-ok' : state.status === 'error' || state.status === 'not_ready' ? 'is-error' : '';
  return html`<span class="${cx('connection-status', tone)}" role="status">${state.status === 'checking' ? html`<span class="spinner"></span>` : html`<span class="connection-status__dot"></span>`}${labels[state.status]}</span>`;
}

function voiceOptions(ctx) {
  const { voiceURI } = ctx.state.settings;
  return html`
    <option value="" ${voiceURI ? '' : 'selected'}>Automatique (selon la personne)</option>
    ${ctx.speech.voices.map((voice) => html`<option value="${voice.voiceURI}" ${voice.voiceURI === voiceURI ? 'selected' : ''}>${voice.name} (${voice.lang})</option>`)}`;
}

export default {
  nav: 'settings',
  title: 'Paramètres',

  render(ctx) {
    const { settings } = ctx.state;
    const connection = ctx.connection.state;
    const showAccessCode = connection.accessCodeRequired || Boolean(settings.accessCode);

    return html`
      <div class="page page--narrow">
        ${pageHeader({ title: 'Paramètres' })}

        <h2 class="group-title">Niveau</h2>
        <div class="group">
          <div class="row row--stack">
            ${levelSegmented(settings.level, { block: true })}
            <p class="row__hint" data-level-summary>${getLevel(settings.level).name} · ${getLevel(settings.level).summary}</p>
          </div>
        </div>
        <p class="group-note">Pour les nouvelles conversations. Tu peux aussi le changer pendant une discussion.</p>

        <h2 class="group-title">Traductions</h2>
        <div class="group">
          <div class="row">
            <div class="row__main">
              <p class="row__label">Afficher automatiquement</p>
              <p class="row__hint">Par défaut, elles restent cachées : essaie d’abord de comprendre.</p>
            </div>
            ${toggle({ checked: settings.autoTranslate, action: 'auto-translate', label: 'Afficher automatiquement les traductions' })}
          </div>
          <div class="row row--stack">
            <div>
              <p class="row__label">Accords en français</p>
              <p class="row__hint">Pour des traductions comme « tu es allée » ou « tu es allé ».</p>
            </div>
            ${segmented({ name: 'gender', label: 'Accords en français', action: 'gender', value: settings.learnerGender, options: GENDERS, block: true })}
          </div>
        </div>

        <h2 class="group-title">Audio</h2>
        <div class="group">
          ${ctx.speech.isAvailable() ? html`
            <div class="row row--stack">
              <p class="row__label">Vitesse de lecture</p>
              ${segmented({ name: 'speed', label: 'Vitesse de lecture', action: 'speed', value: String(settings.speechRate), options: SPEEDS.map((speed) => ({ value: speed.value, label: RATE_LABELS[speed.value], title: speed.label })), block: true })}
            </div>
            <div class="row row--stack">
              <label class="field">
                <span class="row__label">Voix</span>
                <select class="select" data-voice>${voiceOptions(ctx)}</select>
              </label>
              <div class="cluster">
                <button type="button" class="btn btn--soft btn--sm" data-speak="Hallo! Schön, dich kennenzulernen. Wie geht's dir heute?" data-speak-id="voice-test">${icon('volume')} Tester la voix</button>
                <span class="row__hint">Les voix dépendent de ton appareil. Les plus naturelles sont souvent « Premium », « Natural » ou « Google ».</span>
              </div>
            </div>` : html`
            <div class="row"><p class="row__hint">${icon('info')} Ton navigateur ne propose pas de lecture à voix haute.</p></div>`}
        </div>

        <h2 class="group-title">Corrections</h2>
        <div class="group" role="radiogroup" aria-label="Corrections">
          ${CORRECTIONS.map((option) => html`
            <button type="button" class="row radio-row" role="radio" aria-checked="${String(settings.corrections === option.value)}" data-action="corrections" data-value="${option.value}">
              <span class="radio-mark">${icon('check')}</span>
              <span class="row__main"><span class="row__label" style="display:block">${option.label}</span><span class="row__hint" style="display:block">${option.hint}</span></span>
            </button>`)}
        </div>
        <p class="group-note">Les personnages ne te corrigent jamais pendant la conversation.</p>

        <h2 class="group-title">Thème</h2>
        <div class="group">
          <div class="row row--stack">
            ${segmented({ name: 'theme', label: 'Thème', action: 'theme', value: settings.theme, options: THEMES, block: true })}
          </div>
        </div>

        <h2 class="group-title">Connexion</h2>
        <div class="group">
          <div class="row">
            <div class="row__main" data-connection>${connectionLine(connection)}</div>
            <button type="button" class="btn btn--soft btn--sm" data-action="check">${icon('retry')} Tester</button>
          </div>
          <div class="row row--stack">
            <label class="field">
              <span class="row__label">Adresse du serveur</span>
              <input class="input" type="url" inputmode="url" data-setting="apiBaseUrl" value="${settings.apiBaseUrl}" placeholder="${API_BASE_URL || 'Même adresse que l’application'}" autocomplete="off" spellcheck="false">
            </label>
            <p class="row__hint">À remplir seulement si le serveur de conversation est hébergé ailleurs que l’application (voir le README).</p>
          </div>
          <div class="row row--stack" data-access-row ${showAccessCode ? '' : 'hidden'}>
            <label class="field">
              <span class="row__label">Code d’accès</span>
              <input class="input" type="password" data-setting="accessCode" value="${settings.accessCode}" autocomplete="off" placeholder="Fourni par la personne qui gère le serveur">
            </label>
          </div>
        </div>
        <p class="group-note">${icon('lock', { className: 'icon--inline' })} Aucune clé secrète n’est stockée dans l’application : elle reste sur le serveur.</p>

        <h2 class="group-title">Mes données</h2>
        <div class="group">
          <div class="row row--stack">
            <p class="row__hint">Tout est enregistré dans ce navigateur, sans compte. Exporte une sauvegarde pour changer d’appareil.</p>
            <div class="settings-actions">
              <button type="button" class="btn btn--soft btn--sm" data-action="export">${icon('download')} Exporter</button>
              <label class="btn btn--soft btn--sm">${icon('upload')} Importer<input type="file" accept="application/json,.json" data-import hidden></label>
              <button type="button" class="btn btn--danger btn--sm" data-action="reset">${icon('trash')} Tout effacer</button>
            </div>
          </div>
        </div>
        ${ctx.store.persistent ? '' : html`<p class="notice notice--warning" style="margin-top: var(--space-3)">${icon('alert')} Ce navigateur bloque l’enregistrement : tes données seront perdues en fermant la page.</p>`}

        <p class="about">Sprich mit Deutschland · conversations incarnées par Claude (Anthropic).<br>Les personnages sont fictifs.</p>
      </div>`;
  },

  mount(view, ctx) {
    const save = (mutator) => ctx.store.update((state) => mutator(state.settings));

    const offConnection = ctx.connection.subscribe((state) => {
      render(view.querySelector('[data-connection]'), connectionLine(state));
      if (state.accessCodeRequired) view.querySelector('[data-access-row]').hidden = false;
    });
    const offVoices = ctx.speech.subscribe((event) => {
      const select = view.querySelector('[data-voice]');
      if (event.type === 'voices' && select) render(select, voiceOptions(ctx));
    });
    if (ctx.connection.state.status === 'unknown') ctx.connection.check();

    view.querySelector('[data-voice]')?.addEventListener('change', (event) => save((settings) => {
      settings.voiceURI = event.target.value;
    }));

    let typingTimer = null;
    view.querySelectorAll('[data-setting]').forEach((input) => {
      input.addEventListener('input', () => {
        const value = input.value.trim();
        save((settings) => {
          settings[input.dataset.setting] = input.dataset.setting === 'apiBaseUrl' ? value.replace(/\/+$/, '') : value;
        });
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => ctx.connection.check(), 700);
      });
    });

    view.querySelector('[data-import]').addEventListener('change', async (event) => {
      const [file] = event.target.files;
      event.target.value = '';
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const confirmed = await confirmDialog({
          title: 'Remplacer tes données ?',
          message: 'Les conversations, le vocabulaire et les réglages de ce navigateur seront remplacés par ceux de la sauvegarde.',
          confirmLabel: 'Importer',
        });
        if (!confirmed) return;
        ctx.store.importData(data);
        ctx.applyTheme();
        ctx.toast('Sauvegarde importée');
        ctx.rerender();
      } catch (error) {
        ctx.toast(error instanceof SyntaxError ? 'Ce fichier n’est pas lisible.' : error.message);
      }
    });

    const offActions = onAction(view, 'click', {
      'set-level': (event, button) => {
        save((settings) => {
          settings.level = button.dataset.value;
        });
        selectSegment(view, 'level', button.dataset.value);
        const level = getLevel(button.dataset.value);
        view.querySelector('[data-level-summary]').textContent = `${level.name} · ${level.summary}`;
      },
      'auto-translate': (event, button) => {
        const checked = button.getAttribute('aria-checked') !== 'true';
        save((settings) => {
          settings.autoTranslate = checked;
        });
        button.setAttribute('aria-checked', String(checked));
      },
      gender: (event, button) => {
        save((settings) => {
          settings.learnerGender = button.dataset.value;
        });
        selectSegment(view, 'gender', button.dataset.value);
      },
      speed: (event, button) => {
        save((settings) => {
          settings.speechRate = Number(button.dataset.value);
        });
        selectSegment(view, 'speed', button.dataset.value);
      },
      corrections: (event, button) => {
        save((settings) => {
          settings.corrections = button.dataset.value;
        });
        view.querySelectorAll('[data-action="corrections"]').forEach((option) => option.setAttribute('aria-checked', String(option === button)));
      },
      theme: (event, button) => {
        save((settings) => {
          settings.theme = button.dataset.value;
        });
        selectSegment(view, 'theme', button.dataset.value);
        ctx.applyTheme();
      },
      check: () => ctx.connection.check(),
      export: () => {
        const blob = new Blob([JSON.stringify(ctx.store.exportData(), null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `sprich-mit-deutschland-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      reset: async () => {
        const confirmed = await confirmDialog({
          title: 'Tout effacer ?',
          message: 'Conversations, vocabulaire et progression seront définitivement supprimés de ce navigateur. Tes réglages sont conservés.',
          confirmLabel: 'Tout effacer',
          danger: true,
        });
        if (!confirmed) return;
        ctx.store.reset({ keepSettings: true });
        ctx.toast('Données effacées');
        ctx.navigate('/');
      },
    });

    return () => {
      offActions();
      offConnection();
      offVoices();
      clearTimeout(typingTimer);
    };
  },
};
