// Session de jeu : relie la simulation (solo / hôte) ou l'état réseau (client) au joueur local,
// au rendu, au son et au HUD. La boucle est à pas fixe pour la logique, libre pour l'affichage.
import { TICK, SNAP_RATE, WEAPONS, AGENTS, ABILITY_TYPES, PLAYER } from './config.js';
import { MAPS } from './maps.js';
import { World } from './world.js';
import { Sim, flashStrength } from './sim.js';
import { stepBody, dirFromAngles, eyeHeight, blinkTarget, speedFrac } from './physics.js';
import { traceShot, spreadFor, coneDir, weaponOf, heldOf, bestSlot, GunState } from './combat.js';
import { Renderer } from './render.js';
import { Input, keyLabel } from './input.js';
import { Hud } from './hud.js';

// --------------------------------------------------------------------------
// État tenu par un client à partir des instantanés de l'hôte.
class ClientState {
  constructor() {
    this.players = []; this.byId = new Map();
    this.effects = []; this.projectiles = []; this.drops = []; this.history = [];
    this.spike = { state: 'none', x: 0, y: 0, z: 0, progress: 0 };
    this.phase = 'pre'; this.phaseTime = 0; this.round = 0; this.score = [0, 0]; this.attackers = 0; this.overtime = false;
    this.baseTime = 0; this.recvAt = performance.now(); this.basePhaseTime = 0;
    this.ammo = new Map();
    this.winner = -1;
  }
  get time() { return this.baseTime + Math.min(0.3, (performance.now() - this.recvAt) / 1000); }

  apply(s, localId, local) {
    this.baseTime = s.t; this.recvAt = performance.now();
    if (s.rd !== this.round) this.ammo.clear();
    this.phase = s.ph; this.basePhaseTime = s.pt; this.round = s.rd; this.score = s.sc; this.attackers = s.at; this.overtime = !!s.ot;
    this.spike = s.sp; this.effects = s.fx; this.projectiles = s.pj; this.drops = s.dr;
    if (s.hist) this.history = s.hist;
    if (s.win !== undefined) this.winner = s.win;
    for (const q of s.pl) {
      let p = this.byId.get(q.id);
      if (!p) {
        // On attend un instantané complet (nom, équipe, agent) avant de créer un joueur.
        if (q.name === undefined) continue;
        p = { vx: 0, vy: 0, vz: 0, _deathT: undefined };
        this.byId.set(q.id, p); this.players.push(p);
      }
      const isMe = q.id === localId;
      const wasAlive = p.alive;
      if (isMe && p.spawnSeq === q.spawnSeq && p.alive && q.alive) {
        // Le client garde la main sur sa position, sa visée et ses munitions.
        const keep = { x: p.x, y: p.y, z: p.z, vx: p.vx, vz: p.vz, yaw: p.yaw, pitch: p.pitch, crouch: p.crouch, grounded: p.grounded, walking: p.walking, slot: p.slot };
        Object.assign(p, q, keep);
      } else {
        Object.assign(p, q);
        if (isMe && local) local.onRespawnSnap();
      }
      if (wasAlive && !q.alive) p._deathT = this.time;
      if (isMe) {
        for (const k of ['primary', 'secondary']) {
          const h = p[k];
          if (!h) continue;
          const a = this.ammo.get(h.uid);
          if (a) { h.mag = a.mag; h.reserve = a.reserve; } else this.ammo.set(h.uid, { mag: h.mag, reserve: h.reserve });
        }
      }
    }
  }
  get phaseTimeNow() { return this.basePhaseTime - Math.min(0.3, (performance.now() - this.recvAt) / 1000); }
}

// --------------------------------------------------------------------------
export class Game {
  constructor(o) {
    this.o = o;
    this.role = o.role;                 // 'solo' | 'host' | 'client'
    this.cfg = o.cfg;                   // { map, mode, difficulty, format, roster }
    this.localId = o.localId;
    this.settings = o.settings;
    this.audio = o.audio;
    this.net = o.net;
    this.root = o.root;
    this.world = new World(MAPS[this.cfg.map]);
    this.running = false;
    this.fps = 0; this.ping = null;
    this.camPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
    this.spectating = null;
    this.sendAcc = 0; this.snapAcc = 0; this.snapCount = 0;
    this.pendingEvents = [];
    this.killStreak = 0;
    this.lastBeep = 0;

    if (this.role === 'client') {
      this.state = new ClientState();
    } else {
      this.sim = new Sim({ world: this.world, mapDef: MAPS[this.cfg.map], mode: this.cfg.mode, difficulty: this.cfg.difficulty, format: this.cfg.format, roster: this.cfg.roster });
    }
    this.canvas = o.canvas;
    this.renderer = new Renderer(this.canvas, this.world, this.settings);
    this.input = new Input(this.canvas, this.settings.binds);
    this.hud = new Hud(o.hudRoot, this);
    this.local = new LocalPlayer(this);
    this.input.onLockChange = (locked) => o.onLockChange && o.onLockChange(locked);
    this._resize = () => this.renderer.resize();
    window.addEventListener('resize', this._resize);
  }

