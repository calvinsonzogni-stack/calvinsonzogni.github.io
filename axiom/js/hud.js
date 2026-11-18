// Interface en jeu (DOM) : scores, minicarte, killfeed, PV, munitions, compétences, boutique,
// tableau des scores, bannières, réticule, indicateurs. Les éléments ne sont réécrits que s'ils changent.
import { WEAPONS, ARMOR, AGENTS, SHOP_ORDER, ROLES, TIMES } from './config.js';
import { CELL } from './world.js';
import { keyLabel } from './input.js';
import { weaponOf } from './combat.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = (t) => { t = Math.max(0, Math.ceil(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

const REASONS = { elim: 'Équipe éliminée', explode: 'Spike détoné', defuse: 'Spike désamorcé', time: 'Temps écoulé' };

export class Hud {
  constructor(root, game) {
    this.root = root;
    this.g = game;
    this.cache = {};
    this.killfeed = [];
    this.banners = [];
    this.dmgIndicators = [];
    root.innerHTML = TEMPLATE;
    this.el = {};
    for (const n of root.querySelectorAll('[data-el]')) this.el[n.dataset.el] = n;
    this._minimapBase();
    this.applyCrosshair(game.settings.crosshair);
    this.buyOpen = false;
    this.scoreOpen = false;
    this.bigMap = false;
    this.el.buy.addEventListener('click', (e) => this._buyClick(e));
    this.el.buy.addEventListener('contextmenu', (e) => { e.preventDefault(); this._buyClick(e, true); });
    this.el.chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const t = this.el.chatInput.value.trim(); if (t) game.sendChat(t); this.closeChat(); e.preventDefault(); }
      if (e.key === 'Escape') { this.closeChat(); e.preventDefault(); }
      e.stopPropagation();
    });
  }

  set(key, el, value, prop = 'textContent') {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    el[prop] = value;
  }

  // ---------------------------------------------------------------------------
  applyCrosshair(c) {
    const el = this.el.crosshair;
    el.style.setProperty('--ch-color', c.color);
    el.style.setProperty('--ch-len', `${c.length}px`);
    el.style.setProperty('--ch-gap', `${c.gap}px`);
    el.style.setProperty('--ch-thick', `${c.thickness}px`);
    el.style.setProperty('--ch-outline', c.outline ? '1px' : '0px');
    el.classList.toggle('dot', !!c.dot);
    el.classList.toggle('nolines', c.length <= 0);
  }

  // ---------------------------------------------------------------------------
  update(view, me, local, dt) {
    const g = this.g, el = this.el, now = view.time;
    const myTeam = g.myTeam();
    const atk = view.attackers === myTeam;

    // Score et minuteur
    this.set('sc0', el.scoreUs, String(view.score[myTeam]));
    this.set('sc1', el.scoreThem, String(view.score[1 - myTeam]));
    this.set('side', el.side, atk ? 'ATTAQUE' : 'DÉFENSE');
    this.set('sideClass', el.side, atk ? 'side atk' : 'side def', 'className');
    const planted = view.phase === 'planted';
    this.set('timer', el.timer, planted ? '' : fmtTime(view.phaseTime));
    this.set('timerClass', el.timer, `timer ${view.phase === 'buy' ? 'buy' : ''} ${!planted && view.phase === 'live' && view.phaseTime < 10 ? 'low' : ''}`, 'className');
    el.spikeIcon.classList.toggle('show', planted);
    this.set('round', el.round, view.overtime ? `PROLONGATIONS · MANCHE ${view.round}` : `MANCHE ${view.round}`);

    // Portraits d'équipe
    const us = view.players.filter((p) => p.team === myTeam), them = view.players.filter((p) => p.team !== myTeam);
    this.set('teamUs', el.teamUs, us.map((p) => portrait(p, true, view)).join(''), 'innerHTML');
    this.set('teamThem', el.teamThem, them.map((p) => portrait(p, false, view)).join(''), 'innerHTML');

    // Joueur observé : soi-même vivant, sinon le coéquipier suivi.
    const subj = g.subject();
    const alive = me.alive;
    el.vitals.classList.toggle('spectating', !alive);
    if (subj) {
      this.set('hp', el.hp, String(Math.ceil(subj.hp)));
      this.set('armor', el.armor, String(Math.ceil(subj.armor)));
      el.hpBar.style.width = `${Math.max(0, Math.min(100, subj.hp))}%`;
      el.armorBar.style.width = `${Math.max(0, Math.min(100, subj.armor * 2))}%`;
      el.hp.parentElement.classList.toggle('low', subj.hp <= 30);
    }
    this.set('spec', el.spectate, !alive && subj && subj !== me ? `OBSERVATION · ${subj.name}` : !alive ? 'ÉLIMINÉ' : '');
    el.spectate.classList.toggle('show', !alive);

    // Arme et munitions
    if (alive) {
      const w = weaponOf(me);
      const held = local.heldAmmo();
      this.set('wname', el.weapon, me.slot === 'spike' ? 'Spike' : w.name);
      this.set('mag', el.mag, held ? String(held.mag) : w.melee ? '' : '—');
      this.set('res', el.reserve, held ? String(held.reserve) : '');
      el.mag.classList.toggle('empty', !!held && held.mag === 0);
      el.ammo.classList.toggle('reloading', local.reloading());
    } else {
      this.set('wname', el.weapon, ''); this.set('mag', el.mag, ''); this.set('res', el.reserve, '');
    }
    this.set('credits', el.credits, `¤ ${me.credits ?? 0}`);
    el.credits.classList.toggle('show', view.phase === 'buy' || this.buyOpen);

    // Compétences
    const ag = AGENTS[me.agent];
    const binds = g.settings.binds;
    const abilHtml = ['C', 'Q', 'E', 'X'].map((k) => {
      const a = ag.abilities[k];
      const key = keyLabel(binds['abil' + k]);
      if (k === 'X') {
        const pts = me.ult ?? 0, need = a.ult;
        const ready = pts >= need;
        const dots = Array.from({ length: need }, (_, i) => `<i class="${i < pts ? 'on' : ''}"></i>`).join('');
        return `<div class="abil ult ${ready ? 'ready' : ''}"><span class="key">${esc(key)}</span><span class="aname">${esc(a.name)}</span><span class="dots">${dots}</span></div>`;
      }
      const n = me.abil ? me.abil[k] : 0;
      const pips = Array.from({ length: a.max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
      return `<div class="abil ${n > 0 ? '' : 'none'}"><span class="key">${esc(key)}</span><span class="aname">${esc(a.name)}</span><span class="pips">${pips}</span></div>`;
    }).join('');
    this.set('abil', el.abilities, abilHtml, 'innerHTML');

    // Action en cours (pose / désamorçage)
    const act = me.alive && me.action ? me.action : null;
    el.action.classList.toggle('show', !!act);
    if (act) {
      const total = act === 'plant' ? TIMES.plant : TIMES.defuse;
      const prog = act === 'plant' ? me.actionT : view.spike.progress;
      el.actionBar.style.width = `${Math.min(100, (prog / total) * 100)}%`;
      this.set('actLabel', el.actionLabel, act === 'plant' ? 'POSE DU SPIKE' : (view.spike.half ? 'DÉSAMORÇAGE (moitié sauvegardée)' : 'DÉSAMORÇAGE'));
      el.actionHalf.style.display = act === 'defuse' ? 'block' : 'none';
    }

    // Invite d'interaction
    this.set('prompt', el.prompt, local.prompt || '');
    el.prompt.classList.toggle('show', !!local.prompt);

    // Réticule : masqué en lunette, au couteau ou mort.
    el.crosshair.style.display = alive && !local.scoped && !this.buyOpen ? '' : 'none';
    el.scope.classList.toggle('show', alive && local.scoped);
    el.hitmarker.style.opacity = Math.max(0, (local.hitT - performance.now() / 1000 + 0.18) / 0.18);
    el.hitmarker.classList.toggle('head', local.hitHead);
    el.hitmarker.classList.toggle('kill', local.hitKill);

    // Aveuglement, fumée
    const flashK = Math.max(0, Math.min(1, (local.flashUntil - now) / 0.9));
    el.flash.style.opacity = flashK;
    el.smokeIn.style.opacity = local.inSmoke ? 1 : 0;
    el.slowed.style.opacity = local.slowed ? 1 : 0;

    // Indicateurs de dégâts
    this._updateDamage();

    // Killfeed
    const t = performance.now() / 1000;
    this.killfeed = this.killfeed.filter((k) => t - k.t < 6);
    const kf = this.killfeed.map((k) => k.html).join('');
    this.set('kf', el.killfeed, kf, 'innerHTML');

    // Bannières
    this.banners = this.banners.filter((b) => t - b.t < b.d);
    const b = this.banners[this.banners.length - 1];
    this.set('banner', el.banner, b ? `<div class="b-title ${b.kind}">${b.title}</div>${b.sub ? `<div class="b-sub">${b.sub}</div>` : ''}` : '', 'innerHTML');
    el.banner.classList.toggle('show', !!b);

    if (this.buyOpen) this._renderBuy(view, me);
    if (this.scoreOpen) this._renderScore(view);
    this._drawMinimap(view);
    this.set('fps', el.fps, g.settings.showFps ? `${g.fps} FPS${g.ping != null ? ` · ${g.ping} ms` : ''}` : '');
  }

  // ---------------------------------------------------------------------------
  addKill(view, e) {
    const myTeam = this.g.myTeam();
    const k = view.players.find((p) => p.id === e.k), v = view.players.find((p) => p.id === e.v);
    if (!v) return;
    const meId = this.g.localId;
    const side = (p) => (p && p.team === myTeam ? 'ally' : 'enemy');
    const wname = e.w === 'spike' ? 'Spike' : e.w === 'molly' ? 'Feu' : e.w === 'ult_storm' ? 'Tempête' : (WEAPONS[e.w]?.name || e.w);
    const mine = e.k === meId || e.v === meId;
    const html = `<div class="kf ${mine ? 'mine' : ''}">${k && k !== v ? `<span class="${side(k)}">${esc(k.name)}</span>` : ''}<span class="kw">${esc(wname)}${e.hs ? ' <b>◎</b>' : ''}</span><span class="${side(v)}">${esc(v.name)}</span></div>`;
    this.killfeed.push({ t: performance.now() / 1000, html });
    if (this.killfeed.length > 6) this.killfeed.shift();
  }

  banner(title, sub = '', kind = '', d = 2.6) {
    this.banners.push({ title, sub, kind, d, t: performance.now() / 1000 });
  }

  roundEndBanner(e, myTeam) {
    const won = e.w === myTeam;
    this.banner(won ? 'MANCHE GAGNÉE' : 'MANCHE PERDUE', REASONS[e.r] || '', won ? 'win' : 'loss', 4);
  }

  damage(fromX, fromZ) { this.dmgIndicators.push({ x: fromX, z: fromZ, t: performance.now() / 1000 }); }

  _updateDamage() {
    const t = performance.now() / 1000;
    this.dmgIndicators = this.dmgIndicators.filter((d) => t - d.t < 1.2);
    const cam = this.g.camPose;
    const html = this.dmgIndicators.map((d) => {
      const ang = Math.atan2(-(d.x - cam.x), -(d.z - cam.z)) - cam.yaw;
      const deg = (-ang * 180) / Math.PI;
      const op = 1 - (t - d.t) / 1.2;
      return `<div class="dmg-arc" style="transform: translate(-50%,-50%) rotate(${deg.toFixed(1)}deg); opacity:${op.toFixed(2)}"></div>`;
    }).join('');
    this.set('dmg', this.el.damage, html, 'innerHTML');
  }

  // ---------------------------------------------------------------------------
  // Minicarte
  _minimapBase() {
    const w = this.g.world;
    const c = document.createElement('canvas');
    const px = 4;
    c.width = w.W * px; c.height = w.H * px;
    const ctx = c.getContext('2d');
    for (let z = 0; z < w.H; z++) for (let x = 0; x < w.W; x++) {
      const i = z * w.W + x, t = w.types[i];
      let col = null;
      if (w.walk[i]) col = w.siteOf[i] ? '#6b5f3f' : t === 'a' ? '#5a3a3a' : t === 'd' ? '#334a5c' : (t === '=' || t === '1' || t === '2' || t === '3') ? '#5d6470' : '#474d57';
      else if (t === 'o' || t === 'O') col = '#2f333a';
      if (col) { ctx.fillStyle = col; ctx.fillRect(x * px, z * px, px, px); }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
    for (const [from, tp] of w.teleport) {
      const a = w.cellCenter(from), b = w.cellCenter(tp.to);
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(a.x / CELL * px, a.z / CELL * px); ctx.lineTo(b.x / CELL * px, b.z / CELL * px); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#5cf2ff'; ctx.beginPath(); ctx.arc(a.x / CELL * px, a.z / CELL * px, 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(b.x / CELL * px, b.z / CELL * px, 3, 0, 7); ctx.fill();
    }
    ctx.font = '700 14px Rajdhani, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const s of w.siteNames) {
      let x = 0, z = 0, n = 0;
      w.siteOf.forEach((v, i) => { if (v === s) { x += i % w.W; z += (i / w.W) | 0; n++; } });
      ctx.fillStyle = 'rgba(255,214,140,0.85)';
      ctx.fillText(s, (x / n + 0.5) * px, (z / n + 0.5) * px);
    }
    this.mmBase = c;
    this.mmPx = px;
  }

  _drawMinimap(view) {
    const big = this.bigMap;
    const cv = big ? this.el.bigmap : this.el.minimap;
    this.el.bigmapWrap.classList.toggle('show', big);
    const ctx = cv.getContext('2d');
    const w = this.g.world, base = this.mmBase;
    const scale = cv.width / base.width;
    const toPx = (x, z) => [(x / CELL) * this.mmPx * scale, (z / CELL) * this.mmPx * scale];
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.globalAlpha = 0.92;
    ctx.drawImage(base, 0, 0, cv.width, base.height * scale);
    ctx.globalAlpha = 1;
    const now = view.time, myTeam = this.g.myTeam();
    if (big) {
      ctx.font = '600 11px Rajdhani, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.textAlign = 'center';
      for (const [name, cx, cz] of w.def.labels) { const [x, y] = toPx((cx + 0.5) * CELL, (cz + 0.5) * CELL); ctx.fillText(name, x, y); }
    }
    for (const e of view.effects) {
      if (e.type === 'smoke') {
        const [x, y] = toPx(e.x, e.z);
        ctx.fillStyle = 'rgba(200,210,230,0.55)';
        ctx.beginPath(); ctx.arc(x, y, (e.r * e.k / CELL) * this.mmPx * scale, 0, 7); ctx.fill();
      } else if (e.type === 'fire' || e.type === 'slow' || e.type === 'stim') {
        const [x, y] = toPx(e.x, e.z);
        ctx.strokeStyle = e.type === 'fire' ? 'rgba(255,140,60,0.8)' : e.type === 'slow' ? 'rgba(140,220,255,0.8)' : 'rgba(140,255,160,0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, (e.r / CELL) * this.mmPx * scale, 0, 7); ctx.stroke();
      } else if (e.type === 'wall') {
        const [x0, y0] = toPx(e.x0, e.z0), [x1, y1] = toPx(e.x1, e.z1);
        ctx.fillStyle = 'rgba(160,220,255,0.8)'; ctx.fillRect(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0));
      }
    }
    const sp = view.spike;
    const showSpike = sp.state === 'planted' || (sp.state === 'dropped' && view.attackers === myTeam) || (sp.state === 'carried' && view.attackers === myTeam);
    if (showSpike) {
      const [x, y] = toPx(sp.x, sp.z);
      ctx.fillStyle = sp.state === 'planted' ? (Math.sin(now * 8) > 0 ? '#ff3b5c' : '#ff9aa9') : '#ff7a8c';
      ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y); ctx.closePath(); ctx.fill();
    }
    for (const p of view.players) {
      if (!p.alive && p.team !== myTeam) continue;
      const ally = p.team === myTeam;
      const spotted = ally || now - (myTeam === 0 ? p.spot0 : p.spot1) < 1.2 || (p.revealUntil > now && p.revealTeam === myTeam);
      if (!spotted) continue;
      const [x, y] = toPx(p.rx ?? p.x, p.rz ?? p.z);
      if (!p.alive) { ctx.strokeStyle = 'rgba(160,240,230,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3); ctx.stroke(); continue; }
      const isMe = p.id === this.g.localId;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-p.yaw);
      if (isMe) {
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 34 * scale, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = isMe ? '#ffffff' : ally ? '#3fe0c8' : '#ff5468';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 4); ctx.lineTo(0, 2); ctx.lineTo(-4.5, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      if (p.hasSpike && ally) { ctx.fillStyle = '#ff7a8c'; ctx.fillRect(x + 4, y - 7, 4, 4); }
    }
  }

  // ---------------------------------------------------------------------------
  // Boutique
  toggleBuy(open) {
    this.buyOpen = open ?? !this.buyOpen;
    this.el.buy.classList.toggle('show', this.buyOpen);
    this.cache.buyHtml = null;
  }

  _renderBuy(view, me) {
    const ag = AGENTS[me.agent];
    const credits = me.credits;
    const owned = (id) => (me.primary && me.primary.id === id) || (me.secondary && me.secondary.id === id);
    const bought = (id) => (me.bought || []).some((b) => b.id === id);
    const card = (id, name, cost, extra = '') => {
      const own = owned(id) || (ARMOR[id] && me.armorType === id && me.armor >= ARMOR[id].value);
      const can = credits >= cost || bought(id);
      return `<button class="shop-item ${own ? 'owned' : ''} ${!can && !own ? 'poor' : ''} ${bought(id) ? 'bought' : ''}" data-item="${id}">
        <span class="si-name">${esc(name)}</span><span class="si-cost">${cost ? '¤ ' + cost : 'Gratuit'}</span>${extra}</button>`;
    };
    const cols = SHOP_ORDER.map(([cat, ids]) => `<div class="shop-col"><h4>${esc(cat)}</h4>${ids.map((id) => {
      const w = WEAPONS[id];
      const stat = `<span class="si-stat">${w.dmg[0][2]} corps · ${w.dmg[0][1]} tête · ${w.mag} balles</span>`;
      return card(id, w.name, w.cost, stat);
    }).join('')}</div>`).join('');
    const armor = `<div class="shop-col"><h4>Boucliers</h4>${card('light', ARMOR.light.name, ARMOR.light.cost, '<span class="si-stat">+25 bouclier</span>')}${card('heavy', ARMOR.heavy.name, ARMOR.heavy.cost, '<span class="si-stat">+50 bouclier</span>')}</div>`;
    const abil = `<div class="shop-col"><h4>Compétences · ${esc(ag.name)}</h4>${['C', 'Q', 'E'].map((k) => {
      const a = ag.abilities[k];
      const n = me.abil[k];
      const pips = Array.from({ length: a.max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
      const full = n >= a.max;
      const can = credits >= a.cost && !full && a.cost > 0;
      return `<button class="shop-item abil-item ${full ? 'owned' : ''} ${!can && !full ? 'poor' : ''}" data-item="${k}" ${a.cost ? '' : 'disabled'}>
        <span class="si-name"><b>${esc(keyLabel(this.g.settings.binds['abil' + k]))}</b> ${esc(a.name)}</span><span class="si-cost">${a.cost ? '¤ ' + a.cost : 'Offerte chaque manche'}</span><span class="pips">${pips}</span></button>`;
    }).join('')}</div>`;
    const team = view.players.filter((p) => p.team === me.team).map((p) => {
      const w = p.primary ? WEAPONS[p.primary.id].name : p.secondary ? WEAPONS[p.secondary.id].name : '—';
      return `<div class="tm"><span class="tm-name">${esc(p.name)}</span><span class="tm-w">${esc(w)}</span><span class="tm-a">${p.armor ? (p.armor >= 50 ? 'Lourd' : 'Léger') : ''}</span><span class="tm-c">¤ ${p.credits}</span></div>`;
    }).join('');
    const html = `<div class="shop-head"><div><h3>BOUTIQUE</h3><span class="shop-hint">Clic : acheter · Clic droit : revendre ce qui a été acheté cette manche</span></div>
      <div class="shop-credits">¤ ${credits}</div><button class="btn ready-btn ${me.ready ? 'on' : ''}" data-item="__ready">${me.ready ? 'Prêt ✓' : 'Prêt'}</button></div>
      <div class="shop-grid">${cols}${armor}${abil}</div><div class="shop-team"><h4>Équipe</h4>${team}</div>`;
    this.set('buyHtml', this.el.buy, html, 'innerHTML');
  }

  _buyClick(e, sell = false) {
    const b = e.target.closest('[data-item]');
    if (!b) return;
    const item = b.dataset.item;
    if (item === '__ready') { this.g.toggleReady(); this.cache.buyHtml = null; return; }
    if (sell) this.g.sell(item); else this.g.buy(item);
    this.cache.buyHtml = null;
  }

  // ---------------------------------------------------------------------------
  toggleScore(open) { this.scoreOpen = open; this.el.score.classList.toggle('show', open); this.cache.scoreHtml = null; }

  _renderScore(view) {
    const myTeam = this.g.myTeam();
    const rounds = Math.max(1, view.round - (view.phase === 'roundEnd' || view.phase === 'matchEnd' ? 0 : 1));
    const rows = (team) => view.players.filter((p) => p.team === team).sort((a, b) => b.score - a.score).map((p) => {
      const ag = AGENTS[p.agent];
      const acs = Math.round((p.score || 0) / rounds);
      return `<tr class="${p.id === this.g.localId ? 'me' : ''} ${p.alive ? '' : 'dead'}">
        <td><span class="ag-dot" style="background:${ag.color}"></span>${esc(ag.name)}</td><td class="nm">${esc(p.name)}${p.isBot ? ' <small>BOT</small>' : ''}</td>
        <td>${acs}</td><td>${p.k ?? 0}</td><td>${p.d ?? 0}</td><td>${p.a ?? 0}</td>
        <td>${team === myTeam ? '¤ ' + (p.credits ?? 0) : ''}</td><td>${team === myTeam ? `${p.ult ?? 0}/${ag.abilities.X.ult}` : ''}</td></tr>`;
    }).join('');
    const hist = (view.history || []).map((h) => `<i class="${h.w === myTeam ? 'w' : 'l'}" title="${REASONS[h.r]}"></i>`).join('');
    const html = `<div class="sb-head"><span class="ally">${view.score[myTeam]}</span><span class="sb-map">${esc(this.g.world.def.name)} · ${esc(this.g.modeLabel())}</span><span class="enemy">${view.score[1 - myTeam]}</span></div>
      <div class="sb-hist">${hist}</div>
      <table><thead><tr><th>Agent</th><th>Joueur</th><th>ACS</th><th>É</th><th>M</th><th>A</th><th>Crédits</th><th>Ultime</th></tr></thead>
      <tbody class="ally">${rows(myTeam)}</tbody><tbody class="sep"><tr><td colspan="8"></td></tr></tbody><tbody class="enemy">${rows(1 - myTeam)}</tbody></table>`;
    this.set('scoreHtml', this.el.score, html, 'innerHTML');
  }

  // ---------------------------------------------------------------------------
  // Discussion
  openChat() { this.el.chat.classList.add('typing'); this.el.chatInput.value = ''; this.el.chatInput.focus(); this.g.input.typing = true; }
  closeChat() { this.el.chat.classList.remove('typing'); this.el.chatInput.blur(); this.g.input.typing = false; }
  chatting() { return this.el.chat.classList.contains('typing'); }
  addChat(name, text, team) {
    const line = document.createElement('div');
    line.className = 'chat-line';
    line.innerHTML = `<b class="${team === this.g.myTeam() ? 'ally' : 'enemy'}">${esc(name)}</b> ${esc(text)}`;
    this.el.chatLog.appendChild(line);
    while (this.el.chatLog.children.length > 7) this.el.chatLog.firstChild.remove();
    setTimeout(() => line.classList.add('old'), 9000);
  }
}

