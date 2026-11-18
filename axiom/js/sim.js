// Simulation autoritaire d'une partie : manches, économie, spike, dégâts, compétences, bots.
// Elle tourne chez l'hôte (ou en solo). Les clients reçoivent des instantanés compacts.
import {
  PLAYER, TIMES, ECONOMY, FORMATS, WEAPONS, ARMOR, AGENTS, ABILITY_TYPES, DIFFICULTIES, TEAM_SIZE,
} from './config.js';
import { stepBody, dirFromAngles, eyeHeight, blinkTarget, speedFrac } from './physics.js';
import { traceShot, damageFor, spreadFor, coneDir, weaponOf, heldOf, bestSlot, GunState } from './combat.js';
import { BotBrain, TeamPlanner, botBuy } from './bot.js';

const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

export class Sim {
  constructor(o) {
    this.world = o.world;
    this.map = o.mapDef;
    this.mode = o.mode;
    this.difficulty = o.difficulty;
    this.diff = DIFFICULTIES[o.difficulty];
    this.format = FORMATS[o.format] || FORMATS.standard;
    this.uid = 1;
    this.players = o.roster.map((r) => this._makePlayer(r));
    this.byId = new Map(this.players.map((p) => [p.id, p]));
    this.time = 0;
    this.phase = 'pre';
    this.phaseTime = 0;
    this.round = 0;
    this.score = [0, 0];
    this.attackers = 0;
    this.overtime = false;
    this.lossStreak = [0, 0];
    this.pendingIncome = null;
    this.history = [];
    this.spike = { state: 'none', carrier: -1, x: 0, y: 0, z: 0, site: '', progress: 0, half: false, defuser: -1, planter: -1, plantT: 0 };
    this.effects = [];
    this.projectiles = [];
    this.drops = [];
    this.events = [];
    this.timers = [];
    this.matchOver = false;
    this.winner = -1;
    this.firstBlood = false;
    this.vis = new Uint8Array(this.players.length * this.players.length);
    this._spotT = 0;
    this.planners = [new TeamPlanner(this, 0), new TeamPlanner(this, 1)];
    for (const p of this.players) if (p.isBot) p.brain = new BotBrain(this, p);
  }

  _makePlayer(r) {
    return {
      id: r.id, name: r.name, team: r.team, agent: r.agent, isBot: !!r.isBot, peer: r.peer || null,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0,
      crouch: false, walking: false, grounded: true,
      hp: PLAYER.maxHp, armor: 0, armorType: null, alive: true,
      credits: ECONOMY.start,
      primary: null, secondary: this._newWeapon('dard'), slot: 'secondary',
      abil: { C: 0, Q: 0, E: 0 }, ult: 0, hasSpike: false,
      k: 0, d: 0, a: 0, score: 0, dmg: 0, fb: 0, plants: 0, defuses: 0, hs: 0, hits: 0,
      spawnSeq: 0, action: null, actionT: 0,
      slowUntil: 0, stimUntil: 0, overdriveUntil: 0, revealUntil: 0, revealTeam: -1,
      spot0: -9, spot1: -9, flashUntil: 0, lastShotT: -9,
      ready: false, bought: [], connected: true,
      gun: new GunState(), _healUntil: 0, _stepAcc: 0, _lastX: 0, _lastZ: 0, _dmgLog: new Map(), _dashUntil: 0,
      _inp: { fwd: 0, side: 0, jump: false, crouch: false, walk: false, yaw: 0 },
    };
  }

  _newWeapon(id) {
    const w = WEAPONS[id];
    return { id, uid: this.uid++, mag: w.mag, reserve: w.reserve };
  }

  emit(ev) { this.events.push(ev); }
  drainEvents() { const e = this.events; this.events = []; return e; }
  after(delay, fn) { this.timers.push({ at: this.time + delay, fn }); }
  defenders() { return 1 - this.attackers; }
  sideOf(p) { return p.team === this.attackers ? 'atk' : 'def'; }
  alive(team) { return this.players.filter((p) => p.team === team && p.alive); }
  humans() { return this.players.filter((p) => !p.isBot); }

  // ---------------------------------------------------------------------------
  start() { this._startRound(); }

  _startRound() {
    const played = this.round;
    this.round++;
    const wt = this.format.winTarget;
    let swapped = false;
    const enteringOT = !this.overtime && this.score[0] >= wt - 1 && this.score[1] >= wt - 1;
    if (enteringOT) this.overtime = true;
    if (this.overtime) {
      this.attackers = 1 - this.attackers; swapped = true;
      for (const p of this.players) { p.credits = ECONOMY.overtime; }
      if (enteringOT) this.emit({ e: 'banner', kind: 'overtime' });
    } else if (played === this.format.half) {
      this.attackers = 1 - this.attackers; swapped = true;
      for (const p of this.players) {
        p.credits = ECONOMY.start; p.primary = null; p.secondary = this._newWeapon('dard');
        p.armor = 0; p.armorType = null; p.abil.C = 0; p.abil.Q = 0; p._survived = false;
      }
      this.lossStreak = [0, 0];
      this.pendingIncome = null;
    }
    if (this.pendingIncome && !this.overtime) {
      for (const p of this.players) p.credits = Math.min(ECONOMY.max, p.credits + this.pendingIncome[p.team]);
    }
    this.pendingIncome = null;

    // Réinitialisation des joueurs
    const atkPts = this.world.spawnPoints('a', TEAM_SIZE);
    const defPts = this.world.spawnPoints('d', TEAM_SIZE);
    const slots = [0, 0];
    for (const p of this.players) {
      const atk = p.team === this.attackers;
      const pts = atk ? atkPts : defPts;
      const pt = pts[slots[atk ? 0 : 1]++ % pts.length];
      if (!p._survived) {
        p.primary = null; p.secondary = this._newWeapon('dard'); p.armor = 0; p.armorType = null;
      }
      for (const held of [p.primary, p.secondary]) if (held) { held.mag = WEAPONS[held.id].mag; held.reserve = WEAPONS[held.id].reserve; }
      p.alive = true; p.hp = PLAYER.maxHp; p._survived = false;
      p.x = pt.x; p.y = pt.y; p.z = pt.z; p.vx = p.vy = p.vz = 0; p.grounded = true; p.crouch = false;
      p.yaw = atk ? 0 : Math.PI; p.pitch = 0;
      p.slot = bestSlot(p); p.hasSpike = false; p.action = null; p.actionT = 0;
      p.slowUntil = p.stimUntil = p.overdriveUntil = p.revealUntil = 0; p.revealTeam = -1; p.flashUntil = 0;
      p._healUntil = 0; p._dashUntil = 0; p._dmgLog = new Map(); p.bought = []; p.ready = false;
      p._lastX = p.x; p._lastZ = p.z; p._stepAcc = 0;
      const free = AGENTS[p.agent].abilities.E.free || 0;
      p.abil.E = Math.max(p.abil.E, free);
      p.spawnSeq++;
      p.gun.reset();
      if (p.brain) p.brain.reset();
    }
    this.effects = []; this.projectiles = []; this.drops = []; this.timers = [];
    this.world.dynWalls = [];
    this.world.setBarriers(true);
    this.firstBlood = false;

    // Le spike est confié à un attaquant au hasard.
    const atk = this.alive(this.attackers);
    const carrier = atk[Math.floor(Math.random() * atk.length)];
    this.spike = { state: 'carried', carrier: carrier ? carrier.id : -1, x: 0, y: 0, z: 0, site: '', progress: 0, half: false, defuser: -1, planter: -1, plantT: 0 };
    if (carrier) carrier.hasSpike = true;

    this.phase = 'buy';
    this.phaseTime = (this.round === 1 || swapped && !this.overtime) ? TIMES.buyFirst : TIMES.buy;
    this.emit({ e: 'phase', ph: 'buy', rd: this.round, sw: swapped });
    for (const pl of this.planners) pl.onBuyPhase();
    for (const p of this.players) if (p.isBot) this.after(0.6 + Math.random() * 3, () => botBuy(this, p));
  }