  // --- accès à l'état -------------------------------------------------------
  get view() { return this.sim || this.state; }
  get time() { return this.view.time; }
  phaseTime() { return this.sim ? this.sim.phaseTime : this.state.phaseTimeNow; }
  me() { return this.sim ? this.sim.byId.get(this.localId) : this.state.byId.get(this.localId); }
  myTeam() { const m = this.me(); return m ? m.team : 0; }
  modeLabel() { return this.cfg.mode === 'ranked' ? 'Classé' : this.cfg.mode === 'custom' ? 'Personnalisée' : 'Non classé'; }
  subject() {
    const me = this.me();
    if (!me) return null;
    if (me.alive) return me;
    return this.view.players.find((p) => p.id === this.spectating && p.alive) || null;
  }

  // --- envoi d'actions à l'autorité ------------------------------------------
  toHost(msg) {
    if (this.sim) this.sim.handle(this.localId, msg);
    else this.net.send(msg);
  }
  buy(item) {
    const me = this.me();
    if (!me || this.view.phase !== 'buy') { this.audio.ui('deny'); return; }
    this.toHost({ t: 'buy', item });
    this.audio.ui('buy');
  }
  sell(item) { this.toHost({ t: 'sell', item }); this.audio.ui('click'); }
  toggleReady() { const me = this.me(); if (me) this.toHost({ t: 'ready', on: !me.ready }); }
  sendChat(text) {
    const me = this.me();
    if (this.role === 'client') this.net.send({ t: 'chat', text });
    else { this.hud.addChat(me.name, text, me.team); if (this.role === 'host') this.o.broadcast({ t: 'chat', from: me.name, team: me.team, text }); }
  }

  // --- démarrage / arrêt -----------------------------------------------------
  start() {
    this.running = true;
    if (this.sim) this.sim.start();
    this.last = performance.now();
    this.acc = 0;
    this.frames = 0; this.fpsT = this.last;
    const loop = (t) => { if (!this.running) return; this._frame(t); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this._resize);
    this.input.dispose();
    this.renderer.dispose();
  }

  // Messages venant d'un client (côté hôte).
  onClientMessage(pid, msg) {
    if (!this.sim) return;
    if (msg.t === 'chat') {
      const p = this.sim.byId.get(pid);
      if (!p) return;
      const text = String(msg.text || '').slice(0, 120);
      this.hud.addChat(p.name, text, p.team);
      this.o.broadcast({ t: 'chat', from: p.name, team: p.team, text });
      return;
    }
    if (msg.t === 'ping') { this.o.sendTo(pid, { t: 'pong', c: msg.c }); return; }
    this.sim.handle(pid, msg);
  }

  // Messages venant de l'hôte (côté client).
  onHostMessage(msg) {
    if (msg.t === 'snap') {
      this.state.apply(msg.s, this.localId, this.local);
      // La physique locale du client doit connaître les murs d'énergie et les barrières.
      this.world.dynWalls = this.state.effects.filter((e) => e.type === 'wall');
      if (this.world.barriersUp !== (this.state.phase === 'buy')) this.world.setBarriers(this.state.phase === 'buy');
    }
    else if (msg.t === 'ev') this._events(msg.list);
    else if (msg.t === 'chat') this.hud.addChat(msg.from, msg.text, msg.team);
    else if (msg.t === 'pong') this.ping = Math.round(performance.now() - msg.c);
  }

  // --- boucle ----------------------------------------------------------------
  _frame(t) {
    let dt = (t - this.last) / 1000;
    this.last = t;
    if (dt > 0.25) dt = 0.25;
    this.frames++;
    if (t - this.fpsT > 500) { this.fps = Math.round(this.frames * 1000 / (t - this.fpsT)); this.frames = 0; this.fpsT = t; }

    this.local.frameInput();
    this.acc += dt;
    let steps = 0;
    while (this.acc >= TICK && steps < 8) {
      this.local.step(TICK);
      if (this.sim) {
        this.sim.step(TICK);
        const ev = this.sim.drainEvents();
        if (ev.length) { this._events(ev); if (this.role === 'host') this.pendingEvents.push(...ev); }
      }
      this.acc -= TICK; steps++;
    }
    if (steps === 8) this.acc = 0;

    if (this.role === 'host') {
      if (this.pendingEvents.length) { this.o.broadcast({ t: 'ev', list: this.pendingEvents }); this.pendingEvents = []; }
      this.snapAcc += dt;
      if (this.snapAcc >= 1 / SNAP_RATE) {
        this.snapAcc = 0;
        const full = this.snapCount++ % 5 === 0;
        this.o.broadcast({ t: 'snap', s: this.sim.snapshot(full) });
      }
    } else if (this.role === 'client') {
      this.sendAcc += dt;
      if (this.sendAcc >= 1 / 30) { this.sendAcc = 0; this.local.sendState(); }
      this.pingAcc = (this.pingAcc || 0) + dt;
      if (this.pingAcc > 2) { this.pingAcc = 0; this.net.send({ t: 'ping', c: performance.now() }); }
    }

    this._present(dt);
    this.input.endFrame();
  }