function portrait(p, ally, view) {
  const ag = AGENTS[p.agent];
  const role = ROLES[ag.role];
  const hp = ally ? `<span class="pt-hp" style="width:${Math.max(0, Math.min(100, p.hp))}%"></span>` : '';
  const ult = ally && p.ult >= ag.abilities.X.ult ? '<span class="pt-ult"></span>' : '';
  return `<div class="pt ${ally ? 'ally' : 'enemy'} ${p.alive ? '' : 'dead'} ${p.hasSpike && ally ? 'spike' : ''}" title="${esc(p.name)} · ${esc(ag.name)}" style="--ag:${ag.color}">
    <span class="pt-in">${esc(ag.name.slice(0, 2).toUpperCase())}</span>${hp}${ult}<span class="pt-role" style="background:${role.color}"></span></div>`;
}

const TEMPLATE = `
<div class="hud-top">
  <div class="team-row us" data-el="teamUs"></div>
  <div class="scorebox">
    <div class="score ally" data-el="scoreUs">0</div>
    <div class="mid"><div data-el="timer" class="timer">0:00</div><div class="spike-icon" data-el="spikeIcon"></div><div data-el="round" class="round"></div><div data-el="side" class="side"></div></div>
    <div class="score enemy" data-el="scoreThem">0</div>
  </div>
  <div class="team-row them" data-el="teamThem"></div>
</div>
<canvas class="minimap" data-el="minimap" width="232" height="198"></canvas>
<div class="bigmap-wrap" data-el="bigmapWrap"><canvas data-el="bigmap" width="680" height="580"></canvas></div>
<div class="killfeed" data-el="killfeed"></div>
<div class="crosshair" data-el="crosshair"><i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i><i class="d"></i></div>
<div class="hitmarker" data-el="hitmarker"><i></i><i></i><i></i><i></i></div>
<div class="scope" data-el="scope"><div class="scope-ring"></div></div>
<div class="damage" data-el="damage"></div>
<div class="flash" data-el="flash"></div>
<div class="smoke-in" data-el="smokeIn"></div>
<div class="slowed" data-el="slowed"></div>
<div class="banner" data-el="banner"></div>
<div class="spectate" data-el="spectate"></div>
<div class="prompt" data-el="prompt"></div>
<div class="action" data-el="action"><div class="action-label" data-el="actionLabel"></div><div class="action-track"><div class="action-bar" data-el="actionBar"></div><div class="action-half" data-el="actionHalf"></div></div></div>
<div class="bottom">
  <div class="abilities" data-el="abilities"></div>
  <div class="vitals" data-el="vitals">
    <div class="hpbox"><span class="lbl">PV</span><span class="hp" data-el="hp">100</span><div class="bar"><div class="fill hp-fill" data-el="hpBar"></div></div></div>
    <div class="armorbox"><span class="lbl">BOUCLIER</span><span class="armor" data-el="armor">0</span><div class="bar"><div class="fill armor-fill" data-el="armorBar"></div></div></div>
  </div>
</div>
<div class="ammo" data-el="ammo"><div class="weapon" data-el="weapon"></div><div class="nums"><span class="mag" data-el="mag"></span><span class="reserve" data-el="reserve"></span></div><div class="credits" data-el="credits"></div></div>
<div class="buy" data-el="buy"></div>
<div class="scoreboard" data-el="score"></div>
<div class="chat" data-el="chat"><div class="chat-log" data-el="chatLog"></div><input class="chat-input" data-el="chatInput" maxlength="120" placeholder="Message… (Entrée pour envoyer)"></div>
<div class="fps" data-el="fps"></div>
`;