  _goLive() {
    this.phase = 'live';
    this.phaseTime = TIMES.round;
    this.world.setBarriers(false);
    this.emit({ e: 'phase', ph: 'live', rd: this.round });
    for (const pl of this.planners) pl.onLive();
  }

  endRound(winner, reason) {
    if (this.phase === 'roundEnd' || this.phase === 'matchEnd') return;
    const loser = 1 - winner;
    this.score[winner]++;
    this.history.push({ w: winner, r: reason, atk: this.attackers });
    this.lossStreak[winner] = 0;
    this.lossStreak[loser] = Math.min(this.lossStreak[loser] + 1, 3);
    const income = [0, 0];
    income[winner] = ECONOMY.win;
    income[loser] = ECONOMY.loss[Math.min(this.lossStreak[loser] - 1, ECONOMY.loss.length - 1)];
    this.pendingIncome = income;
    for (const p of this.players) { p._survived = p.alive; p.action = null; p.actionT = 0; }

    const wt = this.format.winTarget;
    const otRounds = this.round - 2 * (wt - 1);
    if (!this.overtime && this.score[winner] >= wt) this.matchOver = true;
    if (this.overtime && (this.score[winner] - this.score[loser] >= 2 || otRounds >= 6)) this.matchOver = true;
    if (this.matchOver) this.winner = winner;

    this.phase = 'roundEnd';
    const halftime = !this.matchOver && !this.overtime && this.round === this.format.half;
    this.phaseTime = this.matchOver ? TIMES.matchEndDelay : halftime ? TIMES.halftime : TIMES.roundEnd;
    this.emit({ e: 'roundEnd', w: winner, r: reason, sc: this.score.slice(), half: halftime, over: this.matchOver });
  }

  // ---------------------------------------------------------------------------
  step(dt) {
    if (this.phase === 'matchEnd' || this.phase === 'pre') return;
    this.time += dt;
    const now = this.time;

    if (this.timers.length) {
      const due = this.timers.filter((t) => t.at <= now);
      if (due.length) {
        this.timers = this.timers.filter((t) => t.at > now);
        for (const t of due) t.fn();
      }
    }

    this.phaseTime -= dt;
    if (this.phase === 'buy') {
      const hum = this.humans().filter((p) => p.connected);
      if (hum.length && hum.every((p) => p.ready) && this.phaseTime > 3) this.phaseTime = 3;
      if (this.phaseTime <= 0) this._goLive();
    } else if (this.phase === 'live' && this.phaseTime <= 0) {
      this.endRound(this.defenders(), 'time');
    } else if (this.phase === 'planted' && this.phaseTime <= 0) {
      this._explode();
    } else if (this.phase === 'roundEnd' && this.phaseTime <= 0) {
      if (this.matchOver) { this.phase = 'matchEnd'; this.emit({ e: 'matchEnd', w: this.winner }); return; }
      this._startRound();
      return;
    }

    for (const pl of this.planners) pl.update(dt);

    for (const p of this.players) {
      if (!p.alive) continue;
      if (p._healUntil > now) p.hp = Math.min(PLAYER.maxHp, p.hp + 20 * dt);
      const w = weaponOf(p);
      if (p.isBot) {
        p.gun.update(dt, now, w);
        p.gun.finishReload(now, w, heldOf(p));
        p.brain.update(dt);
        const frozen = p.action !== null;
        const inp = frozen ? { fwd: 0, side: 0, jump: false, crouch: p._inp.crouch, walk: false, yaw: p.yaw } : p._inp;
        const res = stepBody(p, inp, dt, this.world, { speed: this.speedMult(p), noControl: p._dashUntil > now });
        p.walking = inp.walk;
        if (res.teleported) { p.yaw = res.yaw; this.emit({ e: 'snd', s: 'teleport', x: p.x, y: p.y, z: p.z, id: p.id }); p.brain.onTeleport(); }
      }
      this._footsteps(p, dt);
    }
    this._separateBots();
    this._updateProjectiles(dt);
    this._updateEffects(dt);
    this._updateSpike(dt);
    this._spotT -= dt;
    if (this._spotT <= 0) { this._spotT = 0.1; this._computeVisibility(); }
    this._checkWin();
  }

  speedMult(p) {
    const now = this.time;
    let m = weaponOf(p).moveMult || 1;
    if (p.slowUntil > now || this.inSlow(p)) m *= ABILITY_TYPES.slow.factor;
    if (p.stimUntil > now) m *= 1.1;
    if (p.overdriveUntil > now) m *= 1.15;
    return m;
  }
  inSlow(p) {
    for (const e of this.effects) if (e.type === 'slow' && Math.hypot(p.x - e.x, p.z - e.z) < e.r && Math.abs(p.y - e.y) < 2.5) return true;
    return false;
  }
  rateMult(p) { return (p.stimUntil > this.time ? 1.15 : 1) * (p.overdriveUntil > this.time ? 1.15 : 1); }

  _footsteps(p, dt) {
    const d = Math.hypot(p.x - p._lastX, p.z - p._lastZ);
    p._lastX = p.x; p._lastZ = p.z;
    if (d > 3) return; // téléportation / réapparition
    const sp = d / dt;
    if (p.grounded && !p.crouch && !p.walking && sp > PLAYER.walkSpeed + 0.4) {
      p._stepAcc += d;
      if (p._stepAcc > 2.4) {
        p._stepAcc = 0;
        this.emit({ e: 'snd', s: 'step', x: r2(p.x), y: r2(p.y), z: r2(p.z), id: p.id });
        this._hear(p, p.x, p.y, p.z, 'step');
      }
    }
  }