  _present(dt) {
    const view = this.view, me = this.me();
    if (!me || !me.agent) return;
    this.renderer.setLocalTeam(me.team);
    this.renderer.setBarriers(view.phase === 'buy');
    const viewTime = view.time;
    const cam = this.local.camera();
    this.camPose = cam;
    this.audio.setListener(cam.x, cam.y, cam.z, cam.yaw);
    this._spikeAudio(view);
    const rv = {
      time: viewTime, players: view.players, effects: view.effects, projectiles: view.projectiles, drops: view.drops, spike: view.spike,
      firstPersonId: cam.firstPersonId, beepPulse: this.beepPulse || 0, camPos: cam,
    };
    this.renderer.setViewmodel(cam.viewWeapon, cam.viewAgent);
    this.renderer.update(rv, cam, dt);
    this.renderer.render();
    // Positions réellement affichées (interpolées) : la minicarte et la visée s'y fient.
    for (const p of view.players) {
      const c = p.id === this.localId ? null : this.renderer.chars.get(p.id);
      p.rx = c ? c.pos.x : p.x; p.rz = c ? c.pos.z : p.z;
    }
    const hv = { ...rv, phase: view.phase, phaseTime: this.phaseTime(), round: view.round, score: view.score, attackers: view.attackers, overtime: view.overtime, history: view.history };
    this.hud.update(hv, me, this.local, dt);
  }

  // Bips du spike, de plus en plus rapides.
  _spikeAudio(view) {
    const sp = view.spike;
    this.beepPulse = Math.max(0, (this.beepPulse || 0) - 0.05);
    if (sp.state !== 'planted' || view.phase !== 'planted') return;
    const left = Math.max(0, this.phaseTime());
    const interval = left > 20 ? 1.0 : left > 10 ? 0.5 : left > 5 ? 0.25 : 0.12;
    const t = performance.now() / 1000;
    if (t - this.lastBeep >= interval) {
      this.lastBeep = t;
      this.beepPulse = 1;
      this.audio.beep({ x: sp.x, y: sp.y, z: sp.z }, left < 10);
    }
  }

