// Menus, profil, rang, salons en ligne et lancement des parties.
import {
  VERSION, AGENTS, AGENT_ORDER, ROLES, DIFFICULTIES, FORMATS, BOT_NAMES, TEAM_SIZE, rankInfo,
} from './config.js';
import { MAPS, MAP_ORDER } from './maps.js';
import { Game } from './game.js';
import { Audio } from './audio.js';
import { NetHost, NetClient, netError } from './net.js';
import { DEFAULT_BINDS, BIND_LABELS, keyLabel } from './input.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------------------------------------------------------------------------
// Stockage local (protégé : navigation privée, stockage bloqué…)
const store = {
  get(k, fallback) { try { const v = localStorage.getItem('axiom.' + k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem('axiom.' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
};

const DEFAULT_SETTINGS = {
  sens: 0.5, scopeSens: 1.0, fov: 103, volume: 0.7, quality: 'medium', showFps: true, invertY: false, fullscreen: true,
  crosshair: { color: '#3fe0c8', length: 5, gap: 3, thickness: 2, outline: true, dot: false },
  binds: { ...DEFAULT_BINDS },
};

const settings = Object.assign(structuredClone(DEFAULT_SETTINGS), store.get('settings', {}));
settings.crosshair = { ...DEFAULT_SETTINGS.crosshair, ...settings.crosshair };
settings.binds = { ...DEFAULT_BINDS, ...settings.binds };
const profile = Object.assign({ name: 'Joueur', rr: 0, peak: 0, matches: 0, wins: 0, agent: 'kael', history: [], map: 'kasbah', difficulty: 1, format: 'standard' }, store.get('profile', {}));
const saveSettings = () => store.set('settings', settings);
const saveProfile = () => store.set('profile', profile);

const audio = new Audio(settings);
window.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
window.addEventListener('keydown', () => audio.unlock(), { capture: true });

const app = $('#app');
const canvas = $('#game');
const hudRoot = $('#hud');
const pause = $('#pause');

let game = null;
let net = null;          // NetHost ou NetClient
let lobby = null;        // état du salon (hôte) ou copie reçue (client)
let myLobbyId = null;
let lastConfig = null;

// ---------------------------------------------------------------------------
// Composants
function rankBadge(rr, big = false) {
  const r = rankInfo(rr);
  const pct = r.top ? 100 : r.rr;
  return `<div class="rank ${big ? 'big' : ''}" style="--rc:${r.color}"><div class="rank-gem"><span>${esc(r.name[0])}${r.division || ''}</span></div>
    <div class="rank-info"><b>${esc(r.label)}</b><div class="rank-bar"><i style="width:${pct}%"></i></div><small>${r.top ? `${r.rr} RR` : `${r.rr} / 100 RR`}</small></div></div>`;
}

function header(title, back = true) {
  return `<header class="topbar">${back ? '<button class="btn ghost back" data-go="home">← Retour</button>' : ''}<h2>${esc(title)}</h2><div class="spacer"></div>${rankBadge(profile.rr)}</header>`;
}

function agentCard(id, selected, taken = false) {
  const a = AGENTS[id], role = ROLES[a.role];
  return `<button class="agent-card ${selected ? 'sel' : ''} ${taken ? 'taken' : ''}" data-agent="${id}" style="--ag:${a.color}" ${taken ? 'disabled' : ''}>
    <span class="ac-emblem">${esc(a.name.slice(0, 2).toUpperCase())}</span><span class="ac-name">${esc(a.name)}</span><span class="ac-role" style="color:${role.color}">${esc(role.name)}</span></button>`;
}

function agentDetail(id) {
  const a = AGENTS[id], role = ROLES[a.role];
  const keys = { C: settings.binds.abilC, Q: settings.binds.abilQ, E: settings.binds.abilE, X: settings.binds.abilX };
  return `<div class="agent-detail" style="--ag:${a.color}"><div class="ad-head"><span class="ac-emblem big">${esc(a.name.slice(0, 2).toUpperCase())}</span>
    <div><h3>${esc(a.name)}</h3><span class="ac-role" style="color:${role.color}">${esc(role.name)}</span><p>${esc(a.bio)}</p></div></div>
    <ul class="ad-abil">${['C', 'Q', 'E', 'X'].map((k) => { const ab = a.abilities[k]; return `<li><span class="key">${esc(keyLabel(keys[k]))}</span><div><b>${esc(ab.name)}</b> <small>${k === 'X' ? `${ab.ult} points d'ultime` : ab.cost ? `¤ ${ab.cost} · ${ab.max} max` : `offerte · ${ab.max} max`}</small><p>${esc(ab.desc)}</p></div></li>`; }).join('')}</ul></div>`;
}

function mapCard(id, selected) {
  const m = MAPS[id];
  return `<button class="map-card ${selected ? 'sel' : ''} map-${id}" data-map="${id}"><span class="mc-name">${esc(m.name)}</span><span class="mc-tag">${esc(m.tagline)}</span></button>`;
}

function diffCard(d, selected, ranked) {
  return `<button class="diff-card ${selected ? 'sel' : ''}" data-diff="${d.id}" style="--dc:${d.color}"><b>${esc(d.name)}</b><small>${esc(d.desc)}</small>
    ${ranked ? `<span class="rr-line"><span class="up">+${d.rrWin}</span> / <span class="down">−${d.rrLoss}</span> RR</span>` : ''}</button>`;
}

// ---------------------------------------------------------------------------
// Écrans
const screens = {
  home() {
    const r = rankInfo(profile.rr);
    const wr = profile.matches ? Math.round((profile.wins / profile.matches) * 100) : 0;
    app.innerHTML = `
    <div class="home">
      <div class="home-left">
        <div class="logo"><span class="logo-mark"></span>AXIOM<small>Tactique 5v5</small></div>
        <nav class="home-nav">
          <button class="nav-btn primary" data-go="setup" data-mode="ranked"><b>Classé</b><small>Grimpe les rangs contre des bots · 4 difficultés</small></button>
          <button class="nav-btn" data-go="setup" data-mode="unrated"><b>Non classé</b><small>Une partie libre, sans enjeu de rang</small></button>
          <button class="nav-btn" data-go="online"><b>Entre amis</b><small>Salon en ligne avec un code · complété par des bots</small></button>
          <div class="nav-row">
            <button class="nav-btn small" data-go="agents"><b>Agents</b></button>
            <button class="nav-btn small" data-go="career"><b>Carrière</b></button>
            <button class="nav-btn small" data-go="settings"><b>Paramètres</b></button>
            <button class="nav-btn small" data-go="howto"><b>Commandes</b></button>
          </div>
        </nav>
      </div>
      <div class="home-right">
        <div class="player-card">
          <label class="name-field">Pseudo<input id="pname" maxlength="16" value="${esc(profile.name)}" spellcheck="false"></label>
          ${rankBadge(profile.rr, true)}
          <div class="pc-stats"><div><b>${profile.matches}</b><small>Parties</small></div><div><b>${wr}%</b><small>Victoires</small></div><div><b>${esc(rankInfo(profile.peak).label)}</b><small>Meilleur rang</small></div></div>
          <p class="pc-hint">Rang actuel : <b style="color:${r.color}">${esc(r.label)}</b>. Gagne en classé pour monter ; plus la difficulté est haute, plus chaque victoire rapporte.</p>
        </div>
        <p class="legal">AXIOM v${VERSION} — jeu original de tir tactique : agents, cartes et armes inventés pour ce projet.</p>
      </div>
    </div>`;
    $('#pname').addEventListener('change', (e) => { profile.name = e.target.value.trim().slice(0, 16) || 'Joueur'; saveProfile(); });
  },

  setup(mode) {
    const ranked = mode === 'ranked';
    const state = { mode, map: profile.map, difficulty: profile.difficulty, format: profile.format, agent: profile.agent };
    const render = () => {
      app.innerHTML = `${header(ranked ? 'Partie classée' : 'Partie non classée')}
      <div class="setup">
        <section><h4>Carte</h4><div class="maps">${MAP_ORDER.map((id) => mapCard(id, id === state.map)).join('')}</div><p class="muted">${esc(MAPS[state.map].desc)}</p></section>
        <section><h4>Difficulté des bots</h4><div class="diffs">${DIFFICULTIES.map((d) => diffCard(d, d.id === state.difficulty, ranked)).join('')}</div></section>
        <section><h4>Format</h4><div class="formats">${Object.values(FORMATS).map((f) => `<button class="fmt ${f.id === state.format ? 'sel' : ''}" data-fmt="${f.id}"><b>${f.name}</b><small>${f.desc}${ranked && f.id === 'rapide' ? ' · RR divisés par deux' : ''}</small></button>`).join('')}</div></section>
        <section class="agent-section"><h4>Agent</h4><div class="agents-grid">${AGENT_ORDER.map((id) => agentCard(id, id === state.agent)).join('')}</div>${agentDetail(state.agent)}</section>
        <div class="setup-go"><button class="btn primary big" id="go">Lancer la partie</button></div>
      </div>`;
      for (const b of app.querySelectorAll('[data-map]')) b.onclick = () => { state.map = b.dataset.map; audio.ui(); render(); };
      for (const b of app.querySelectorAll('[data-diff]')) b.onclick = () => { state.difficulty = +b.dataset.diff; audio.ui(); render(); };
      for (const b of app.querySelectorAll('[data-fmt]')) b.onclick = () => { state.format = b.dataset.fmt; audio.ui(); render(); };
      for (const b of app.querySelectorAll('[data-agent]')) b.onclick = () => { state.agent = b.dataset.agent; audio.ui(); render(); };
      $('#go').onclick = () => {
        Object.assign(profile, { map: state.map, difficulty: state.difficulty, format: state.format, agent: state.agent });
        saveProfile();
        startSolo(state);
      };
    };
    render();
  },

  agents() {
    let sel = profile.agent;
    const render = () => {
      app.innerHTML = `${header('Agents')}<div class="agents-page"><div class="agents-grid">${AGENT_ORDER.map((id) => agentCard(id, id === sel)).join('')}</div>${agentDetail(sel)}
      <div class="roles">${Object.values(ROLES).map((r) => `<div class="role"><b style="color:${r.color}">${esc(r.name)}</b><small>${esc(r.desc)}</small></div>`).join('')}</div></div>`;
      for (const b of app.querySelectorAll('[data-agent]')) b.onclick = () => { sel = b.dataset.agent; profile.agent = sel; saveProfile(); audio.ui(); render(); };
    };
    render();
  },

  career() {
    const rows = profile.history.slice().reverse().map((h) => `<tr class="${h.won ? 'w' : 'l'}"><td>${new Date(h.date).toLocaleDateString('fr-FR')}</td><td>${esc(MAPS[h.map]?.name || h.map)}</td>
      <td>${h.mode === 'ranked' ? 'Classé' : h.mode === 'custom' ? 'Amis' : 'Non classé'}</td><td>${esc(DIFFICULTIES[h.difficulty]?.name || '')}</td><td><b>${h.won ? 'Victoire' : 'Défaite'}</b> ${h.score.join(' – ')}</td>
      <td>${esc(AGENTS[h.agent]?.name || '')}</td><td>${h.k}/${h.d}/${h.a}</td><td>${h.acs}</td><td>${h.rr != null ? `<span class="${h.rr >= 0 ? 'up' : 'down'}">${h.rr >= 0 ? '+' : ''}${h.rr}</span>` : ''}</td></tr>`).join('');
    app.innerHTML = `${header('Carrière')}<div class="career">
      <div class="career-top">${rankBadge(profile.rr, true)}<div class="pc-stats"><div><b>${profile.matches}</b><small>Parties</small></div><div><b>${profile.wins}</b><small>Victoires</small></div><div><b>${esc(rankInfo(profile.peak).label)}</b><small>Meilleur rang</small></div></div></div>
      ${rows ? `<table class="hist"><thead><tr><th>Date</th><th>Carte</th><th>Mode</th><th>Bots</th><th>Résultat</th><th>Agent</th><th>É/M/A</th><th>ACS</th><th>RR</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="muted center">Aucune partie jouée pour l\'instant.</p>'}
      <div class="center"><button class="btn danger" id="reset">Réinitialiser le profil</button></div></div>`;
    $('#reset').onclick = () => {
      if (!confirm('Effacer ton rang et ton historique ?')) return;
      Object.assign(profile, { rr: 0, peak: 0, matches: 0, wins: 0, history: [] });
      saveProfile(); go('career');
    };
  },

  howto() {
    const b = settings.binds;
    const line = (k, label) => `<li><span class="key">${esc(keyLabel(b[k]))}</span>${esc(label)}</li>`;
    app.innerHTML = `${header('Commandes et règles')}<div class="howto">
      <section><h4>Déplacement</h4><ul class="keys">
        <li><span class="key">${esc(keyLabel(b.forward))}${esc(keyLabel(b.left))}${esc(keyLabel(b.back))}${esc(keyLabel(b.right))}</span>Se déplacer</li>
        ${line('jump', 'Sauter')}${line('crouch', 'S\'accroupir (plus précis)')}${line('walk', 'Marcher : silencieux')}</ul></section>
      <section><h4>Combat</h4><ul class="keys"><li><span class="key">Clic G</span>Tirer</li><li><span class="key">Clic D</span>Viser / lunette</li>
        ${line('reload', 'Recharger')}${line('slot1', 'Arme principale')}${line('slot2', 'Arme secondaire')}${line('slot3', 'Couteau')}${line('drop', 'Lâcher l\'arme')}</ul></section>
      <section><h4>Compétences et objectif</h4><ul class="keys">${line('abilC', 'Compétence 1')}${line('abilQ', 'Compétence 2')}${line('abilE', 'Signature (offerte chaque manche)')}${line('abilX', 'Ultime')}
        ${line('interact', 'Maintenir : poser / désamorcer le spike · ramasser une arme')}${line('buy', 'Boutique (phase d\'achat)')}${line('score', 'Tableau des scores')}${line('map', 'Grande carte')}</ul></section>
      <section class="rules"><h4>Règles</h4><p>Deux équipes de 5. L'attaque doit <b>poser le spike</b> sur un site et le protéger jusqu'à l'explosion (45 s). La défense doit l'en empêcher ou le <b>désamorcer</b> (7 s, la moitié est sauvegardée). Éliminer toute l'équipe adverse gagne aussi la manche.</p>
      <p>Chaque manche commence par une <b>phase d'achat</b> : armes, boucliers et compétences. Les crédits viennent des éliminations, des victoires et des défaites (bonus croissant en cas de défaites successives). Les survivants conservent leur équipement.</p>
      <p>Tirer en courant est très imprécis : arrête-toi, ou accroupis-toi, pour être précis. Les premières balles d'une rafale sont les plus précises.</p>
      <p>Format Standard : premier à 13 manches, changement de camp après 12. À 12–12, prolongations : il faut deux manches d'écart.</p></section>
    </div>`;
  },

  settings(fromGame = false) {
    const s = settings;
    const c = s.crosshair;
    const binds = Object.keys(BIND_LABELS).map((k) => `<div class="bind"><span>${esc(BIND_LABELS[k])}</span><button class="key-btn" data-bind="${k}">${esc(keyLabel(s.binds[k]))}</button></div>`).join('');
    const html = `${fromGame ? '<header class="topbar"><h2>Paramètres</h2><div class="spacer"></div><button class="btn primary" id="closeSettings">Fermer</button></header>' : header('Paramètres')}
    <div class="settings">
      <section><h4>Souris et vue</h4>
        ${slider('sens', 'Sensibilité', s.sens, 0.05, 3, 0.01)}
        ${slider('scopeSens', 'Sensibilité en lunette', s.scopeSens, 0.2, 2, 0.01)}
        ${slider('fov', 'Champ de vision horizontal', s.fov, 80, 115, 1, '°')}
        <label class="check"><input type="checkbox" data-set="invertY" ${s.invertY ? 'checked' : ''}> Inverser l'axe vertical</label>
      </section>
      <section><h4>Image et son</h4>
        ${slider('volume', 'Volume', s.volume, 0, 1, 0.01)}
        <label class="select">Qualité graphique <select data-set="quality"><option value="low" ${s.quality === 'low' ? 'selected' : ''}>Basse (rapide)</option><option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>Moyenne</option><option value="high" ${s.quality === 'high' ? 'selected' : ''}>Haute</option></select></label>
        <label class="check"><input type="checkbox" data-set="showFps" ${s.showFps ? 'checked' : ''}> Afficher les FPS et le ping</label>
        <label class="check"><input type="checkbox" data-set="fullscreen" ${s.fullscreen ? 'checked' : ''}> Plein écran au lancement d'une partie</label>
        <p class="muted small">La qualité graphique s'applique à la prochaine partie.</p>
      </section>
      <section><h4>Réticule</h4>
        <div class="ch-preview"><div class="crosshair" id="chPrev"><i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i><i class="d"></i></div></div>
        <label class="select">Couleur <input type="color" data-ch="color" value="${c.color}"></label>
        ${slider('ch.length', 'Longueur', c.length, 0, 14, 1, 'px')}
        ${slider('ch.gap', 'Écart', c.gap, 0, 12, 1, 'px')}
        ${slider('ch.thickness', 'Épaisseur', c.thickness, 1, 5, 1, 'px')}
        <label class="check"><input type="checkbox" data-ch="outline" ${c.outline ? 'checked' : ''}> Contour</label>
        <label class="check"><input type="checkbox" data-ch="dot" ${c.dot ? 'checked' : ''}> Point central</label>
      </section>
      <section class="binds-section"><h4>Touches <small>(clique puis appuie sur une touche)</small></h4><div class="binds">${binds}</div><button class="btn ghost" id="resetBinds">Touches par défaut</button></section>
    </div>`;
    const target = fromGame ? $('#pauseSettings') : app;
    target.innerHTML = html;
    const applyCh = () => {
      const el = $('#chPrev', target);
      el.style.setProperty('--ch-color', c.color); el.style.setProperty('--ch-len', `${c.length}px`); el.style.setProperty('--ch-gap', `${c.gap}px`);
      el.style.setProperty('--ch-thick', `${c.thickness}px`); el.style.setProperty('--ch-outline', c.outline ? '1px' : '0px');
      el.classList.toggle('dot', c.dot); el.classList.toggle('nolines', c.length <= 0);
      if (game) game.hud.applyCrosshair(c);
    };
    applyCh();
    for (const inp of target.querySelectorAll('input[type=range]')) {
      inp.oninput = () => {
        const v = +inp.value, key = inp.dataset.key;
        inp.parentElement.querySelector('output').textContent = fmtVal(v, inp.dataset.unit);
        if (key.startsWith('ch.')) { c[key.slice(3)] = v; applyCh(); } else s[key] = v;
        if (key === 'volume') audio.setVolume(v);
        saveSettings();
      };
    }
    for (const inp of target.querySelectorAll('[data-set]')) inp.onchange = () => { s[inp.dataset.set] = inp.type === 'checkbox' ? inp.checked : inp.value; saveSettings(); };
    for (const inp of target.querySelectorAll('[data-ch]')) inp.oninput = () => { c[inp.dataset.ch] = inp.type === 'checkbox' ? inp.checked : inp.value; applyCh(); saveSettings(); };
    for (const b of target.querySelectorAll('[data-bind]')) {
      b.onclick = () => {
        b.textContent = '…'; b.classList.add('wait');
        const onKey = (e) => {
          e.preventDefault(); e.stopPropagation();
          window.removeEventListener('keydown', onKey, true);
          if (e.code !== 'Escape') { s.binds[b.dataset.bind] = e.code; saveSettings(); }
          if (game) game.input.binds = { ...s.binds };
          screens.settings(fromGame);
        };
        window.addEventListener('keydown', onKey, true);
      };
    }
    $('#resetBinds', target).onclick = () => { s.binds = { ...DEFAULT_BINDS }; saveSettings(); if (game) game.input.binds = { ...s.binds }; screens.settings(fromGame); };
    if (fromGame) $('#closeSettings').onclick = () => { $('#pauseSettings').innerHTML = ''; pause.classList.remove('settings-open'); };
  },

  online() {
    app.innerHTML = `${header('Jouer entre amis')}
    <div class="online">
      <div class="online-card"><h3>Créer un salon</h3><p>Tu héberges la partie. Partage le code avec tes amis : ils rejoignent depuis ce même site. Les places vides sont prises par des bots.</p><button class="btn primary big" id="create">Créer un salon</button></div>
      <div class="online-card"><h3>Rejoindre</h3><p>Entre le code donné par l'hôte.</p><input id="code" class="code-input" maxlength="5" placeholder="CODE" spellcheck="false" autocomplete="off"><button class="btn big" id="join">Rejoindre</button></div>
      <p class="muted small online-note">Connexion directe entre navigateurs (WebRTC). Si un ami ne parvient pas à se connecter, c'est souvent un réseau d'entreprise ou d'école qui bloque les connexions directes.</p>
      <p class="status" id="status"></p>
    </div>`;
    $('#create').onclick = () => hostLobby();
    $('#join').onclick = () => joinLobby($('#code').value);
    $('#code').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinLobby($('#code').value); });
    $('#code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  },

  lobby() {
    if (!lobby) { go('online'); return; }
    const isHost = net instanceof NetHost;
    const me = lobby.players.find((p) => p.id === myLobbyId);
    const col = (team) => {
      const ps = lobby.players.filter((p) => p.team === team);
      const empty = Math.max(0, TEAM_SIZE - ps.length);
      return `<div class="lobby-team team${team}"><h4>${team === 0 ? 'Équipe Aube' : 'Équipe Crépuscule'} <small>${ps.length}/${TEAM_SIZE}</small></h4>
        ${ps.map((p) => `<div class="lobby-p ${p.id === myLobbyId ? 'me' : ''}" style="--ag:${AGENTS[p.agent].color}"><span class="ac-emblem sm">${esc(AGENTS[p.agent].name.slice(0, 2).toUpperCase())}</span><b>${esc(p.name)}</b>${p.host ? '<small class="host-tag">HÔTE</small>' : ''}<small>${esc(AGENTS[p.agent].name)}</small>${isHost && !p.host ? `<button class="kick" data-kick="${p.id}" title="Exclure">✕</button>` : ''}</div>`).join('')}
        ${Array.from({ length: empty }, () => `<div class="lobby-p empty">${lobby.fill ? 'Bot' : 'Libre'}</div>`).join('')}
        ${me && me.team !== team && ps.length < TEAM_SIZE ? `<button class="btn ghost small" data-team="${team}">Rejoindre cette équipe</button>` : ''}</div>`;
    };
    const takenByTeam = new Set(lobby.players.filter((p) => me && p.team === me.team && p.id !== myLobbyId).map((p) => p.agent));
    app.innerHTML = `${header('Salon')}
    <div class="lobby">
      <div class="lobby-code"><span>Code du salon</span><b id="lcode">${esc(lobby.code)}</b><button class="btn ghost small" id="copy">Copier</button></div>
      <div class="lobby-teams">${col(0)}${col(1)}</div>
      <div class="lobby-side">
        <section><h4>Carte</h4><div class="maps small">${MAP_ORDER.map((id) => mapCard(id, id === lobby.map)).join('')}</div></section>
        <section><h4>Bots</h4><div class="diffs small">${DIFFICULTIES.map((d) => diffCard(d, d.id === lobby.difficulty, false)).join('')}</div>
          <label class="check"><input type="checkbox" id="fill" ${lobby.fill ? 'checked' : ''} ${isHost ? '' : 'disabled'}> Compléter les équipes avec des bots</label></section>
        <section><h4>Format</h4><div class="formats small">${Object.values(FORMATS).map((f) => `<button class="fmt ${f.id === lobby.format ? 'sel' : ''}" data-fmt="${f.id}" ${isHost ? '' : 'disabled'}><b>${f.name}</b></button>`).join('')}</div></section>
        <section><h4>Ton agent</h4><div class="agents-grid small">${AGENT_ORDER.map((id) => agentCard(id, me && me.agent === id, takenByTeam.has(id))).join('')}</div></section>
        <div class="chat-box"><div class="chat-log" id="lchat">${(lobby.chat || []).map((c) => `<div><b>${esc(c.from)}</b> ${esc(c.text)}</div>`).join('')}</div><input id="lmsg" maxlength="120" placeholder="Écrire aux joueurs du salon…"></div>
        ${isHost ? '<button class="btn primary big" id="start">Lancer la partie</button>' : '<p class="muted center">En attente du lancement par l\'hôte…</p>'}
        <p class="status" id="status"></p>
      </div>
    </div>`;
    $('#copy').onclick = () => { navigator.clipboard?.writeText(lobby.code).then(() => { $('#copy').textContent = 'Copié ✓'; }, () => {}); };
    const send = (patch) => { if (isHost) { applyLobbyPatch(myLobbyId, patch); } else net.send({ t: 'lobbySet', ...patch }); };
    for (const b of app.querySelectorAll('[data-team]')) b.onclick = () => send({ team: +b.dataset.team });
    for (const b of app.querySelectorAll('[data-agent]')) b.onclick = () => send({ agent: b.dataset.agent });
    for (const b of app.querySelectorAll('[data-kick]')) b.onclick = () => kickPlayer(+b.dataset.kick);
    if (isHost) {
      for (const b of app.querySelectorAll('[data-map]')) b.onclick = () => { lobby.map = b.dataset.map; pushLobby(); };
      for (const b of app.querySelectorAll('[data-diff]')) b.onclick = () => { lobby.difficulty = +b.dataset.diff; pushLobby(); };
      for (const b of app.querySelectorAll('[data-fmt]')) b.onclick = () => { lobby.format = b.dataset.fmt; pushLobby(); };
      $('#fill').onchange = (e) => { lobby.fill = e.target.checked; pushLobby(); };
      $('#start').onclick = () => startHosted();
    }
    $('#lmsg').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const text = e.target.value.trim().slice(0, 120);
      if (!text) return;
      if (isHost) { addLobbyChat(profile.name, text); } else net.send({ t: 'lobbyChat', text });
      e.target.value = '';
    });
    const log = $('#lchat'); log.scrollTop = log.scrollHeight;
  },
};

function slider(key, label, value, min, max, step, unit = '') {
  return `<label class="slider"><span>${esc(label)}</span><input type="range" data-key="${key}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${value}"><output>${fmtVal(value, unit)}</output></label>`;
}
function fmtVal(v, unit) { return unit ? `${Math.round(v)}${unit}` : (Math.round(v * 100) / 100).toFixed(2); }

function go(name, arg) {
  audio.ui();
  document.body.classList.remove('in-game');
  if (screens[name]) screens[name](arg);
  window.scrollTo(0, 0);
}

app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  if (b.dataset.go === 'home' && (net || lobby)) leaveOnline();
  go(b.dataset.go, b.dataset.mode);
});

// ---------------------------------------------------------------------------
// Parties solo
function makeBots(team, count, usedAgents, usedNames) {
  const bots = [];
  const names = shuffle(BOT_NAMES).filter((n) => !usedNames.has(n));
  const agents = shuffle(AGENT_ORDER).filter((a) => !usedAgents.has(a));
  for (let i = 0; i < count; i++) {
    const agent = agents[i % agents.length] || AGENT_ORDER[i % AGENT_ORDER.length];
    const name = names[i] || `Bot ${i + 1}`;
    usedNames.add(name);
    bots.push({ name, team, agent, isBot: true });
  }
  return bots;
}

function startSolo(state) {
  const myTeam = Math.random() < 0.5 ? 0 : 1;
  const usedNames = new Set([profile.name]);
  const roster = [{ id: 1, name: profile.name, team: myTeam, agent: state.agent, isBot: false }];
  const mates = makeBots(myTeam, TEAM_SIZE - 1, new Set([state.agent]), usedNames);
  const foes = makeBots(1 - myTeam, TEAM_SIZE, new Set(), usedNames);
  [...mates, ...foes].forEach((b, i) => roster.push({ ...b, id: i + 2 }));
  const cfg = { map: state.map, mode: state.mode, difficulty: state.difficulty, format: state.format, roster };
  lastConfig = { kind: 'solo', state };
  launch({ role: 'solo', cfg, localId: 1 });
}

// ---------------------------------------------------------------------------
// Lancement / fin d'une partie
async function launch({ role, cfg, localId }) {
  document.body.classList.add('in-game');
  app.innerHTML = `<div class="loading"><div class="logo"><span class="logo-mark"></span>AXIOM</div><p>Chargement de ${esc(MAPS[cfg.map].name)}…</p></div>`;
  if (settings.fullscreen && !document.fullscreenElement && document.documentElement.requestFullscreen) {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock().catch(() => {});
    } catch { /* plein écran refusé : on continue en fenêtre */ }
  }
  await new Promise((r) => setTimeout(r, 30));
  app.innerHTML = '';
  game = new Game({
    role, cfg, localId, settings, audio, net, canvas, hudRoot, root: app,
    broadcast: (msg) => net && net.broadcast && net.broadcast(msg),
    sendTo: (pid, msg) => { const lp = lobby && lobby.players.find((p) => p.id === pid); if (lp && lp.peer) net.send(lp.peer, msg); },
    onLockChange: (locked) => updatePause(locked),
    onFinish: (result) => finish(result),
  });
  game.start();
  canvas.focus();
  showPause(true, true);
}

function showPause(show, first = false) {
  pause.classList.toggle('show', show);
  pause.classList.toggle('first', first);
}

function updatePause(locked) {
  if (!game) return;
  if (locked) { showPause(false); return; }
  if (game.hud.buyOpen || game.hud.chatting()) return;
  showPause(true);
}

pause.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'settings') { pause.classList.add('settings-open'); screens.settings(true); return; }
  if (act === 'leave') { if (confirm('Quitter la partie ? Elle sera comptée comme une défaite en classé.')) quitGame(true); return; }
  if (e.target.closest('#pauseSettings')) return;
  if (game) { game.input.lock(); }
});

// Fermer la boutique ou la discussion sans souris verrouillée : un clic sur le jeu reprend.
canvas.addEventListener('click', () => { if (game && !game.input.locked && !game.hud.buyOpen) game.input.lock(); });
hudRoot.addEventListener('click', (e) => { if (game && game.hud.buyOpen && !e.target.closest('.buy')) { game.hud.toggleBuy(false); game.input.lock(); } });
window.addEventListener('keydown', (e) => {
  if (!game || !game.hud.buyOpen) return;
  if (e.code === settings.binds.buy || e.code === 'Escape') { game.hud.toggleBuy(false); game.input.lock(); }
});

window.addEventListener('beforeunload', (e) => { if (game) { e.preventDefault(); e.returnValue = ''; } });

function stopGame() {
  if (!game) return;
  game.stop();
  game = null;
  hudRoot.innerHTML = '';
  showPause(false);
  pause.classList.remove('settings-open');
  $('#pauseSettings').innerHTML = '';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  document.body.classList.remove('in-game');
}

function quitGame(abandon) {
  const g = game;
  if (!g) return;
  if (abandon && g.cfg.mode === 'ranked') {
    const d = DIFFICULTIES[g.cfg.difficulty];
    const delta = -Math.round(d.rrLoss * (g.cfg.format === 'rapide' ? 0.5 : 1) * 1.5);
    profile.rr = Math.max(0, profile.rr + delta);
    profile.matches++;
    profile.history.push({ date: Date.now(), map: g.cfg.map, mode: g.cfg.mode, difficulty: g.cfg.difficulty, won: false, score: g.view.score.slice(), agent: g.me().agent, k: g.me().k, d: g.me().d, a: g.me().a, acs: 0, rr: delta });
    profile.history = profile.history.slice(-30);
    saveProfile();
  }
  stopGame();
  if (net) leaveOnline();
  go('home');
}

// Calcule le gain de RR : base selon la difficulté, ajustée selon la performance.
function computeRR(result) {
  const d = DIFFICULTIES[result.difficulty];
  const ranked = result.players.slice().sort((a, b) => b.score - a.score);
  const pos = ranked.findIndex((p) => p.id === result.localId);
  const perf = pos === 0 ? 5 : pos <= 2 ? 3 : pos <= 4 ? 1 : pos >= 8 ? -3 : 0;
  let delta = result.won ? d.rrWin + perf : -d.rrLoss + Math.max(0, perf);
  if (result.format === 'rapide') delta = Math.round(delta * 0.5);
  return delta;
}

function finish(result) {
  const g = game;
  const me = result.players.find((p) => p.id === result.localId);
  const rounds = Math.max(1, result.rounds);
  let rrDelta = null;
  const before = profile.rr;
  if (result.mode === 'ranked') {
    rrDelta = computeRR(result);
    profile.rr = Math.max(0, profile.rr + rrDelta);
    profile.peak = Math.max(profile.peak, profile.rr);
  }
  profile.matches++;
  if (result.won) profile.wins++;
  profile.history.push({ date: Date.now(), map: result.map, mode: result.mode, difficulty: result.difficulty, won: result.won, score: [result.score[result.myTeam], result.score[1 - result.myTeam]], agent: me.agent, k: me.k, d: me.d, a: me.a, acs: Math.round(me.score / rounds), rr: rrDelta });
  profile.history = profile.history.slice(-30);
  saveProfile();
  const wasRole = g.role;
  stopGame();
  // À la fin d'une partie hébergée, le salon redevient disponible pour la suivante.
  if (lobby && net instanceof NetHost) { lobby.inGame = false; setTimeout(() => net && net.broadcast({ t: 'lobby', lobby: publicLobby() }), 500); }
  showResults(result, rrDelta, before, wasRole);
}

function showResults(result, rrDelta, before, role) {
  const rounds = Math.max(1, result.rounds);
  const mvp = result.players.slice().sort((a, b) => b.score - a.score)[0];
  const teamRows = (team) => result.players.filter((p) => p.team === team).sort((a, b) => b.score - a.score).map((p) => {
    const hsPct = p.hits ? Math.round((p.hs / p.hits) * 100) : 0;
    return `<tr class="${p.id === result.localId ? 'me' : ''}"><td><span class="ag-dot" style="background:${AGENTS[p.agent].color}"></span>${esc(AGENTS[p.agent].name)}</td>
      <td class="nm">${esc(p.name)}${p.id === mvp.id ? ' <span class="mvp">MVP</span>' : ''}</td><td>${Math.round(p.score / rounds)}</td><td>${p.k}</td><td>${p.d}</td><td>${p.a}</td>
      <td>${Math.round(p.dmg / rounds)}</td><td>${hsPct}%</td><td>${p.fb}</td><td>${p.plants + p.defuses}</td></tr>`;
  }).join('');
  const after = profile.rr;
  const rBefore = rankInfo(before), rAfter = rankInfo(after);
  const rankChange = rrDelta == null ? '' : `<div class="rr-result">
      ${rankBadge(after, true)}
      <div class="rr-delta ${rrDelta >= 0 ? 'up' : 'down'}">${rrDelta >= 0 ? '+' : ''}${rrDelta} RR</div>
      ${rAfter.level > rBefore.level ? `<div class="rank-up">Promotion : ${esc(rAfter.label)} !</div>` : rAfter.level < rBefore.level ? `<div class="rank-down">Rétrogradation : ${esc(rAfter.label)}</div>` : ''}
    </div>`;
  const online = role === 'host' || role === 'client';
  app.innerHTML = `<div class="results ${result.won ? 'won' : 'lost'}">
    <h1>${result.won ? 'VICTOIRE' : 'DÉFAITE'}</h1>
    <div class="res-score"><span class="ally">${result.score[result.myTeam]}</span><span class="dash">–</span><span class="enemy">${result.score[1 - result.myTeam]}</span></div>
    <p class="muted">${esc(MAPS[result.map].name)} · ${result.mode === 'ranked' ? 'Classé' : result.mode === 'custom' ? 'Entre amis' : 'Non classé'} · Bots ${esc(DIFFICULTIES[result.difficulty].name)}</p>
    ${rankChange}
    <table class="res-table"><thead><tr><th>Agent</th><th>Joueur</th><th>ACS</th><th>É</th><th>M</th><th>A</th><th>DDM</th><th>Tête</th><th>1er sang</th><th>Spike</th></tr></thead>
      <tbody class="ally">${teamRows(result.myTeam)}</tbody><tbody class="sep"><tr><td colspan="10"></td></tr></tbody><tbody class="enemy">${teamRows(1 - result.myTeam)}</tbody></table>
    <p class="muted small">ACS : score de combat moyen par manche · DDM : dégâts moyens par manche</p>
    <div class="res-actions">${online ? '<button class="btn primary big" id="toLobby">Retour au salon</button>' : '<button class="btn primary big" id="again">Rejouer</button>'}<button class="btn big" id="toHome">Menu principal</button></div>
  </div>`;
  if ($('#again')) $('#again').onclick = () => startSolo(lastConfig.state);
  if ($('#toLobby')) $('#toLobby').onclick = () => go('lobby');
  $('#toHome').onclick = () => { if (net) leaveOnline(); go('home'); };
}

// ---------------------------------------------------------------------------
// Salons en ligne
function setStatus(msg, err = false) { const s = $('#status'); if (s) { s.textContent = msg; s.classList.toggle('err', err); } }

async function hostLobby() {
  setStatus('Création du salon…');
  const host = new NetHost({
    onJoin: () => {},
    onMessage: (conn, msg) => onHostNet(conn, msg),
    onLeave: (conn) => onPeerLeave(conn),
    onError: (err) => setStatus(netError(err), true),
  });
  try {
    const code = await host.start();
    net = host;
    myLobbyId = 1;
    lobby = { code, map: profile.map, difficulty: profile.difficulty, format: profile.format, fill: true, nextId: 2, inGame: false, chat: [],
      players: [{ id: 1, name: profile.name, team: 0, agent: profile.agent, host: true, peer: null }] };
    go('lobby');
  } catch (err) {
    setStatus(netError(err), true);
  }
}

// Copie du salon envoyée aux clients, sans les identifiants réseau internes.
const omit = (o, ...keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
function publicLobby() {
  return { ...omit(lobby, 'nextId'), players: lobby.players.map((p) => omit(p, 'peer')) };
}

function pushLobby() {
  if (!(net instanceof NetHost)) return;
  net.broadcast({ t: 'lobby', lobby: publicLobby() });
  if (!game) go('lobby');
}

function uniqueAgent(team, wanted, exceptId) {
  const used = new Set(lobby.players.filter((p) => p.team === team && p.id !== exceptId).map((p) => p.agent));
  if (!used.has(wanted)) return wanted;
  return AGENT_ORDER.find((a) => !used.has(a)) || wanted;
}

function applyLobbyPatch(id, patch) {
  const p = lobby.players.find((q) => q.id === id);
  if (!p || lobby.inGame) return;
  if (patch.team === 0 || patch.team === 1) {
    if (lobby.players.filter((q) => q.team === patch.team).length < TEAM_SIZE) { p.team = patch.team; p.agent = uniqueAgent(p.team, p.agent, p.id); }
  }
  if (patch.agent && AGENTS[patch.agent]) p.agent = uniqueAgent(p.team, patch.agent, p.id);
  pushLobby();
}

function addLobbyChat(from, text) {
  lobby.chat.push({ from, text });
  lobby.chat = lobby.chat.slice(-30);
  pushLobby();
}

function onHostNet(conn, msg) {
  const lp = lobby && lobby.players.find((p) => p.peer === conn.peer);
  if (msg.t === 'hello') {
    if (!lobby) return;
    if (lobby.inGame) { conn.send({ t: 'refused', reason: 'Une partie est déjà en cours dans ce salon.' }); setTimeout(() => conn.close(), 500); return; }
    if (lobby.players.length >= TEAM_SIZE * 2) { conn.send({ t: 'refused', reason: 'Le salon est complet.' }); setTimeout(() => conn.close(), 500); return; }
    const count0 = lobby.players.filter((p) => p.team === 0).length, count1 = lobby.players.length - count0;
    const team = count0 <= count1 ? 0 : 1;
    const id = lobby.nextId++;
    const name = String(msg.name || 'Ami').slice(0, 16);
    lobby.players.push({ id, name, team, agent: uniqueAgent(team, AGENTS[msg.agent] ? msg.agent : 'kael', id), host: false, peer: conn.peer });
    conn.send({ t: 'welcome', id, ver: VERSION });
    addLobbyChat('Salon', `${name} a rejoint le salon.`);
    return;
  }
  if (!lp) return;
  if (game) { game.onClientMessage(lp.id, msg); return; }
  if (msg.t === 'lobbySet') applyLobbyPatch(lp.id, msg);
  else if (msg.t === 'lobbyChat') addLobbyChat(lp.name, String(msg.text || '').slice(0, 120));
}

function onPeerLeave(conn) {
  if (!lobby) return;
  const lp = lobby.players.find((p) => p.peer === conn.peer);
  if (!lp) return;
  lobby.players = lobby.players.filter((p) => p !== lp);
  if (game && game.sim) {
    game.sim.convertToBot(lp.id);
    game.hud.addChat('Salon', `${lp.name} s'est déconnecté (remplacé par un bot).`, -1);
  }
  addLobbyChat('Salon', `${lp.name} a quitté le salon.`);
}

function kickPlayer(id) {
  const lp = lobby.players.find((p) => p.id === id);
  if (!lp || lp.host) return;
  net.send(lp.peer, { t: 'refused', reason: 'L\'hôte t\'a retiré du salon.' });
  setTimeout(() => net.kick(lp.peer), 300);
}

function startHosted() {
  const humans = lobby.players;
  if (!lobby.fill && (!humans.some((p) => p.team === 0) || !humans.some((p) => p.team === 1))) {
    setStatus('Sans bots, il faut au moins un joueur dans chaque équipe.', true);
    return;
  }
  const usedNames = new Set(humans.map((p) => p.name));
  const roster = humans.map((p) => ({ id: p.id, name: p.name, team: p.team, agent: p.agent, isBot: false, peer: p.peer }));
  let nextId = 100;
  if (lobby.fill) {
    for (const team of [0, 1]) {
      const have = humans.filter((p) => p.team === team);
      const bots = makeBots(team, TEAM_SIZE - have.length, new Set(have.map((p) => p.agent)), usedNames);
      for (const b of bots) roster.push({ ...b, id: nextId++ });
    }
  }
  const cfg = { map: lobby.map, mode: 'custom', difficulty: lobby.difficulty, format: lobby.format, roster: roster.map((r) => omit(r, 'peer')) };
  lobby.inGame = true;
  net.broadcast({ t: 'start', cfg });
  lastConfig = { kind: 'host' };
  launch({ role: 'host', cfg, localId: 1 });
}

async function joinLobby(code) {
  code = String(code || '').trim().toUpperCase();
  if (code.length < 5) { setStatus('Le code fait 5 caractères.', true); return; }
  setStatus('Connexion au salon…');
  const client = new NetClient({
    onMessage: (msg) => onClientNet(msg),
    onClose: () => {
      const wasInGame = !!game;
      stopGame();
      net = null; lobby = null;
      go('online');
      setStatus(wasInGame ? 'L\'hôte a quitté la partie.' : 'Connexion au salon perdue.', true);
    },
    onError: (err) => setStatus(netError(err), true),
  });
  try {
    await client.connect(code);
    net = client;
    client.send({ t: 'hello', name: profile.name, agent: profile.agent, ver: VERSION });
    setStatus('Connecté, en attente du salon…');
  } catch (err) {
    client.close();
    setStatus(err.type === 'timeout' ? err.message : netError(err), true);
  }
}

function onClientNet(msg) {
  switch (msg.t) {
    case 'welcome': myLobbyId = msg.id; break;
    case 'refused': setStatus(msg.reason, true); alert(msg.reason); break;
    case 'lobby':
      lobby = msg.lobby;
      if (!game && !document.querySelector('.results')) go('lobby');
      break;
    case 'start':
      lastConfig = { kind: 'client' };
      launch({ role: 'client', cfg: msg.cfg, localId: myLobbyId });
      break;
    default:
      if (game) game.onHostMessage(msg);
  }
}

function leaveOnline() {
  if (net) net.close();
  net = null; lobby = null; myLobbyId = null;
}

// Accès de débogage depuis la console du navigateur (lecture seule).
window.__axiom = { get game() { return game; }, profile, settings };

// ---------------------------------------------------------------------------
go('home');