  _hear(src, x, y, z, kind) {
    for (const b of this.players) {
      if (!b.isBot || !b.alive || b.team === src.team) continue;
      const range = kind === 'shot' ? 55 : this.diff.hearing;
      if (Math.hypot(b.x - x, b.z - z) < range) b.brain.hear(src, x, y, z, kind);
    }
  }

  _separateBots() {
    const ps = this.players;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (!a.alive || !a.isBot) continue;
      for (let j = 0; j < ps.length; j++) {
        const b = ps[j];
        if (i === j || !b.alive) continue;
        const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz);
        if (d < 0.7 && d > 1e-3 && Math.abs(a.y - b.y) < 1.5) {
          const push = (0.7 - d) * 0.5;
          const nx = a.x + dx / d * push, nz = a.z + dz / d * push;
          const c = this.world.cellAt(nx, nz);
          if (c >= 0 && this.world.walk[c] && Math.abs(this.world.hMove[c] - a.y) < 0.3) { a.x = nx; a.z = nz; }
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Visibilité : qui voit qui (sert aux bots, à la minicarte et aux révélations).
  smokes() { return this.effects.filter((e) => e.type === 'smoke' && e.k > 0.15); }

  _computeVisibility() {
    const ps = this.players, n = ps.length, now = this.time;
    const smokes = this.smokes();
    this.vis.fill(0);
    for (let i = 0; i < n; i++) {
      const a = ps[i];
      if (!a.alive) continue;
      const ex = a.x, ey = a.y + eyeHeight(a), ez = a.z;
      const fov = a.isBot ? this.diff.fov / 2 : 1.0;
      const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
      const blind = a.flashUntil > now;
      for (let j = 0; j < n; j++) {
        const b = ps[j];
        if (!b.alive || b.team === a.team) continue;
        const dx = b.x - ex, dz = b.z - ez, d = Math.hypot(dx, dz);
        if (d > 90) continue;
        const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / (d || 1))));
        if (ang > fov && d > 2.5) continue;
        if (blind) continue;
        const head = b.y + (b.crouch ? 1.15 : 1.6), chest = b.y + (b.crouch ? 0.8 : 1.15);
        if (this.world.los(ex, ey, ez, b.x, head, b.z, smokes) || this.world.los(ex, ey, ez, b.x, chest, b.z, smokes)) {
          this.vis[i * n + j] = 1;
          if (a.team === 0) b.spot0 = now; else b.spot1 = now;
          this.planners[a.team].spotted(b, a);
        }
      }
    }
  }
  sees(a, b) {
    const i = this.players.indexOf(a), j = this.players.indexOf(b);
    return i >= 0 && j >= 0 && this.vis[i * this.players.length + j] === 1;
  }

  // ---------------------------------------------------------------------------
  // Tir des bots (les humains envoient leurs impacts via handle()).
  botFire(p) {
    const now = this.time;
    const w = weaponOf(p), held = heldOf(p);
    if (!p.alive || !p.gun.ready(now, w, held)) return false;
    const eyeY = p.y + eyeHeight(p);
    if (w.melee) {
      p.gun.shoot(now, w);
      this._melee(p, p.x, eyeY, p.z, dirFromAngles(p.yaw, p.pitch));
      return true;
    }
    held.mag--;
    const bloom = p.gun.shoot(now, w, this.rateMult(p));
    const spread = spreadFor(w, { speed: speedFrac(p), grounded: p.grounded, crouch: p.crouch, zoomed: w.zoom > 1.6, bloom });
    const yaw = p.yaw + p.gun.recoilY * (1 - p.brain.sprayControl), pitch = p.pitch + p.gun.recoilP * (1 - p.brain.sprayControl);
    const dir = dirFromAngles(yaw, pitch);
    const shots = [];
    const pellets = w.pellets || 1;
    for (let k = 0; k < pellets; k++) {
      const d = coneDir(dir.x, dir.y, dir.z, spread);
      const tr = traceShot(this.world, this.players, p, p.x, eyeY, p.z, d.x, d.y, d.z);
      const t = tr.hit ? tr.hit.t : tr.tMap;
      shots.push({ ex: p.x + d.x * t, ey: eyeY + d.y * t, ez: p.z + d.z * t, hit: !!tr.hit });
      if (tr.hit) this.applyDamage(p, tr.hit.player, damageFor(w, tr.hit.zone, tr.hit.t), w.id, tr.hit.zone);
      else if (tr.mapHit && tr.mapHit.wall) this._damageWall(tr.mapHit.wall, damageFor(w, 'body', t));
    }
    p.lastShotT = now;
    if (held.mag <= 0) p.gun.startReload(now, w, held);
    this.emit({ e: 'shot', id: p.id, w: w.id, ox: r2(p.x), oy: r2(eyeY), oz: r2(p.z), pts: shots.map((q) => [r2(q.ex), r2(q.ey), r2(q.ez), q.hit ? 1 : 0]) });
    this._hear(p, p.x, eyeY, p.z, 'shot');
    return true;
  }

  _melee(p, ox, oy, oz, d) {
    const tr = traceShot(this.world, this.players, p, ox, oy, oz, d.x, d.y, d.z, WEAPONS.knife.range);
    if (tr.hit) {
      const v = tr.hit.player;
      const back = Math.cos(v.yaw - p.yaw) > 0.5;
      this.applyDamage(p, v, back ? WEAPONS.knife.dmgBack : WEAPONS.knife.dmgFront, 'knife', 'body');
    }
    this.emit({ e: 'snd', s: 'knife', x: r2(ox), y: r2(oy), z: r2(oz), id: p.id });
  }

  _damageWall(wall, amount) {
    wall.hp -= amount;
    if (wall.hp <= 0) wall.until = 0;
  }

  applyDamage(att, vic, amount, weaponId, zone) {
    if (!vic.alive || amount <= 0) return;
    if (att && att.team === vic.team && att !== vic) return;
    const before = vic.hp + vic.armor;
    let d = amount;
    const toArmor = Math.min(vic.armor, d);
    vic.armor -= toArmor; d -= toArmor;
    vic.hp -= d;
    const dealt = Math.min(before, amount);
    if (att && att !== vic) {
      att.dmg += dealt; att.score += dealt;
      // Seules les balles comptent pour la précision (pas le feu, le couteau ou le spike).
      if (WEAPONS[weaponId] && !WEAPONS[weaponId].melee) { att.hits++; if (zone === 'head') att.hs++; }
      const log = vic._dmgLog.get(att.id) || { amount: 0, t: 0 };
      log.amount += dealt; log.t = this.time; vic._dmgLog.set(att.id, log);
    }
    this.emit({ e: 'hurt', v: vic.id, a: att ? att.id : -1, n: Math.round(dealt), z: zone, w: weaponId, ax: att ? r2(att.x) : 0, az: att ? r2(att.z) : 0 });
    if (vic.isBot && att && att !== vic) vic.brain.onHurt(att);
    if (vic.hp <= 0.5) this._kill(att, vic, weaponId, zone === 'head');
    if (vic.action) { vic.action = null; vic.actionT = 0; }
  }

  _kill(att, vic, weaponId, headshot) {
    vic.alive = false; vic.hp = 0; vic.d++; vic.action = null;
    vic.ult = Math.min(vic.ult + 1, this.ultMax(vic));
    let fb = false;
    if (att && att !== vic && att.team !== vic.team) {
      att.k++; att.credits = Math.min(ECONOMY.max, att.credits + ECONOMY.kill);
      att.ult = Math.min(att.ult + 1, this.ultMax(att));
      att.score += 150;
      if (!this.firstBlood) { this.firstBlood = true; att.fb++; fb = true; }
      if (att.overdriveUntil > this.time) { att.hp = PLAYER.maxHp; }
    }
    for (const [id, log] of vic._dmgLog) {
      if (att && id === att.id) continue;
      if (this.time - log.t < 10 && log.amount >= 25) { const a = this.byId.get(id); if (a && a.team !== vic.team) a.a++; }
    }
    // Lâche son arme principale (ou secondaire) et le spike.
    const drop = vic.primary || (vic.secondary && vic.secondary.id !== 'dard' ? vic.secondary : null);
    if (drop) this._spawnDrop(drop, vic.x, vic.y, vic.z);
    if (vic.primary === drop) vic.primary = null; else if (vic.secondary === drop) vic.secondary = null;
    if (vic.hasSpike) this._dropSpike(vic);
    this.emit({ e: 'kill', k: att ? att.id : -1, v: vic.id, w: weaponId, hs: headshot ? 1 : 0, fb: fb ? 1 : 0 });
    for (const pl of this.planners) pl.onKill(att, vic);
  }

  ultMax(p) { return AGENTS[p.agent].abilities.X.ult; }

  _spawnDrop(weapon, x, y, z) {
    this.drops.push({ id: this.uid++, w: { ...weapon }, x: r2(x), y: r2(y), z: r2(z) });
    if (this.drops.length > 24) this.drops.shift();
  }

  _dropSpike(p) {
    p.hasSpike = false;
    this.spike.state = 'dropped'; this.spike.carrier = -1;
    this.spike.x = p.x; this.spike.y = p.y; this.spike.z = p.z;
    this.emit({ e: 'snd', s: 'spikeDrop', x: r2(p.x), y: r2(p.y), z: r2(p.z) });
  }

  // ---------------------------------------------------------------------------
  // Spike : ramassage, pose, désamorçage, explosion.
  _updateSpike(dt) {
    const sp = this.spike;
    if (sp.state === 'dropped' && this.phase === 'live') {
      for (const p of this.alive(this.attackers)) {
        if (Math.hypot(p.x - sp.x, p.z - sp.z) < 1.3 && Math.abs(p.y - sp.y) < 1.6) {
          p.hasSpike = true; sp.state = 'carried'; sp.carrier = p.id;
          this.emit({ e: 'snd', s: 'pickup', x: r2(p.x), y: r2(p.y), z: r2(p.z), id: p.id });
          break;
        }
      }
    }
    if (sp.state === 'carried') {
      const c = this.byId.get(sp.carrier);
      if (c) { sp.x = c.x; sp.y = c.y; sp.z = c.z; }
    }
    let defuser = null;
    for (const p of this.players) {
      if (!p.action) continue;
      if (p.action === 'plant') {
        const ok = p.alive && p.hasSpike && this.phase === 'live' && p.grounded && this.world.siteAt(p.x, p.z);
        if (!ok) { p.action = null; p.actionT = 0; continue; }
        p.actionT += dt;
        if (p.actionT >= TIMES.plant) this._plant(p);
      } else if (p.action === 'defuse') {
        const ok = p.alive && this.phase === 'planted' && p.team !== this.attackers && Math.hypot(p.x - sp.x, p.z - sp.z) < 1.9 && Math.abs(p.y - sp.y) < 1.5;
        if (!ok || (defuser && defuser !== p)) { p.action = null; p.actionT = 0; continue; }
        defuser = p;
      }
    }
    if (this.phase === 'planted') {
      if (defuser) {
        if (sp.defuser !== defuser.id) {
          sp.defuser = defuser.id;
          this.emit({ e: 'snd', s: 'defuseStart', x: r2(sp.x), y: r2(sp.y), z: r2(sp.z) });
        }
        sp.progress += dt;
        defuser.actionT = sp.progress;
        if (sp.progress >= TIMES.halfDefuse && !sp.half) { sp.half = true; this.emit({ e: 'snd', s: 'halfDefuse', x: r2(sp.x), y: r2(sp.y), z: r2(sp.z) }); }
        if (sp.progress >= TIMES.defuse) this._defused(defuser);
      } else if (sp.defuser !== -1) {
        sp.defuser = -1;
        sp.progress = sp.half ? TIMES.halfDefuse : 0;
      }
    }
  }

  _plant(p) {
    const sp = this.spike;
    p.action = null; p.actionT = 0; p.hasSpike = false; p.plants++; p.score += 50;
    p.ult = Math.min(p.ult + 1, this.ultMax(p));
    sp.state = 'planted'; sp.carrier = -1; sp.planter = p.id;
    sp.x = p.x; sp.y = p.y; sp.z = p.z; sp.site = this.world.siteAt(p.x, p.z); sp.plantT = this.time;
    sp.progress = 0; sp.half = false; sp.defuser = -1;
    for (const q of this.players) if (q.team === this.attackers) q.credits = Math.min(ECONOMY.max, q.credits + ECONOMY.plant);
    this.phase = 'planted';
    this.phaseTime = TIMES.spike;
    this.emit({ e: 'planted', id: p.id, site: sp.site, x: r2(sp.x), y: r2(sp.y), z: r2(sp.z) });
    for (const pl of this.planners) pl.onPlant();
  }

  _defused(p) {
    const sp = this.spike;
    sp.state = 'defused'; p.defuses++; p.score += 50; p.action = null;
    p.ult = Math.min(p.ult + 1, this.ultMax(p));
    this.emit({ e: 'defused', id: p.id, x: r2(sp.x), y: r2(sp.y), z: r2(sp.z) });
    this.endRound(this.defenders(), 'defuse');
  }

  _explode() {
    const sp = this.spike;
    sp.state = 'exploded';
    this.emit({ e: 'explode', x: r2(sp.x), y: r2(sp.y), z: r2(sp.z) });
    for (const p of this.players) {
      if (!p.alive) continue;
      const d = Math.hypot(p.x - sp.x, p.y - sp.y, p.z - sp.z);
      if (d < 14) this.applyDamage(null, p, d < 9 ? 999 : (14 - d) * 40, 'spike', 'body');
    }
    this.endRound(this.attackers, 'explode');
  }

  _checkWin() {
    if (this.phase !== 'live' && this.phase !== 'planted') return;
    const atk = this.alive(this.attackers).length, def = this.alive(this.defenders()).length;
    if (def === 0) this.endRound(this.attackers, 'elim');
    else if (atk === 0 && this.phase === 'live') this.endRound(this.defenders(), 'elim');
  }

  // ---------------------------------------------------------------------------
  // Achats
  buy(p, item) {
    if (this.phase !== 'buy' || !p.alive) return false;
    if (WEAPONS[item]) {
      const w = WEAPONS[item];
      const slot = w.slot;
      const cur = p[slot];
      if (cur && cur.id === item) return false;
      const refund = p.bought.find((b) => b.kind === 'w' && b.slot === slot);
      const credit = p.credits + (refund ? refund.cost : 0);
      if (credit < w.cost) return false;
      if (refund) { p.credits += refund.cost; p.bought = p.bought.filter((b) => b !== refund); }
      else if (cur && !(slot === 'secondary' && cur.id === 'dard')) this._spawnDrop(cur, p.x - Math.sin(p.yaw) * 0.8, p.y, p.z - Math.cos(p.yaw) * 0.8);
      p.credits -= w.cost;
      p[slot] = this._newWeapon(item);
      p.bought.push({ kind: 'w', slot, id: item, cost: w.cost, prev: refund ? refund.prev : cur });
      p.slot = slot;
      p.gun.equip(this.time, w);
      this.emit({ e: 'snd', s: 'buy', id: p.id, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
      return true;
    }
    if (ARMOR[item]) {
      const a = ARMOR[item];
      const refund = p.bought.find((b) => b.kind === 'a');
      const credit = p.credits + (refund ? refund.cost : 0);
      if (p.armorType === item && p.armor >= a.value) return false;
      if (credit < a.cost) return false;
      if (refund) { p.credits += refund.cost; p.bought = p.bought.filter((b) => b !== refund); }
      const prev = refund ? refund.prev : { type: p.armorType, value: p.armor };
      p.credits -= a.cost; p.armor = a.value; p.armorType = item;
      p.bought.push({ kind: 'a', id: item, cost: a.cost, prev });
      this.emit({ e: 'snd', s: 'buy', id: p.id, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
      return true;
    }
    if (item === 'C' || item === 'Q' || item === 'E') {
      const ab = AGENTS[p.agent].abilities[item];
      if (p.abil[item] >= ab.max || p.credits < ab.cost || !ab.cost) return false;
      p.credits -= ab.cost; p.abil[item]++;
      p.bought.push({ kind: 'ab', id: item, cost: ab.cost });
      this.emit({ e: 'snd', s: 'buy', id: p.id, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
      return true;
    }
    return false;
  }

  sell(p, item) {
    if (this.phase !== 'buy') return false;
    const idx = p.bought.map((b) => b.id).lastIndexOf(item);
    if (idx < 0) return false;
    const b = p.bought[idx];
    p.bought.splice(idx, 1);
    p.credits += b.cost;
    if (b.kind === 'w') { p[b.slot] = b.prev || (b.slot === 'secondary' ? this._newWeapon('dard') : null); p.slot = bestSlot(p); }
    else if (b.kind === 'a') { p.armorType = b.prev.type; p.armor = b.prev.value; }
    else if (b.kind === 'ab') p.abil[b.id] = Math.max(0, p.abil[b.id] - 1);
    this.emit({ e: 'snd', s: 'sell', id: p.id, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
    return true;
  }

  dropHeld(p) {
    if (!p.alive) return;
    if (p.hasSpike && p.slot === 'spike') { this._dropSpike(p); p.slot = bestSlot(p); return; }
    const held = heldOf(p);
    if (!held) return;
    this._spawnDrop(held, p.x - Math.sin(p.yaw) * 1.2, p.y, p.z - Math.cos(p.yaw) * 1.2);
    p[p.slot] = null;
    p.slot = bestSlot(p);
  }

  pickup(p, dropId) {
    const d = this.drops.find((q) => q.id === dropId);
    if (!d || !p.alive || Math.hypot(p.x - d.x, p.z - d.z) > 2.5) return false;
    const slot = WEAPONS[d.w.id].slot;
    const cur = p[slot];
    this.drops = this.drops.filter((q) => q !== d);
    if (cur) this._spawnDrop(cur, p.x, p.y, p.z);
    p[slot] = d.w;
    p.slot = slot;
    p.gun.equip(this.time, WEAPONS[d.w.id]);
    this.emit({ e: 'snd', s: 'pickup', x: r2(p.x), y: r2(p.y), z: r2(p.z), id: p.id });
    return true;
  }

  // ---------------------------------------------------------------------------
  // Compétences. aim = { x, y, z (œil), dx, dy, dz }.
  useAbility(p, key, aim) {
    if (!p.alive || (this.phase !== 'live' && this.phase !== 'planted')) return false;
    const ab = AGENTS[p.agent].abilities[key];
    if (!ab) return false;
    if (key === 'X') { if (p.ult < ab.ult) return false; }
    else if (p.abil[key] <= 0) return false;
    const T = ABILITY_TYPES[ab.type];
    const ok = this._cast(p, ab.type, T, aim, key);
    if (!ok) return false;
    if (key === 'X') p.ult = 0; else p.abil[key]--;
    this.emit({ e: 'abil', id: p.id, k: key, ty: ab.type, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
    return true;
  }

  _cast(p, type, T, aim, key) {
    const now = this.time, w = this.world;
    switch (type) {
      case 'smoke': case 'ult_veil': {
        const tgt = aim.point || w.aimPoint(aim.x, aim.y, aim.z, aim.dx, aim.dy, aim.dz, 48);
        this.projectiles.push({ id: this.uid++, kind: 'orb', x: aim.x, y: aim.y - 0.2, z: aim.z, tx: tgt.x, ty: tgt.y, tz: tgt.z, owner: p.id, team: p.team, ab: type, speed: 26 });
        return true;
      }
      case 'flash': case 'molly': case 'slow': case 'reveal': case 'stim': case 'ult_storm': {
        const sp = T.speed;
        this.projectiles.push({
          id: this.uid++, kind: type, x: aim.x + aim.dx * 0.5, y: aim.y + aim.dy * 0.5 - 0.15, z: aim.z + aim.dz * 0.5,
          vx: aim.dx * sp + p.vx * 0.5, vy: aim.dy * sp + 2.5, vz: aim.dz * sp + p.vz * 0.5,
          fuse: now + T.fuse + (type === 'flash' || type === 'reveal' ? 0 : 1.8), owner: p.id, team: p.team, born: now, agent: p.agent, key,
        });
        return true;
      }
      case 'dash': {
        if (p.isBot) {
          const yaw = p._dashYaw ?? p.yaw;
          p.vx = -Math.sin(yaw) * T.power; p.vz = -Math.cos(yaw) * T.power;
          p._dashUntil = now + 0.2;
        }
        return true;
      }
      case 'blink': {
        if (p.isBot) { const d = blinkTarget(w, p, p.yaw, T.range); p.x = d.x; p.y = d.y; p.z = d.z; }
        return true;
      }
      case 'heal': p._healUntil = now + T.duration; return true;
      case 'wall': {
        const pt = aim.point || w.aimPoint(aim.x, aim.y, aim.z, aim.dx, aim.dy, aim.dz, 22);
        const alongX = Math.abs(aim.dz) >= Math.abs(aim.dx);
        const half = T.length / 2, th = 0.35;
        const wall = {
          id: this.uid++, type: 'wall', team: p.team, until: now + T.duration, hp: T.hp, t0: now,
          x0: alongX ? pt.x - half : pt.x - th, x1: alongX ? pt.x + half : pt.x + th,
          z0: alongX ? pt.z - th : pt.z - half, z1: alongX ? pt.z + th : pt.z + half,
          y0: pt.y - 0.2, y1: pt.y + T.height, color: AGENTS[p.agent].color,
        };
        this.effects.push(wall);
        w.dynWalls.push(wall);
        this.emit({ e: 'snd', s: 'wall', x: r2(pt.x), y: r2(pt.y), z: r2(pt.z) });
        return true;
      }
      case 'trap': {
        const span = this.trapSpan(p, aim);
        if (!span) return false;
        this.effects.push({ id: this.uid++, type: 'trap', team: p.team, owner: p.id, until: now + T.duration, ...span, color: AGENTS[p.agent].color });
        this.emit({ e: 'snd', s: 'trapSet', x: r2(span.ax), y: r2(span.y), z: r2(span.az) });
        return true;
      }
      case 'ult_reveal': {
        for (let i = 0; i < T.pulses; i++) {
          this.after(i * T.interval, () => {
            for (const e of this.players) if (e.alive && e.team !== p.team) { e.revealUntil = this.time + T.duration; e.revealTeam = p.team; }
            this.emit({ e: 'pulse', x: r2(p.x), y: r2(p.y), z: r2(p.z), r: 200, team: p.team, global: 1 });
          });
        }
        return true;
      }
      case 'ult_overdrive': p.overdriveUntil = now + T.duration; p.hp = PLAYER.maxHp; return true;
      case 'ult_renewal': {
        for (const q of this.players) if (q.alive && q.team === p.team) { q.hp = PLAYER.maxHp; q.armor = Math.max(q.armor, 25); if (!q.armorType) q.armorType = 'light'; }
        this.emit({ e: 'pulse', x: r2(p.x), y: r2(p.y), z: r2(p.z), r: 30, team: p.team, heal: 1 });
        return true;
      }
    }
    return false;
  }

  // Tend un fil d'un mur à l'autre, à hauteur de cheville. Pour un humain, il part
  // du mur visé ; pour un bot, il ferme le passage le plus étroit autour du point visé.
  trapSpan(p, aim) {
    const w = this.world;
    let px, pz, axis;
    if (aim.point) {
      px = aim.point.x; pz = aim.point.z;
      const sx = this._span(px, pz, 0), sz = this._span(px, pz, 1);
      axis = (sx && (!sz || sx.len < sz.len)) ? 0 : 1;
    } else {
      const hl = Math.hypot(aim.dx, aim.dz) || 1;
      const dx = aim.dx / hl, dz = aim.dz / hl;
      const hit = w.raycast(p.x, p.y + 0.5, p.z, dx, 0, dz, 14, false);
      if (!hit) return null;
      px = p.x + dx * (hit.t - 0.2); pz = p.z + dz * (hit.t - 0.2);
      axis = Math.abs(hit.nx) > Math.abs(hit.nz) ? 0 : 1;
    }
    const s = this._span(px, pz, axis);
    if (!s || s.len > 12) return null;
    return s;
  }
  _span(px, pz, axis) {
    const w = this.world, y = w.groundAt(px, pz) + 0.35;
    const dx = axis === 0 ? 1 : 0, dz = axis === 1 ? 1 : 0;
    const a = w.raycast(px, y, pz, -dx, 0, -dz, 12, false), b = w.raycast(px, y, pz, dx, 0, dz, 12, false);
    if (!a || !b) return null;
    const ax = px - dx * a.t, az = pz - dz * a.t, bx = px + dx * b.t, bz = pz + dz * b.t;
    return { ax: r2(ax), az: r2(az), bx: r2(bx), bz: r2(bz), y: r2(y), len: a.t + b.t };
  }

  // ---------------------------------------------------------------------------
  _updateProjectiles(dt) {
    const now = this.time, w = this.world;
    const keep = [];
    for (const pr of this.projectiles) {
      if (pr.kind === 'orb') {
        const dx = pr.tx - pr.x, dy = pr.ty + 0.2 - pr.y, dz = pr.tz - pr.z, d = Math.hypot(dx, dy, dz);
        const s = pr.speed * dt;
        if (d <= s) { this._spawnSmoke(pr); continue; }
        pr.x += dx / d * s; pr.y += dy / d * s; pr.z += dz / d * s;
        keep.push(pr); continue;
      }
      pr.vy -= 18 * dt;
      const sx = pr.vx * dt, sy = pr.vy * dt, sz = pr.vz * dt, sl = Math.hypot(sx, sy, sz);
      if (sl > 1e-6) {
        const hit = w.raycast(pr.x, pr.y, pr.z, sx / sl, sy / sl, sz / sl, sl + 0.05, true);
        if (hit) {
          pr.x += sx / sl * Math.max(0, hit.t - 0.06); pr.y += sy / sl * Math.max(0, hit.t - 0.06); pr.z += sz / sl * Math.max(0, hit.t - 0.06);
          const vn = pr.vx * hit.nx + pr.vy * hit.ny + pr.vz * hit.nz;
          pr.vx -= 1.55 * vn * hit.nx; pr.vy -= 1.55 * vn * hit.ny; pr.vz -= 1.55 * vn * hit.nz;
          pr.vx *= 0.7; pr.vz *= 0.7; pr.vy *= 0.7;
          if (hit.ny > 0.7) {
            pr.ground = true;
            if (Math.abs(pr.vy) < 1.5) { pr.vy = 0; pr.vx *= 0.6; pr.vz *= 0.6; }
          }
          if (Math.abs(vn) > 2) this.emit({ e: 'snd', s: 'bounce', x: r2(pr.x), y: r2(pr.y), z: r2(pr.z) });
        } else { pr.x += sx; pr.y += sy; pr.z += sz; }
      }
      if (pr.y < -2) continue;
      const landedKinds = pr.kind === 'molly' || pr.kind === 'slow' || pr.kind === 'stim' || pr.kind === 'ult_storm';
      if ((landedKinds && pr.ground) || now >= pr.fuse) { this._detonate(pr); continue; }
      keep.push(pr);
    }
    this.projectiles = keep;
  }

  _spawnSmoke(pr) {
    const T = ABILITY_TYPES[pr.ab];
    this.effects.push({ id: this.uid++, type: 'smoke', x: r2(pr.tx), y: r2(pr.ty), z: r2(pr.tz), r: T.radius, t0: this.time, until: this.time + T.duration, k: 0, team: pr.team, big: pr.ab === 'ult_veil' ? 1 : 0 });
    this.emit({ e: 'snd', s: 'smoke', x: r2(pr.tx), y: r2(pr.ty), z: r2(pr.tz) });
  }

  _detonate(pr) {
    const now = this.time, T = ABILITY_TYPES[pr.kind], w = this.world;
    let gy = pr.y;
    if (pr.kind !== 'flash' && pr.kind !== 'reveal') {
      const down = w.raycast(pr.x, pr.y + 0.2, pr.z, 0, -1, 0, 30, true);
      gy = down ? pr.y + 0.2 - down.t : w.groundAt(pr.x, pr.z);
    }
    const base = { id: this.uid++, x: r2(pr.x), y: r2(gy), z: r2(pr.z), team: pr.team, owner: pr.owner, t0: now, agent: pr.agent };
    switch (pr.kind) {
      case 'flash': {
        this.emit({ e: 'flash', x: r2(pr.x), y: r2(pr.y), z: r2(pr.z), team: pr.team, owner: pr.owner });
        for (const b of this.players) {
          if (!b.alive || !b.isBot) continue;
          const f = flashStrength(this.world, b, pr.x, pr.y, pr.z, this.smokes());
          if (f > 0) b.flashUntil = Math.max(b.flashUntil, now + T.duration * f * (b.team === pr.team ? 0.35 : 1));
        }
        break;
      }
      case 'reveal': {
        this.emit({ e: 'pulse', x: r2(pr.x), y: r2(pr.y), z: r2(pr.z), r: T.radius, team: pr.team });
        const smokes = this.smokes();
        for (const b of this.players) {
          if (!b.alive || b.team === pr.team) continue;
          if (Math.hypot(b.x - pr.x, b.y - pr.y, b.z - pr.z) > T.radius) continue;
          if (!this.world.los(pr.x, pr.y + 0.3, pr.z, b.x, b.y + 1.2, b.z, smokes)) continue;
          b.revealUntil = now + T.duration; b.revealTeam = pr.team;
          this.planners[pr.team].spotted(b, null);
        }
        break;
      }
      case 'molly': case 'ult_storm':
        this.effects.push({ ...base, type: 'fire', r: T.radius, dps: T.dps, until: now + T.duration, big: pr.kind === 'ult_storm' ? 1 : 0 });
        this.emit({ e: 'snd', s: 'molly', x: base.x, y: base.y, z: base.z });
        break;
      case 'slow':
        this.effects.push({ ...base, type: 'slow', r: T.radius, until: now + T.duration });
        this.emit({ e: 'snd', s: 'slow', x: base.x, y: base.y, z: base.z });
        break;
      case 'stim':
        this.effects.push({ ...base, type: 'stim', r: T.radius, until: now + T.duration });
        this.emit({ e: 'snd', s: 'stim', x: base.x, y: base.y, z: base.z });
        break;
    }
  }

  _updateEffects(dt) {
    const now = this.time;
    const keep = [];
    for (const e of this.effects) {
      if (now >= e.until) {
        if (e.type === 'wall') this.world.dynWalls = this.world.dynWalls.filter((q) => q !== e);
        continue;
      }
      if (e.type === 'smoke') {
        const grow = Math.min(1, (now - e.t0) / 0.7), fade = Math.min(1, (e.until - now) / 1.2);
        e.k = r2(Math.max(0, Math.min(grow, fade)));
      } else if (e.type === 'fire') {
        const owner = this.byId.get(e.owner);
        for (const p of this.players) {
          if (!p.alive || (owner && p.team === owner.team && p !== owner)) continue;
          if (Math.hypot(p.x - e.x, p.z - e.z) < e.r && Math.abs(p.y - e.y) < 2) this.applyDamage(owner, p, e.dps * dt, e.big ? 'ult_storm' : 'molly', 'body');
        }
      } else if (e.type === 'stim') {
        for (const p of this.players) if (p.alive && p.team === e.team && Math.hypot(p.x - e.x, p.z - e.z) < e.r) p.stimUntil = now + 4;
      } else if (e.type === 'trap') {
        let fired = false;
        for (const p of this.players) {
          if (!p.alive || p.team === e.team) continue;
          if (p.y > e.y + 0.6 || p.y + 1.0 < e.y) continue;
          if (distToSeg(p.x, p.z, e.ax, e.az, e.bx, e.bz) < 0.45) {
            p.revealUntil = now + ABILITY_TYPES.trap.revealTime; p.revealTeam = e.team;
            p.slowUntil = now + ABILITY_TYPES.trap.slowTime;
            this.planners[e.team].spotted(p, null);
            this.emit({ e: 'snd', s: 'trapHit', x: r2(p.x), y: r2(p.y), z: r2(p.z), id: p.id });
            fired = true; break;
          }
        }
        if (fired) continue;
      }
      keep.push(e);
    }
    this.effects = keep;
  }

  // ---------------------------------------------------------------------------
  // Messages des joueurs humains (locaux ou distants).
  handle(pid, m) {
    const p = this.byId.get(pid);
    if (!p || p.isBot) return;
    switch (m.t) {
      case 'st': this._applyHumanState(p, m); break;
      case 'fire': this._humanFire(p, m); break;
      case 'buy': this.buy(p, m.item); break;
      case 'sell': this.sell(p, m.item); break;
      case 'ab': {
        // Un humain vise toujours depuis son œil : un point de pose fourni est ignoré.
        const a = m.aim || {};
        this.useAbility(p, m.k, { x: +a.x || p.x, y: +a.y || p.y + eyeHeight(p), z: +a.z || p.z, dx: +a.dx || 0, dy: +a.dy || 0, dz: +a.dz || 0 });
        break;
      }
      case 'act':
        if (m.on) { if (p.action !== m.kind) { p.action = m.kind; p.actionT = 0; } }
        else if (p.action === m.kind) { p.action = null; p.actionT = 0; }
        break;
      case 'drop': this.dropHeld(p); break;
      case 'pick': this.pickup(p, m.drop); break;
      case 'ready': p.ready = !!m.on; break;
    }
  }

  _applyHumanState(p, m) {
    if (!p.alive || m.sq !== p.spawnSeq) return;
    if (p.action && Math.hypot(m.x - p.x, m.z - p.z) > 0.5) { p.action = null; p.actionT = 0; }
    p.x = m.x; p.y = m.y; p.z = m.z; p.vx = m.vx; p.vz = m.vz; p.vy = m.vy || 0;
    p.yaw = m.yaw; p.pitch = m.pitch; p.crouch = !!m.cr; p.walking = !!m.wk; p.grounded = !!m.gr;
    if (m.sl === 'spike' && !p.hasSpike) p.slot = bestSlot(p);
    else if (m.sl === 'melee' || m.sl === 'spike' || (m.sl === 'primary' && p.primary) || (m.sl === 'secondary' && p.secondary)) p.slot = m.sl;
    if (m.am) {
      for (const k of ['primary', 'secondary']) {
        const h = p[k], a = m.am[k];
        if (h && a && a[0] === h.uid) { h.mag = a[1]; h.reserve = a[2]; }
      }
    }
  }

  _humanFire(p, m) {
    if (!p.alive || this.phase === 'roundEnd') return;
    const w = WEAPONS[m.w];
    if (!w) return;
    if (!w.melee) {
      const held = p.primary && p.primary.id === m.w ? p.primary : p.secondary && p.secondary.id === m.w ? p.secondary : null;
      if (!held) return;
    }
    p.lastShotT = this.time;
    const pts = [];
    for (const s of m.shots || []) {
      pts.push([r2(s.e[0]), r2(s.e[1]), r2(s.e[2]), s.h && s.h.length ? 1 : 0]);
      for (const h of s.h || []) {
        const v = this.byId.get(h.id);
        if (!v || !v.alive || v.team === p.team) continue;
        if (Math.hypot(v.x - p.x, v.z - p.z) > (w.melee ? 4 : 260)) continue;
        if (w.melee) {
          const back = Math.cos(v.yaw - p.yaw) > 0.5;
          this.applyDamage(p, v, back ? w.dmgBack : w.dmgFront, 'knife', 'body');
        } else {
          this.applyDamage(p, v, damageFor(w, h.z, h.d), w.id, h.z);
        }
      }
      if (s.wall) {
        const wall = this.effects.find((e) => e.id === s.wall);
        if (wall) this._damageWall(wall, damageFor(w, 'body', 10) || 50);
      }
    }
    if (w.melee) this.emit({ e: 'snd', s: 'knife', x: r2(p.x), y: r2(p.y + 1.5), z: r2(p.z), id: p.id });
    else this.emit({ e: 'shot', id: p.id, w: w.id, ox: r2(p.x), oy: r2(p.y + eyeHeight(p)), oz: r2(p.z), pts });
    this._hear(p, p.x, p.y, p.z, 'shot');
  }

  // Un joueur humain déconnecté est remplacé par un bot.
  convertToBot(pid) {
    const p = this.byId.get(pid);
    if (!p || p.isBot) return;
    p.isBot = true; p.connected = false; p.name = p.name + ' (bot)';
    p.brain = new BotBrain(this, p);
  }

  // ---------------------------------------------------------------------------
  // Instantanés réseau
  snapshot(full) {
    const s = {
      t: r3(this.time), ph: this.phase, pt: r2(this.phaseTime), rd: this.round, sc: this.score, at: this.attackers, ot: this.overtime ? 1 : 0,
      pl: this.players.map((p) => packPlayer(p, full)),
      sp: { ...this.spike, x: r2(this.spike.x), y: r2(this.spike.y), z: r2(this.spike.z), progress: r2(this.spike.progress) },
      fx: this.effects,
      pj: this.projectiles.map((q) => ({ id: q.id, kind: q.kind, x: r2(q.x), y: r2(q.y), z: r2(q.z), team: q.team, agent: q.agent })),
      dr: this.drops,
    };
    if (full) { s.hist = this.history; s.win = this.winner; s.over = this.matchOver ? 1 : 0; }
    return s;
  }
}

const DYN = ['yaw', 'pitch', 'crouch', 'walking', 'grounded', 'alive', 'slot', 'hasSpike', 'action', 'spawnSeq', 'revealTeam', 'connected'];
const DYN_NUM = ['x', 'y', 'z', 'vx', 'vz', 'hp', 'armor', 'actionT', 'revealUntil', 'spot0', 'spot1', 'slowUntil', 'stimUntil', 'overdriveUntil', 'lastShotT', 'flashUntil'];
const FULL = ['name', 'team', 'agent', 'isBot', 'credits', 'primary', 'secondary', 'abil', 'ult', 'k', 'd', 'a', 'score', 'dmg', 'fb', 'plants', 'defuses', 'armorType', 'ready', 'bought', 'hs', 'hits'];

export function packPlayer(p, full) {
  const o = { id: p.id };
  for (const k of DYN) o[k] = p[k];
  for (const k of DYN_NUM) o[k] = r2(p[k]);
  o.wid = weaponOf(p).id;
  if (full) for (const k of FULL) o[k] = p[k];
  return o;
}

export function flashStrength(world, b, x, y, z, smokes) {
  const ex = b.x, ey = b.y + eyeHeight(b), ez = b.z;
  const dx = x - ex, dy = y - ey, dz = z - ez, d = Math.hypot(dx, dy, dz);
  if (d > 45) return 0;
  if (!world.los(ex, ey, ez, x, y, z, smokes)) return 0;
  const f = dirFromAngles(b.yaw, b.pitch);
  const dot = (dx * f.x + dy * f.y + dz * f.z) / (d || 1);
  const ang = Math.acos(Math.max(-1, Math.min(1, dot)));
  const facing = ang < 0.75 ? 1 : ang < 1.4 ? 0.55 : ang < 2.0 ? 0.2 : 0;
  return facing * (d < 25 ? 1 : 1 - (d - 25) / 20);
}

export function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  let t = L > 0 ? ((px - ax) * dx + (pz - az) * dz) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