  // --- événements ------------------------------------------------------------
  _events(list) {
    const view = this.view, me = this.me();
    if (!me || !me.agent) return;
    for (const e of list) {
      switch (e.e) {
        case 'shot': {
          if (e.id === this.localId) break;
          const shooter = view.players.find((p) => p.id === e.id);
          const w = WEAPONS[e.w];
          this.audio.shot(w ? w.sound : 'rifle', { x: e.ox, y: e.oy, z: e.oz });
          const yaw = shooter ? shooter.yaw : 0;
          const mx = e.ox - Math.sin(yaw) * 0.6 + Math.cos(yaw) * 0.15, mz = e.oz - Math.cos(yaw) * 0.6 - Math.sin(yaw) * 0.15, my = e.oy - 0.25;
          for (const [x, y, z, hit] of e.pts) {
            this.renderer.addTracer(mx, my, mz, x, y, z, shooter && shooter.team === me.team ? 0xbff7ee : 0xffc9a0, 0.06);
            if (!hit) this.renderer.addImpact(x, y, z, null, false);
          }
          this.renderer.addPuff(mx, my, mz, 0xffd28a, 0.35, 0.05, 0);
          break;
        }
        case 'hurt':
          if (e.v === this.localId) {
            if (e.a >= 0 && e.a !== this.localId) this.hud.damage(e.ax, e.az);
            if (e.n >= 1) this.audio.hurt();
          }
          break;
        case 'kill': {
          this.hud.addKill(view, e);
          if (e.k === this.localId && e.v !== this.localId) {
            this.killStreak++;
            this.audio.kill(this.killStreak);
            this.local.hitKill = true; this.local.hitT = performance.now() / 1000;
          }
          if (e.v === this.localId) {
            this.killStreak = 0;
            const killer = view.players.find((p) => p.id === e.k);
            this.spectating = null;
            const wn = e.w === 'spike' ? 'le Spike' : WEAPONS[e.w]?.name || 'compétence';
            this.hud.banner('ÉLIMINÉ', killer && killer.id !== me.id ? `par ${killer.name} · ${wn}${e.hs ? ' · tir à la tête' : ''}` : '', 'loss', 3);
          }
          break;
        }
        case 'snd': {
          if (e.id === this.localId && (e.s === 'step' || e.s === 'buy' || e.s === 'sell' || e.s === 'knife')) break;
          const pos = { x: e.x, y: e.y, z: e.z };
          if (e.s === 'step') this.audio.step(pos);
          else if (e.s === 'knife') this.audio.knife(pos);
          else if (e.s === 'teleport') { if (e.id !== this.localId) this.audio.ability('teleport', pos); }
          else if (e.s === 'smoke') this.audio.ability('smoke', pos);
          else if (e.s === 'molly') this.audio.ability('molly', pos);
          else if (e.s === 'slow') this.audio.ability('slow', pos);
          else if (e.s === 'stim') this.audio.ability('stim', pos);
          else if (e.s === 'wall') this.audio.ability('wall', pos);
          else if (e.s === 'trapSet') this.audio.ability('trap', pos);
          else if (e.s === 'trapHit') this.audio.ability('trapHit', pos);
          else if (e.s === 'bounce') this.audio.ability('bounce', pos);
          else if (e.s === 'defuseStart' || e.s === 'halfDefuse') this.audio.defuseTick(pos);
          else if (e.s === 'pickup' || e.s === 'spikeDrop') this.audio.equip();
          break;
        }
        case 'abil': {
          const pos = e.id === this.localId ? null : { x: e.x, y: e.y, z: e.z };
          if (e.k === 'X') {
            this.audio.ability('ult', pos);
            const p = view.players.find((q) => q.id === e.id);
            if (p && e.id !== this.localId) this.hud.banner(p.team === me.team ? 'ULTIME ALLIÉ' : 'ULTIME ENNEMI', `${p.name} · ${AGENTS[p.agent].abilities.X.name}`, p.team === me.team ? 'win' : 'loss', 2.2);
          } else if (['dash', 'blink', 'heal'].includes(e.ty)) this.audio.ability(e.ty, pos);
          else if (e.ty === 'flash' || e.ty === 'molly' || e.ty === 'reveal' || e.ty === 'slow' || e.ty === 'stim' || e.ty === 'smoke') this.audio.ability('bounce', pos);
          break;
        }
        case 'flash': {
          this.renderer.addFlashPop(e.x, e.y, e.z);
          this.audio.ability('flash', { x: e.x, y: e.y, z: e.z });
          if (me.alive) {
            const f = flashStrength(this.world, me, e.x, e.y, e.z, view.effects.filter((q) => q.type === 'smoke' && q.k > 0.15));
            if (f > 0) this.local.flashUntil = Math.max(this.local.flashUntil, view.time + ABILITY_TYPES.flash.duration * f * (e.team === me.team ? 0.6 : 1));
          }
          break;
        }
        case 'pulse':
          this.renderer.addRing(e.x, e.y, e.z, e.global ? 40 : e.r, e.heal ? 0x8dff9e : e.team === me.team ? 0x3fe0c8 : 0xff5468, e.global ? 1.4 : 0.9);
          this.audio.ability('reveal', e.global ? null : { x: e.x, y: e.y, z: e.z });
          break;
        case 'planted':
          this.audio.plant({ x: e.x, y: e.y, z: e.z });
          this.audio.sting('plant');
          this.hud.banner('SPIKE POSÉ', `Site ${e.site}`, view.attackers === me.team ? 'win' : 'loss', 2.5);
          break;
        case 'defused':
          this.hud.banner('SPIKE DÉSAMORCÉ', '', view.attackers === me.team ? 'loss' : 'win', 2.5);
          break;
        case 'explode':
          this.renderer.addExplosion(e.x, e.y, e.z);
          this.audio.explode({ x: e.x, y: e.y, z: e.z });
          break;
        case 'phase':
          if (e.ph === 'buy') {
            this.spectating = null;
            if (e.sw) this.hud.banner('CHANGEMENT DE CAMP', view.attackers === me.team ? 'Vous passez en attaque' : 'Vous passez en défense', '', 3.5);
            else this.hud.banner(`MANCHE ${e.rd}`, view.attackers === me.team ? 'ATTAQUE · Phase d\'achat' : 'DÉFENSE · Phase d\'achat', '', 2.6);
            this.audio.sting('buy');
          } else if (e.ph === 'live') {
            this.hud.toggleBuy(false);
            this.audio.sting('start');
          }
          break;
        case 'banner':
          if (e.kind === 'overtime') this.hud.banner('PROLONGATIONS', 'Il faut deux manches d\'écart', '', 3.5);
          break;
        case 'roundEnd': {
          this.hud.roundEndBanner(e, me.team);
          this.audio.sting(e.over ? 'match' : e.w === me.team ? 'win' : 'loss');
          if (e.half) setTimeout(() => this.running && this.hud.banner('MI-TEMPS', 'Changement de camp', '', 3), 3800);
          break;
        }
        case 'matchEnd':
          setTimeout(() => this._finish(e.w), 1500);
          break;
      }
    }
  }

  _finish(winner) {
    if (!this.running) return;
    const view = this.view, me = this.me();
    const rounds = view.history.length || view.round;
    const result = {
      won: winner === me.team, winner, myTeam: me.team, score: view.score.slice(), rounds,
      map: this.cfg.map, mode: this.cfg.mode, difficulty: this.cfg.difficulty, format: this.cfg.format,
      players: view.players.map((p) => ({ id: p.id, name: p.name, team: p.team, agent: p.agent, isBot: p.isBot, k: p.k, d: p.d, a: p.a, score: p.score, dmg: p.dmg, fb: p.fb, hs: p.hs, hits: p.hits, plants: p.plants, defuses: p.defuses })),
      localId: this.localId,
    };
    this.input.unlock();
    this.o.onFinish && this.o.onFinish(result);
  }
}

// --------------------------------------------------------------------------
// Joueur local : prédiction du mouvement, tir, compétences, interactions, caméra.
class LocalPlayer {
  constructor(game) {
    this.g = game;
    this.yaw = 0; this.pitch = 0;
    this.gun = new GunState();
    this.zoomed = false;
    this.seq = -1;
    this.stepAcc = 0;
    this.flashUntil = 0;
    this.hitT = -9; this.hitHead = false; this.hitKill = false;
    this.prompt = '';
    this.inSmoke = false; this.slowed = false;
    this.dashUntil = 0;
    this.interactHeld = false;
    this.mouse = { dx: 0, dy: 0 };
    this.lastAbility = 0;
    this.eyeY = PLAYER.eye;
  }

  get settings() { return this.g.settings; }
  get input() { return this.g.input; }

  onRespawnSnap() { this.seq = -1; }

  heldAmmo() { const me = this.g.me(); return me ? heldOf(me) : null; }
  reloading() { return this.gun.reloading(this.g.time); }
  get scoped() { const me = this.g.me(); return this.zoomed && me && WEAPONS[weaponOf(me).id]?.zoom >= 2; }

  // Lecture des entrées « par image » (souris, bascules, menus).
  frameInput() {
    const g = this.g, inp = this.input, me = g.me(), hud = g.hud;
    if (!me || !me.agent) return;
    const view = g.view;

    if (inp.hit('chat') && !hud.chatting() && g.role !== 'solo') { hud.openChat(); return; }
    if (hud.chatting()) { inp.takeMouse(); return; }

    // Boutique, tableau des scores, grande carte
    if (inp.hit('buy')) {
      if (view.phase === 'buy' && me.alive) { hud.toggleBuy(); if (hud.buyOpen) inp.unlock(); else inp.lock(); }
      else this.g.audio.ui('deny');
    }
    hud.toggleScore(inp.is('score'));
    hud.bigMap = inp.is('map');

    const m = inp.takeMouse();
    this.mouse = m;
    if (!hud.buyOpen && inp.locked) {
      const base = this.settings.sens * 0.0022;
      const zoomK = this.zoomed ? (this.scoped ? this.settings.scopeSens : 0.85) / this._zoom() : 1;
      this.yaw -= m.dx * base * zoomK;
      this.pitch -= m.dy * base * zoomK * (this.settings.invertY ? -1 : 1);
      this.pitch = Math.max(-1.52, Math.min(1.52, this.pitch));
    }

    if (!me.alive) {
      // Observation : clic pour changer de coéquipier suivi.
      const mates = view.players.filter((p) => p.team === me.team && p.alive && p.id !== me.id);
      if (!mates.find((p) => p.id === g.spectating)) g.spectating = mates[0]?.id ?? null;
      if ((inp.firePressed || inp.hit('jump')) && mates.length) {
        const i = mates.findIndex((p) => p.id === g.spectating);
        g.spectating = mates[(i + 1) % mates.length].id;
      }
      return;
    }
    if (hud.buyOpen) return;

    // Changement d'arme
    const now = g.time;
    const want = inp.hit('slot1') ? 'primary' : inp.hit('slot2') ? 'secondary' : inp.hit('slot3') ? 'melee' : inp.hit('slot4') ? 'spike' : null;
    let slot = want;
    if (!slot && inp.wheel) {
      const order = ['primary', 'secondary', 'melee'].filter((s) => s === 'melee' || me[s]);
      const i = Math.max(0, order.indexOf(me.slot));
      slot = order[(i + (inp.wheel > 0 ? 1 : order.length - 1)) % order.length];
    }
    if (slot && slot !== me.slot) {
      const ok = slot === 'melee' || (slot === 'spike' ? me.hasSpike : !!me[slot]);
      if (ok) { me.slot = slot; this.zoomed = false; this.gun.equip(now, weaponOf(me)); this.g.audio.equip(); }
    }

    // Zoom / lunette (bascule)
    const w = weaponOf(me);
    if (inp.altPressed && !w.melee && me.slot !== 'spike') {
      if (w.zoom > 1) { this.zoomed = !this.zoomed; this.g.audio.equip(); }
    }
    if (inp.altPressed && w.melee) this._knife(true);

    // Recharge
    if (inp.hit('reload')) this._reload();

    // Lâcher
    if (inp.hit('drop')) g.toHost({ t: 'drop' });

    // Compétences
    for (const k of ['C', 'Q', 'E', 'X']) if (inp.hit('abil' + k)) this._ability(k);
  }

  _zoom() {
    const me = this.g.me();
    if (!me || !this.zoomed) return 1;
    return weaponOf(me).zoom || 1;
  }

  // Pas fixe : déplacement, tir, interactions.
  step(dt) {
    const g = this.g, me = g.me(), inp = this.input, view = g.view;
    if (!me || !me.agent) return;
    const now = g.time;

    if (me.spawnSeq !== this.seq) {
      this.seq = me.spawnSeq;
      this.yaw = me.yaw; this.pitch = 0;
      this.gun.reset(); this.zoomed = false; this.flashUntil = 0; this.dashUntil = 0;
      if (g.state) g.state.ammo.clear();
      g.hud.toggleBuy(false);
    }
    if (!me.alive) { this.zoomed = false; return; }
    // Une nouvelle arme (achat, ramassage) est sortie automatiquement.
    for (const k of ['primary', 'secondary']) {
      const uid = me[k] ? me[k].uid : null;
      if (this.knownUid?.[k] !== undefined && uid && uid !== this.knownUid[k]) { me.slot = k; this.zoomed = false; this.gun.equip(now, WEAPONS[me[k].id]); }
      (this.knownUid ||= {})[k] = uid;
    }
    const w = weaponOf(me), held = heldOf(me);
    this.gun.update(dt, now, w);
    if (this.gun.finishReload(now, w, held)) this._syncAmmo();
    if (me.slot === 'spike' && !me.hasSpike) me.slot = bestSlot(me);
    if (me.slot !== 'melee' && me.slot !== 'spike' && !me[me.slot]) me.slot = bestSlot(me);

    // Effets de zone (ralentissement, fumée)
    this.slowed = me.slowUntil > now || view.effects.some((e) => e.type === 'slow' && Math.hypot(me.x - e.x, me.z - e.z) < e.r && Math.abs(me.y - e.y) < 2.5);
    const ey = me.y + eyeHeight(me);
    this.inSmoke = view.effects.some((e) => e.type === 'smoke' && e.k > 0.3 && Math.hypot(me.x - e.x, ey - (e.y + 1.2), me.z - e.z) < e.r * e.k * 0.9);

    // Interactions (F) : ramasser, poser, désamorcer.
    this._interact(me, view, now);

    // Déplacement
    const typing = g.hud.chatting();
    const busy = !!me.action;
    const kin = typing ? { fwd: 0, side: 0, jump: false, crouch: false, walk: false } : {
      fwd: (inp.is('forward') ? 1 : 0) - (inp.is('back') ? 1 : 0),
      side: (inp.is('right') ? 1 : 0) - (inp.is('left') ? 1 : 0),
      jump: inp.is('jump'), crouch: inp.is('crouch'), walk: inp.is('walk'),
    };
    if (busy) { kin.fwd = 0; kin.side = 0; kin.jump = false; }
    let speed = w.moveMult || 1;
    if (this.slowed) speed *= ABILITY_TYPES.slow.factor;
    if (me.stimUntil > now) speed *= 1.1;
    if (me.overdriveUntil > now) speed *= 1.15;
    if (this.zoomed && w.zoom >= 2) speed *= 0.75;
    const res = stepBody(me, { ...kin, yaw: this.yaw }, dt, g.world, { speed, noControl: this.dashUntil > now });
    me.walking = kin.walk;
    me.yaw = this.yaw; me.pitch = this.pitch;
    if (res.teleported) { this.yaw = res.yaw; me.yaw = res.yaw; g.audio.ability('teleport', null); }
    if (res.landed) g.audio.land(null);
    if (me.grounded && !me.crouch && !kin.walk && Math.hypot(me.vx, me.vz) > PLAYER.walkSpeed + 0.4) {
      this.stepAcc += res.moved;
      if (this.stepAcc > 2.4) { this.stepAcc = 0; g.audio.step(null, 0.9); }
    }

    // Tir
    const canShoot = !g.hud.buyOpen && inp.locked && !typing && !busy && me.slot !== 'spike';
    if (canShoot && inp.fire && (w.auto || inp.firePressed || (w.melee && inp.fire))) {
      if (w.melee) this._knife(false);
      else if (held && held.mag <= 0) { if (inp.firePressed) { this.g.audio.dry(); this._reload(); } }
      else if (this.gun.ready(now, w, held)) this._fire(me, w, held, now);
    }
  }

  _syncAmmo() {
    const me = this.g.me(), st = this.g.state;
    if (!st || !me) return;
    for (const k of ['primary', 'secondary']) { const h = me[k]; if (h) st.ammo.set(h.uid, { mag: h.mag, reserve: h.reserve }); }
  }

  _reload() {
    const me = this.g.me();
    const w = weaponOf(me), held = heldOf(me);
    if (this.gun.startReload(this.g.time, w, held)) { this.zoomed = false; this.g.audio.reload(); }
  }

  _positions() {
    const r = this.g.renderer;
    return (q) => { const c = r.chars.get(q.id); return c ? { x: c.pos.x, y: c.pos.y, z: c.pos.z, crouch: q.crouch } : q; };
  }

  _fire(me, w, held, now) {
    const g = this.g;
    held.mag--;
    this._syncAmmo();
    const rate = (me.stimUntil > now ? 1.15 : 1) * (me.overdriveUntil > now ? 1.15 : 1);
    const bloom = this.gun.shoot(now, w, rate);
    const scopedNow = this.zoomed && w.zoom >= 2;
    const spread = spreadFor(w, { speed: speedFrac(me), grounded: me.grounded, crouch: me.crouch, zoomed: this.zoomed, bloom }) + (w.zoom >= 2 && !scopedNow ? 0.02 : 0);
    const dir = dirFromAngles(this.yaw + this.gun.recoilY, this.pitch + this.gun.recoilP);
    const ex = me.x, ey = me.y + eyeHeight(me), ez = me.z;
    const shots = [];
    let anyHit = false, head = false;
    const positions = this._positions();
    // Origine visuelle des traçantes : la bouche du canon.
    const ox = ex + Math.cos(this.yaw) * 0.18 - Math.sin(this.yaw) * 0.5, oz = ez - Math.sin(this.yaw) * 0.18 - Math.cos(this.yaw) * 0.5, oy = ey - 0.16;
    for (let k = 0; k < (w.pellets || 1); k++) {
      const d = coneDir(dir.x, dir.y, dir.z, spread);
      const tr = traceShot(g.world, g.view.players, me, ex, ey, ez, d.x, d.y, d.z, 250, positions);
      const t = tr.hit ? tr.hit.t : tr.tMap;
      const end = [ex + d.x * t, ey + d.y * t, ez + d.z * t];
      const s = { e: end, h: [] };
      if (tr.hit) {
        s.h.push({ id: tr.hit.player.id, z: tr.hit.zone, d: Math.round(tr.hit.t * 10) / 10 });
        anyHit = true; if (tr.hit.zone === 'head') head = true;
        g.renderer.addImpact(end[0], end[1], end[2], null, true);
      } else if (tr.mapHit) {
        if (tr.mapHit.wall) s.wall = tr.mapHit.wall.id;
        g.renderer.addImpact(end[0], end[1], end[2], tr.mapHit, false);
      }
      if (k < 3 || k % 3 === 0) g.renderer.addTracer(ox, oy, oz, end[0], end[1], end[2], 0xffe7b0, 0.05);
      shots.push(s);
    }
    g.toHost({ t: 'fire', w: w.id, shots });
    me.lastShotT = now;
    g.audio.shot(w.sound, null);
    g.renderer.vmKick(Math.min(1, 0.35 + w.kick * 8));
    g.renderer.muzzleLight(ox, oy, oz, 0.05);
    if (anyHit) { this.hitT = performance.now() / 1000; this.hitHead = head; this.hitKill = false; g.audio.hit(head); }
    if (w.bolt) this.zoomed = false;
    if (held.mag <= 0 && held.reserve > 0) setTimeout(() => this._reload(), 120);
  }

  _knife(heavy) {
    const g = this.g, me = g.me(), now = g.time, w = WEAPONS.knife;
    if (!this.gun.ready(now, w, null)) return;
    this.gun.shoot(now, w, heavy ? 0.6 : 1);
    const dir = dirFromAngles(this.yaw, this.pitch);
    const ey = me.y + eyeHeight(me);
    const tr = traceShot(g.world, g.view.players, me, me.x, ey, me.z, dir.x, dir.y, dir.z, w.range, this._positions());
    const shots = [{ e: [me.x + dir.x * 2, ey + dir.y * 2, me.z + dir.z * 2], h: tr.hit ? [{ id: tr.hit.player.id, z: 'body', d: 1 }] : [] }];
    g.toHost({ t: 'fire', w: 'knife', shots });
    g.renderer.vmSwing();
    g.audio.knife(null);
    if (tr.hit) { this.hitT = performance.now() / 1000; this.hitHead = false; g.audio.hit(false); }
  }

  _interact(me, view, now) {
    const g = this.g, inp = this.input;
    const held = inp.is('interact') && !g.hud.chatting() && !g.hud.buyOpen;
    this.prompt = '';
    const key = '[' + keyLabel(g.settings.binds.interact) + ']';
    // Arme au sol
    const drop = view.drops.reduce((best, d) => { const dist = Math.hypot(d.x - me.x, d.z - me.z); return dist < 2 && (!best || dist < best.dist) ? { d, dist } : best; }, null);
    // Spike
    const sp = view.spike;
    const atk = me.team === view.attackers;
    let action = null;
    if (atk && me.hasSpike && view.phase === 'live') {
      if (g.world.siteAt(me.x, me.z)) { action = 'plant'; this.prompt = `${key} Maintenir pour poser le spike`; }
      else if (!drop) this.prompt = '';
    } else if (!atk && view.phase === 'planted' && sp.state === 'planted' && Math.hypot(me.x - sp.x, me.z - sp.z) < 1.9 && Math.abs(me.y - sp.y) < 1.5) {
      action = 'defuse'; this.prompt = `${key} Maintenir pour désamorcer${sp.half ? ' (moitié sauvegardée)' : ''}`;
    }
    if (!action && drop) {
      this.prompt = `${key} Ramasser ${WEAPONS[drop.d.w.id].name}`;
      if (inp.hit('interact')) g.toHost({ t: 'pick', drop: drop.d.id });
    }
    const want = held && action ? action : null;
    if (want && !me.grounded) return;
    if (want !== this.sentAction) {
      if (this.sentAction) g.toHost({ t: 'act', kind: this.sentAction, on: false });
      if (want) g.toHost({ t: 'act', kind: want, on: true });
      this.sentAction = want;
      if (want) { me.vx = 0; me.vz = 0; this.zoomed = false; }
    }
    if (want && g.role === 'client') { me.action = want; }
    if (!want && g.role === 'client' && me.action && !held) me.action = null;
  }

  _ability(key) {
    const g = this.g, me = g.me(), now = g.time;
    const view = g.view;
    if (view.phase !== 'live' && view.phase !== 'planted') { g.audio.ui('deny'); return; }
    const ab = AGENTS[me.agent].abilities[key];
    if (key === 'X' ? me.ult < ab.ult : me.abil[key] <= 0) { g.audio.ui('deny'); return; }
    if (now - this.lastAbility < 0.35) return;
    this.lastAbility = now;
    const ey = me.y + eyeHeight(me);
    const d = dirFromAngles(this.yaw, this.pitch);
    // Les déplacements personnels sont appliqués tout de suite (prédiction locale).
    if (ab.type === 'dash') {
      const T = ABILITY_TYPES.dash;
      const inp = this.input;
      let fx = (inp.is('forward') ? 1 : 0) - (inp.is('back') ? 1 : 0), sx = (inp.is('right') ? 1 : 0) - (inp.is('left') ? 1 : 0);
      if (!fx && !sx) fx = 1;
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      let vx = -sy * fx + cy * sx, vz = -cy * fx - sy * sx;
      const l = Math.hypot(vx, vz); vx /= l; vz /= l;
      me.vx = vx * T.power; me.vz = vz * T.power;
      this.dashUntil = now + 0.2;
      g.audio.ability('dash', null);
    } else if (ab.type === 'blink') {
      const t = blinkTarget(g.world, me, this.yaw, ABILITY_TYPES.blink.range);
      me.x = t.x; me.y = t.y; me.z = t.z;
      g.audio.ability('blink', null);
    } else if (key === 'X') {
      g.audio.ability('ult', null);
    }
    g.renderer.vmCast();
    if (g.role === 'client') {
      // Décompte local immédiat ; l'hôte confirmera via l'instantané.
      if (key === 'X') me.ult = 0; else me.abil[key] = Math.max(0, me.abil[key] - 1);
    }
    g.toHost({ t: 'ab', k: key, aim: { x: me.x, y: ey, z: me.z, dx: d.x, dy: d.y, dz: d.z } });
  }

  sendState() {
    const me = this.g.me();
    if (!me || !me.alive) return;
    const r = (v) => Math.round(v * 100) / 100;
    const am = {};
    for (const k of ['primary', 'secondary']) { const h = me[k]; if (h) am[k] = [h.uid, h.mag, h.reserve]; }
    this.g.net.send({ t: 'st', sq: me.spawnSeq, x: r(me.x), y: r(me.y), z: r(me.z), vx: r(me.vx), vz: r(me.vz), vy: r(me.vy || 0), yaw: r(this.yaw), pitch: r(this.pitch), cr: me.crouch ? 1 : 0, wk: me.walking ? 1 : 0, gr: me.grounded ? 1 : 0, sl: me.slot, am });
  }

  // Pose de la caméra pour le rendu (vue subjective ou observation).
  camera() {
    const g = this.g, me = g.me();
    const subj = g.subject();
    if (me && me.alive) {
      const target = me.crouch ? PLAYER.crouchEye : PLAYER.eye;
      this.eyeY += (target - this.eyeY) * 0.25;
      const w = weaponOf(me);
      const zoom = this._zoom();
      return {
        x: me.x, y: me.y + this.eyeY, z: me.z,
        yaw: this.yaw + this.gun.recoilY * 0.55, pitch: this.pitch + this.gun.recoilP * 0.55,
        zoom, firstPersonId: me.id, viewmodel: !this.scoped, viewWeapon: me.slot === 'spike' ? null : w.id, viewAgent: me.agent,
        speed: speedFrac(me), grounded: me.grounded, reloading: this.reloading(), ads: this.zoomed && !this.scoped, crouch: me.crouch,
        mouseDX: this.mouse.dx, mouseDY: this.mouse.dy,
      };
    }
    if (subj) {
      const c = g.renderer.chars.get(subj.id);
      const px = c ? c.pos.x : subj.x, py = c ? c.pos.y : subj.y, pz = c ? c.pos.z : subj.z;
      return {
        x: px, y: py + (subj.crouch ? PLAYER.crouchEye : PLAYER.eye), z: pz, yaw: subj.yaw, pitch: subj.pitch || 0,
        zoom: 1, firstPersonId: subj.id, viewmodel: true, viewWeapon: subj.wid || 'dard', viewAgent: subj.agent, speed: 0, grounded: true,
      };
    }
    // Personne à suivre : vue aérienne lente au-dessus de la carte.
    const w = g.world;
    const t = performance.now() / 1000;
    return { x: w.width / 2 + Math.sin(t * 0.1) * 20, y: 38, z: w.depth / 2 + 30, yaw: Math.sin(t * 0.1) * 0.3, pitch: -0.75, zoom: 1, firstPersonId: -1, viewmodel: false };
  }
}

