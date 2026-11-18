// IA des bots.
//  - TeamPlanner : stratégie d'équipe (site visé, routes, positions de défense, rotations, retake).
//  - BotBrain    : un bot — perception, visée « humaine », déplacements, tir, compétences, spike.
//  - botBuy      : achats selon l'économie de l'équipe.
// Les bots n'ont aucune information gratuite : ils ne connaissent que ce que leur équipe a vu ou entendu.
import { WEAPONS, AGENTS, ABILITY_TYPES, TIMES } from './config.js';
import { anglesTo, eyeHeight, dirFromAngles } from './physics.js';
import { weaponOf, heldOf, bestSlot } from './combat.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// ---------------------------------------------------------------------------
export class TeamPlanner {
  constructor(sim, team) {
    this.sim = sim;
    this.team = team;
    this.tasks = new Map();
    this.enemies = new Map();
    this.heat = {};
    this.plan = null;
    const w = sim.world;
    this.siteCenter = {};
    for (const s of w.siteNames) {
      let x = 0, z = 0, n = 0;
      w.siteOf.forEach((v, i) => { if (v === s) { const c = w.cellCenter(i); x += c.x; z += c.z; n++; } });
      this.siteCenter[s] = { x: x / n, z: z / n, y: 0 };
    }
  }

  get atk() { return this.sim.attackers === this.team; }
  bots() { return this.sim.players.filter((p) => p.team === this.team && p.isBot && p.alive); }
  members() { return this.sim.players.filter((p) => p.team === this.team && p.alive); }
  cell(c) { return this.sim.world.fromCell(c[0], c[1]); }

  siteNear(x, z, maxD = 24) {
    let best = '', bd = maxD;
    for (const [s, c] of Object.entries(this.siteCenter)) { const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = s; } }
    return best;
  }

  onBuyPhase() {
    this.tasks.clear();
    this.enemies.clear();
    this.heat = {};
    this.plan = null;
  }

  onLive() {
    const sim = this.sim;
    const sites = Object.keys(sim.map.sites);
    const members = shuffle(this.members());
    if (this.atk) {
      const site = pick(sites);
      const sdef = sim.map.sites[site];
      const r = Math.random();
      const strat = r < 0.4 ? 'execute' : r < 0.75 ? 'split' : 'lurk';
      const main = Math.floor(Math.random() * sdef.approaches.length);
      const other = (main + 1) % sdef.approaches.length;
      const otherSite = sites.find((s) => s !== site) || site;
      const delay = strat === 'execute' ? rand(12, 26) : rand(18, 34);
      this.plan = { site, strat, phase: 'gather', executeAt: sim.time + delay, startT: sim.time, otherSite };
      members.forEach((p, i) => {
        let ap = sdef.approaches[main];
        let lurk = false;
        if (strat === 'split' && i >= 3) ap = sdef.approaches[other];
        if (strat === 'lurk' && i === 4) { ap = sim.map.sites[otherSite].approaches[0]; lurk = true; }
        const stage = this.cell(ap.stage);
        this.tasks.set(p.id, {
          kind: 'attack', ap, lurk, stage: { x: stage.x + rand(-1.5, 1.5), z: stage.z + rand(-1.5, 1.5) },
          entry: this.cell(ap.entry), order: i,
        });
      });
    } else {
      const plan = this._defenseLayout(sites);
      this.plan = { phase: 'hold' };
      const used = new Set();
      members.forEach((p, i) => {
        const site = plan[i % plan.length];
        let hold;
        if (site === 'mid') hold = pick(sim.map.midHolds);
        else {
          const holds = sim.map.sites[site].holds.filter((h) => !used.has(h));
          hold = holds.length ? pick(holds) : pick(sim.map.sites[site].holds);
        }
        used.add(hold);
        const pos = this.cell(hold.pos), look = this.cell(hold.look);
        this.tasks.set(p.id, { kind: 'hold', site, pos, look, util: true });
      });
    }
  }

  _defenseLayout(sites) {
    if (sites.length === 2) return shuffle([sites[0], sites[1], sites[0], sites[1], Math.random() < 0.6 ? 'mid' : pick(sites)]);
    const heavy = shuffle(sites);
    return [heavy[0], heavy[1], heavy[2], heavy[0], heavy[1]];
  }

  taskFor(p) {
    let t = this.tasks.get(p.id);
    if (!t) {
      // Joueur ajouté en cours de manche (déconnexion remplacée) : on lui donne une tâche simple.
      const s = this.plan?.site || Object.keys(this.sim.map.sites)[0];
      const c = this.siteCenter[s];
      t = { kind: 'hold', site: s, pos: c, look: c };
      this.tasks.set(p.id, t);
    }
    return t;
  }

  spotted(enemy) {
    const sim = this.sim;
    this.enemies.set(enemy.id, { x: enemy.x, y: enemy.y, z: enemy.z, t: sim.time });
    const s = this.siteNear(enemy.x, enemy.z, 20);
    if (s) { const h = this.heat[s] || (this.heat[s] = { t: 0, ids: new Set() }); h.t = sim.time; h.ids.add(enemy.id); }
  }

  onKill(att, vic) {
    if (vic.team === this.team && att && att.team !== this.team) this.spotted(att);
  }

  onPlant() {
    const sim = this.sim, sp = sim.spike;
    if (this.atk) {
      this.plan = { ...(this.plan || {}), phase: 'post' };
      const spots = shuffle(sim.map.sites[sp.site]?.postPlant || []);
      this.members().forEach((p, i) => {
        const c = spots.length ? this.cell(spots[i % spots.length]) : { x: sp.x, z: sp.z };
        this.tasks.set(p.id, { kind: 'post', pos: c, look: { x: sp.x, z: sp.z } });
      });
    } else {
      this.plan = { phase: 'retake', startT: sim.time };
      const from = this.cell(sim.map.sites[sp.site].retakeFrom);
      this.members().forEach((p) => this.tasks.set(p.id, { kind: 'retake', from, pos: { x: sp.x, z: sp.z } }));
    }
  }

  update() {
    const sim = this.sim;
    if (sim.phase !== 'live' && sim.phase !== 'planted') return;
    const now = sim.time;
    for (const [id, e] of this.enemies) if (now - e.t > 12) this.enemies.delete(id);

    if (this.atk && this.plan && this.plan.phase === 'gather') {
      const atStage = this.bots().filter((p) => { const t = this.tasks.get(p.id); return t && !t.lurk && Math.hypot(p.x - t.stage.x, p.z - t.stage.z) < 4; }).length;
      const need = Math.max(1, this.bots().filter((p) => !this.tasks.get(p.id)?.lurk).length - 1);
      const late = sim.phaseTime < 45;
      if (now >= this.plan.executeAt || (atStage >= need && now - this.plan.startT > 8) || late) {
        this.plan.phase = 'execute';
        this.plan.execT = now;
      }
      // Les bons bots changent de site si l'objectif est trop gardé.
      const h = this.heat[this.plan.site];
      if (!this.plan.switched && h && h.ids.size >= 3 && now - h.t < 3 && Math.random() < sim.diff.trade * 0.02) {
        this.plan.switched = true;
        const site = this.plan.otherSite;
        this.plan.site = site;
        this.plan.executeAt = now + 14;
        const sdef = sim.map.sites[site];
        for (const p of this.members()) {
          const ap = pick(sdef.approaches);
          const stage = this.cell(ap.stage);
          this.tasks.set(p.id, { kind: 'attack', ap, stage, entry: this.cell(ap.entry), order: 0 });
        }
      }
    }
    if (this.atk && this.plan && this.plan.phase === 'execute' && sim.spike.state === 'dropped') {
      // Le plus proche va ramasser le spike.
      let best = null, bd = Infinity;
      for (const p of this.bots()) { const d = Math.hypot(p.x - sim.spike.x, p.z - sim.spike.z); if (d < bd) { bd = d; best = p; } }
      if (best) this.spikeRunner = best.id;
    } else this.spikeRunner = -1;

    if (!this.atk && this.plan && this.plan.phase === 'hold') {
      // Rotations : un site sous pression attire du renfort.
      for (const [site, h] of Object.entries(this.heat)) {
        if (now - h.t > 4 || h.ids.size < 2 || h.rotated) continue;
        h.rotated = true;
        const helpers = this.members().filter((p) => this.tasks.get(p.id)?.site !== site)
          .sort((a, b) => Math.hypot(a.x - this.siteCenter[site].x, a.z - this.siteCenter[site].z) - Math.hypot(b.x - this.siteCenter[site].x, b.z - this.siteCenter[site].z));
        const n = Math.min(helpers.length, h.ids.size >= 3 ? 2 : 1);
        for (let i = 0; i < n; i++) {
          if (Math.random() > 0.35 + sim.diff.trade * 0.6) continue;
          const holds = sim.map.sites[site].holds;
          const hold = pick(holds);
          this.tasks.set(helpers[i].id, { kind: 'hold', site, pos: this.cell(hold.pos), look: this.cell(hold.look), via: this.cell(sim.map.sites[site].retakeFrom) });
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
export class BotBrain {
  constructor(sim, p) {
    this.sim = sim;
    this.p = p;
    const d = sim.diff;
    this.d = d;
    this.sprayControl = d.sprayControl;
    this.reset();
  }

  reset() {
    this.path = null; this.pathIdx = 0; this.goal = null; this.repathT = 0;
    this.stuckT = 0; this.lastPos = null;
    this.target = null; this.reactUntil = 0; this.errY = 0; this.errP = 0; this.aimHead = false;
    this.alert = null; this.lastSeenT = -9; this.strafe = 0; this.strafeT = 0;
    this.burst = 0; this.pauseUntil = 0; this.utilT = 0; this.usedUtil = new Set();
    this.lookAround = 0; this.holdLookT = 0; this.crouching = false; this.plantSpot = null;
    this.p._inp = { fwd: 0, side: 0, jump: false, crouch: false, walk: false, yaw: this.p.yaw };
  }

  hear(src, x, y, z, kind) {
    const now = this.sim.time;
    if (this.target && this.sim.sees(this.p, this.target)) return;
    const err = kind === 'shot' ? 2 : 4;
    this.alert = { x: x + rand(-err, err), y, z: z + rand(-err, err), t: now };
    this.sim.planners[this.p.team].spotted({ id: src.id, x, y, z });
  }

  onHurt(att) {
    const now = this.sim.time;
    if (!this.target || !this.sim.sees(this.p, this.target)) this.alert = { x: att.x, y: att.y, z: att.z, t: now, hurt: true };
  }

  onTeleport() { this.path = null; }

  // --- déplacement ----------------------------------------------------------
  goTo(x, z) {
    const p = this.p, now = this.sim.time;
    if (!this.goal || Math.hypot(this.goal.x - x, this.goal.z - z) > 1.2 || !this.path || now > this.repathT) {
      this.goal = { x, z };
      this.path = this.sim.world.findPath(p.x, p.z, x, z);
      this.pathIdx = 0;
      this.repathT = now + 4;
      if (!this.path) {
        // Aucun chemin (position exotique) : on tente la ligne droite et on réessaie vite.
        this.path = [{ x, z, y: this.sim.world.groundAt(x, z) }];
        this.repathT = now + 1;
      }
    }
    return this._follow();
  }

  // Retourne la direction de marche {dx, dz, dist} ou null si arrivé.
  _follow() {
    const p = this.p;
    if (!this.path || !this.path.length) return null;
    let wp = this.path[this.pathIdx];
    while (wp && Math.hypot(wp.x - p.x, wp.z - p.z) < (this.pathIdx === this.path.length - 1 ? 0.45 : 0.75) && !wp.tpEnter) {
      this.pathIdx++;
      wp = this.path[this.pathIdx];
    }
    if (!wp) return null;
    const dx = wp.x - p.x, dz = wp.z - p.z, dist = Math.hypot(dx, dz);
    let rest = dist;
    for (let i = this.pathIdx + 1; i < this.path.length; i++) rest += Math.hypot(this.path[i].x - this.path[i - 1].x, this.path[i].z - this.path[i - 1].z);
    return { dx: dx / (dist || 1), dz: dz / (dist || 1), dist, rest, wp };
  }

  _moveInput(dir, yaw) {
    // Convertit une direction monde en fwd/side relatifs au regard.
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const fx = -sy, fz = -cy, rx = cy, rz = -sy;
    return { fwd: dir.dx * fx + dir.dz * fz, side: dir.dx * rx + dir.dz * rz };
  }

  // --- boucle principale ----------------------------------------------------
  update(dt) {
    const sim = this.sim, p = this.p, now = sim.time, d = this.d;
    const inp = p._inp;
    inp.jump = false;
    if (sim.phase === 'buy' || sim.phase === 'pre') {
      inp.fwd = 0; inp.side = 0; inp.walk = false; inp.crouch = false; inp.yaw = p.yaw;
      return;
    }
    const planner = sim.planners[p.team];
    const task = planner.taskFor(p);
    const w = weaponOf(p), held = heldOf(p);

    // Arme : recharge et changement d'arme.
    if (held && held.mag === 0 && held.reserve === 0 && p.slot !== 'melee') {
      const other = p.slot === 'primary' ? p.secondary : p.primary;
      if (other && (other.mag > 0 || other.reserve > 0)) { p.slot = p.slot === 'primary' ? 'secondary' : 'primary'; p.gun.equip(now, weaponOf(p)); }
      else { p.slot = 'melee'; }
    } else if (p.slot !== bestSlot(p) && !(this.target)) {
      const b = bestSlot(p);
      const bh = b === 'primary' ? p.primary : b === 'secondary' ? p.secondary : null;
      if (!bh || bh.mag > 0 || bh.reserve > 0) { p.slot = b; p.gun.equip(now, weaponOf(p)); }
    }

    // Cible visible ?
    const flashed = p.flashUntil > now;
    let target = null;
    if (!flashed) {
      let bd = Infinity;
      for (const e of sim.players) {
        if (!e.alive || e.team === p.team || !sim.sees(p, e)) continue;
        const dist = Math.hypot(e.x - p.x, e.z - p.z) * (e === this.target ? 0.6 : 1);
        if (dist < bd) { bd = dist; target = e; }
      }
    }
    if (target !== this.target) {
      if (target) this._acquire(target);
      this.target = target;
    }
    if (target) this.lastSeenT = now;
    // Hors de portée utile de l'arme : on continue l'objectif en gardant l'ennemi à l'œil.
    const far = target && Math.hypot(target.x - p.x, target.z - p.z) > engageRange(w);
    const fight = target && !far;

    let move = { fwd: 0, side: 0 };
    let walk = false, crouch = false;
    let lookYaw = p.yaw, lookPitch = p.pitch;
    let wantsFire = false;

    if (fight) {
      // ---- Combat ----
      if (p.action) { p.action = null; p.actionT = 0; }
      const dist = Math.hypot(target.x - p.x, target.z - p.z);
      const aimY = target.y + (this.aimHead ? (target.crouch ? 1.15 : 1.6) : (target.crouch ? 0.85 : 1.2));
      const ex = p.x, ey = p.y + eyeHeight(p), ez = p.z;
      const lead = 0.08;
      const ang = anglesTo(target.x + target.vx * lead - ex, aimY - ey, target.z + target.vz * lead - ez);
      const k = Math.exp(-d.errorDecay * dt);
      this.errY *= k; this.errP *= k;
      lookYaw = ang.yaw + this.errY;
      lookPitch = ang.pitch + this.errP;
      const tol = Math.atan2(this.aimHead ? 0.13 : 0.24, dist) + 0.004;
      const off = Math.hypot(angDiff(p.yaw, ang.yaw), p.pitch - ang.pitch);
      const canFire = now >= this.reactUntil && off < tol * (dist < 8 ? 2.5 : 1.4);
      if (canFire && now >= this.pauseUntil) {
        wantsFire = true;
        if (w.auto && dist > 18 && this.burst >= d.burstMax) { this.pauseUntil = now + rand(0.25, 0.45); this.burst = 0; wantsFire = false; }
        if (!w.auto && !w.melee && p.gun.bloom > 0.012 && dist > 12) wantsFire = false;
      }
      if (w.melee) {
        const r = this._walkTo(target.x, target.z, target);
        move = r.move;
        wantsFire = dist < 2.2;
      } else {
        // Contre-strafe pour tirer précis, sinon décalages latéraux.
        const stop = Math.random() < d.stopToShoot;
        if (wantsFire && stop) move = { fwd: 0, side: 0 };
        else if (Math.random() < d.strafe) {
          if (now > this.strafeT) { this.strafe = this.strafe > 0 ? -1 : 1; this.strafeT = now + rand(0.25, 0.6); }
          move = { fwd: 0, side: this.strafe };
        }
        if (dist < 9 && d.id >= 1 && Math.random() < 0.3 && wantsFire) crouch = this.crouching = true;
      }
      if (held && held.mag === 0) { p.gun.startReload(now, w, held); wantsFire = false; }
      this.alert = null;
    } else {
      this.burst = 0;
      this.crouching = false;
      // ---- Objectif ----
      const obj = this._objective(task, planner);
      if (obj.move) move = obj.move;
      walk = obj.walk || false;
      if (obj.look) { lookYaw = obj.look.yaw; lookPitch = obj.look.pitch; }
      if (target) {
        const a = this._look(target.x, target.y + 1.3, target.z);
        lookYaw = a.yaw; lookPitch = a.pitch;
      }
      // Alerte (bruit, dégâts) : on regarde dans sa direction.
      if (this.alert && now - this.alert.t < 3.5) {
        const a = anglesTo(this.alert.x - p.x, this.alert.y + 1.2 - (p.y + eyeHeight(p)), this.alert.z - p.z);
        lookYaw = a.yaw; lookPitch = a.pitch;
        if (this.alert.hurt && d.id >= 2 && !obj.busy) move = { fwd: 0, side: (now % 1.2) < 0.6 ? 1 : -1 };
      }
      // Recharge au calme.
      if (held && held.mag < WEAPONS[held.id].mag * 0.5 && held.reserve > 0 && now - this.lastSeenT > 2) p.gun.startReload(now, w, held);
      this._utility(task, planner);
    }

    // Rotation limitée par la vitesse de visée de la difficulté.
    const maxTurn = d.turnSpeed * dt * (fight ? 1 : 0.7);
    const dyaw = angDiff(lookYaw, p.yaw), dpitch = lookPitch - p.pitch;
    const smooth = Math.min(1, dt * (fight ? 14 : 8));
    p.yaw += Math.max(-maxTurn, Math.min(maxTurn, dyaw * Math.max(smooth, Math.min(1, maxTurn / (Math.abs(dyaw) + 1e-6)) * 0.999)));
    p.pitch += Math.max(-maxTurn, Math.min(maxTurn, dpitch * smooth));
    p.pitch = Math.max(-1.4, Math.min(1.4, p.pitch));

    if (wantsFire && sim.phase !== 'roundEnd') {
      if (sim.botFire(p)) {
        this.burst++;
        // Le recul fait remonter la visée ; un bon bot compense.
        if (!w.auto && !w.melee) this.pauseUntil = now + rand(0.08, 0.2) * (4 - d.id) * 0.5;
      }
    }

    // Anti-blocage
    if (Math.abs(move.fwd) + Math.abs(move.side) > 0.1 && !p.action) {
      if (!this.lastPos) this.lastPos = { x: p.x, z: p.z, t: now };
      if (now - this.lastPos.t > 1.0) {
        if (Math.hypot(p.x - this.lastPos.x, p.z - this.lastPos.z) < 0.35) { this.stuckT++; this.path = null; if (this.stuckT > 1) inp.jump = true; }
        else this.stuckT = 0;
        this.lastPos = { x: p.x, z: p.z, t: now };
      }
    } else this.lastPos = null;

    inp.fwd = Math.max(-1, Math.min(1, move.fwd));
    inp.side = Math.max(-1, Math.min(1, move.side));
    inp.walk = walk;
    inp.crouch = crouch;
    inp.yaw = p.yaw;
    p.walking = walk;
  }

  _acquire(t) {
    const d = this.d, p = this.p, now = this.sim.time;
    const dist = Math.hypot(t.x - p.x, t.z - p.z);
    const surprise = this.alert && now - this.alert.t < 2 ? 0.75 : 1;
    this.reactUntil = now + rand(d.reaction[0], d.reaction[1]) * surprise * (t.revealUntil > now && t.revealTeam === p.team ? 0.7 : 1);
    const mag = d.aimError * rand(0.5, 1.3) * (1 + Math.min(dist, 40) / 80);
    const a = Math.random() * Math.PI * 2;
    this.errY = Math.cos(a) * mag; this.errP = Math.sin(a) * mag * 0.6;
    this.aimHead = Math.random() < d.headChance;
    this.burst = 0;
  }

  _look(x, y, z) {
    const p = this.p;
    return anglesTo(x - p.x, y - (p.y + eyeHeight(p)), z - p.z);
  }

  _walkTo(x, z, lookAt) {
    const p = this.p;
    const f = this.goTo(x, z);
    if (!f) return { arrived: true, move: { fwd: 0, side: 0 } };
    let look;
    if (lookAt) look = this._look(lookAt.x, (lookAt.y ?? 0) + 1.4, lookAt.z);
    else {
      // Regarde vers où il va, un peu plus loin sur le chemin.
      const ahead = this.path[Math.min(this.pathIdx + 1, this.path.length - 1)];
      const tx = f.dist < 3 && ahead ? ahead.x : f.wp.x, tz = f.dist < 3 && ahead ? ahead.z : f.wp.z;
      look = this._look(tx, p.y + 1.55, tz);
    }
    const mv = this._moveInput({ dx: f.dx, dz: f.dz }, p.yaw);
    return { arrived: false, move: mv, look, rest: f.rest };
  }

  // Décide quoi faire hors combat selon la tâche de l'équipe.
  _objective(task, planner) {
    const sim = this.sim, p = this.p, now = sim.time, sp = sim.spike;
    const enemyKnown = [...planner.enemies.values()].filter((e) => now - e.t < 4)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    const watch = enemyKnown && Math.hypot(enemyKnown.x - p.x, enemyKnown.z - p.z) < 35 ? enemyKnown : null;

    // Ramasser le spike tombé.
    if (planner.atk && sp.state === 'dropped' && planner.spikeRunner === p.id) {
      const r = this._walkTo(sp.x, sp.z, null);
      return { move: r.move, look: r.look, busy: true };
    }

    // Arme au sol si on n'a pas d'arme principale.
    if (!p.primary && sim.phase !== 'planted') {
      const drop = sim.drops.find((q) => WEAPONS[q.w.id].slot === 'primary' && Math.hypot(q.x - p.x, q.z - p.z) < 10);
      if (drop) {
        if (Math.hypot(drop.x - p.x, drop.z - p.z) < 1.5) sim.pickup(p, drop.id);
        else { const r = this._walkTo(drop.x, drop.z, null); return { move: r.move, look: r.look }; }
      }
    }

    if (task.kind === 'attack') {
      const plan = planner.plan || {};
      if (plan.phase === 'gather' || (task.lurk && now - (plan.execT || now) < 6)) {
        const r = this._walkTo(task.stage.x, task.stage.z, null);
        if (r.arrived) {
          const look = this._look(task.entry.x, task.entry.y + 1.5, task.entry.z);
          return { move: { fwd: 0, side: 0 }, look: watch ? this._look(watch.x, watch.y + 1.4, watch.z) : look, walk: true };
        }
        return { move: r.move, look: watch ? this._look(watch.x, watch.y + 1.4, watch.z) : r.look, walk: r.rest < 10 && this.d.id >= 2 };
      }
      // Exécution : entrée puis prise du site, le porteur pose.
      const center = planner.siteCenter[plan.site];
      if (p.hasSpike) {
        // Le porteur rejoint l'entrée, puis une case de pose au cœur du site.
        if (!task.inSite && Math.hypot(p.x - task.entry.x, p.z - task.entry.z) < 3) task.inSite = true;
        if (task.inSite && !this.plantSpot) this.plantSpot = this._plantSpot(plan.site);
        const tgt = task.inSite ? this.plantSpot : task.entry;
        const r = this._walkTo(tgt.x, tgt.z, null);
        const onSpot = task.inSite && sim.world.siteAt(p.x, p.z) === plan.site && (r.arrived || Math.hypot(p.x - tgt.x, p.z - tgt.z) < 0.9);
        if (onSpot) {
          if (p.grounded && !p.action && !this._enemyNear(planner, 8)) { p.action = 'plant'; p.actionT = 0; }
          const from = planner.cell(sim.map.sites[plan.site].retakeFrom);
          return { move: { fwd: 0, side: 0 }, look: this._look(from.x, from.y + 1.4, from.z), busy: true };
        }
        return { move: r.move, look: watch ? this._look(watch.x, watch.y + 1.4, watch.z) : r.look, busy: true };
      }
      if (!task.inSite) {
        const r = this._walkTo(task.entry.x, task.entry.z, null);
        if (r.arrived) { task.inSite = true; task.clear = this._randomSiteSpot(plan.site); }
        return { move: r.move, look: watch ? this._look(watch.x, watch.y + 1.4, watch.z) : r.look };
      }
      const c = task.clear || center;
      const r = this._walkTo(c.x, c.z, null);
      if (r.arrived) {
        // Tient le site en regardant vers l'arrivée probable des défenseurs.
        const from = planner.cell(this.sim.map.sites[plan.site].retakeFrom);
        return { move: { fwd: 0, side: 0 }, look: this._look(from.x, from.y + 1.5, from.z), walk: true };
      }
      return { move: r.move, look: watch ? this._look(watch.x, watch.y + 1.4, watch.z) : r.look };
    }

    if (task.kind === 'post') {
      if (sp.defuser !== -1 && sp.state === 'planted') {
        const r = this._walkTo(sp.x, sp.z, sp);
        return { move: r.move, look: this._look(sp.x, sp.y + 0.5, sp.z) };
      }
      const r = this._walkTo(task.pos.x, task.pos.z, null);
      if (r.arrived) return { move: { fwd: 0, side: 0 }, look: this._look(task.look.x, sp.y + 1.0, task.look.z), walk: true };
      return { move: r.move, look: r.look };
    }

    if (task.kind === 'retake') {
      const plan = planner.plan || {};
      const near = Math.hypot(p.x - sp.x, p.z - sp.z);
      const urgent = sim.phaseTime < TIMES.defuse + 2.5;
      if (!task.gathered && !urgent && Math.hypot(p.x - task.from.x, p.z - task.from.z) > 3 && near > 14) {
        const r = this._walkTo(task.from.x, task.from.z, null);
        if (r.arrived) task.gathered = true;
        return { move: r.move, look: r.look };
      }
      const groupReady = urgent || now - (plan.startT || 0) > 12 || planner.members().every((m) => Math.hypot(m.x - task.from.x, m.z - task.from.z) < 8 || Math.hypot(m.x - sp.x, m.z - sp.z) < 18);
      if (!groupReady) return { move: { fwd: 0, side: 0 }, look: this._look(sp.x, sp.y + 1.4, sp.z), walk: true };
      if (near < 1.4) {
        const recent = now - this.lastSeenT < (urgent ? 0.3 : 1.5);
        if (!recent && !p.action) { p.action = 'defuse'; p.actionT = 0; }
        return { move: { fwd: 0, side: 0 }, look: this._look(sp.x, sp.y, sp.z), busy: true };
      }
      const r = this._walkTo(sp.x, sp.z, null);
      return { move: r.move, look: watch ? this._look(watch.x, watch.y + 1.4, watch.z) : r.look };
    }

    // Défense : aller à sa position puis tenir l'angle.
    if (task.via && !task.viaDone) {
      const r = this._walkTo(task.via.x, task.via.z, null);
      if (r.arrived) task.viaDone = true;
      return { move: r.move, look: r.look };
    }
    const r = this._walkTo(task.pos.x, task.pos.z, null);
    if (r.arrived) {
      // Petits ajustements de visée pour avoir l'air vivant.
      if (now > this.holdLookT) { this.holdLookT = now + rand(1.5, 4); this.lookAround = rand(-0.25, 0.25); }
      const base = watch ? this._look(watch.x, watch.y + 1.4, watch.z) : this._look(task.look.x, task.look.y + 1.5, task.look.z);
      return { move: { fwd: 0, side: 0 }, look: { yaw: base.yaw + (watch ? 0 : this.lookAround), pitch: base.pitch }, walk: true };
    }
    return { move: r.move, look: r.look, walk: r.rest < 6 };
  }

  _enemyNear(planner, r) {
    const p = this.p, now = this.sim.time;
    for (const e of planner.enemies.values()) if (now - e.t < 2 && Math.hypot(e.x - p.x, e.z - p.z) < r) return true;
    return false;
  }

  _plantSpot(site) {
    const w = this.sim.world, p = this.p;
    let best = null, bd = Infinity;
    w.siteOf.forEach((s, i) => {
      if (s !== site || !w.walk[i]) return;
      const c = w.cellCenter(i);
      // On évite le bord du site : on veut une case dont les voisins sont aussi sur le site.
      const cx = i % w.W, cz = (i / w.W) | 0;
      let inner = 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = w.idx(cx + dx, cz + dz); if (j >= 0 && w.siteOf[j] === site) inner++; }
      if (inner < 3) return;
      const dd = Math.hypot(c.x - p.x, c.z - p.z) + Math.random() * 6;
      if (dd < bd) { bd = dd; best = c; }
    });
    return best || this.sim.planners[p.team].siteCenter[site];
  }

  _randomSiteSpot(site) {
    const w = this.sim.world;
    const cells = [];
    w.siteOf.forEach((s, i) => { if (s === site && w.walk[i]) cells.push(i); });
    return w.cellCenter(pick(cells));
  }

  // --- compétences ----------------------------------------------------------
  _utility(task, planner) {
    const sim = this.sim, p = this.p, now = sim.time, d = this.d;
    if (now < this.utilT || sim.phase === 'roundEnd') return;
    this.utilT = now + 0.5;
    const ag = AGENTS[p.agent].abilities;
    const has = (k) => k === 'X' ? p.ult >= ag.X.ult : p.abil[k] > 0;
    const keys = ['C', 'Q', 'E', 'X'].filter(has);
    if (!keys.length) return;
    const roll = () => Math.random() < d.utility;
    const plan = planner.plan || {};

    // Soins au calme.
    for (const k of keys) {
      if (ag[k].type === 'heal' && p.hp < 65 && now - this.lastSeenT > 2) { this._cast(k, null); return; }
    }

    if (task.kind === 'attack' && plan.phase === 'execute' && !this.usedUtil.has('exec')) {
      const sinceExec = now - (plan.execT || now);
      if (sinceExec > 4) { this.usedUtil.add('exec'); return; }
      if (!roll()) { this.usedUtil.add('exec'); return; }
      this.usedUtil.add('exec');
      const center = planner.siteCenter[plan.site];
      const smokes = (task.ap.smokes || []).map((c) => planner.cell(c));
      let smokeIdx = 0;
      for (const k of keys) {
        const t = ag[k].type;
        if ((t === 'smoke' || t === 'ult_veil') && smokes.length) {
          const n = Math.min(p.abil[k] || 1, smokes.length);
          for (let i = 0; i < n; i++) this.sim.after(0.4 * i + rand(0, 0.3), () => this._cast(k, smokes[smokeIdx++ % smokes.length]));
        } else if (t === 'reveal') this.sim.after(rand(0.2, 1), () => this._cast(k, { x: center.x, y: center.y + 1, z: center.z }));
        else if (t === 'flash') this.sim.after(rand(1.2, 2.2), () => this._cast(k, { x: task.entry.x, y: task.entry.y + 2.2, z: task.entry.z }));
        else if (t === 'dash') this.sim.after(rand(1.5, 2.5), () => this._cast(k, task.entry));
        else if (t === 'stim') this._cast(k, { x: p.x, y: p.y, z: p.z });
        else if (k === 'X' && (t === 'ult_overdrive' || t === 'ult_reveal' || t === 'ult_veil')) this._cast(k, t === 'ult_veil' ? smokes[0] || center : null);
      }
      return;
    }

    if (task.kind === 'hold' && task.util && !this.usedUtil.has('setup') && sim.phase === 'live') {
      const atPos = Math.hypot(p.x - task.pos.x, p.z - task.pos.z) < 2;
      if (atPos) {
        this.usedUtil.add('setup');
        if (task.site !== 'mid' && roll()) {
          const ap = pick(sim.map.sites[task.site].approaches);
          const entry = planner.cell(ap.entry);
          for (const k of keys) {
            const t = ag[k].type;
            if (t === 'trap') { this._cast(k, entry); break; }
          }
        }
      }
    }

    // Réactions défensives : ralentir / brûler un push repéré.
    const seen = [...planner.enemies.values()].filter((e) => now - e.t < 1.5 && Math.hypot(e.x - p.x, e.z - p.z) < 28);
    if (seen.length >= 2 && roll()) {
      const e = seen[0];
      for (const k of keys) {
        const t = ag[k].type;
        if (t === 'slow' || t === 'molly' || (t === 'smoke' && !planner.atk) || (t === 'wall' && !planner.atk) || t === 'ult_storm') {
          if (t === 'ult_storm' && seen.length < 2) continue;
          this._cast(k, { x: e.x, y: e.y, z: e.z });
          return;
        }
      }
    }

    // Retake : révélation et ultimes.
    if ((task.kind === 'retake' || task.kind === 'post') && !this.usedUtil.has('late') && roll()) {
      this.usedUtil.add('late');
      const sp = sim.spike;
      for (const k of keys) {
        const t = ag[k].type;
        if (t === 'reveal') { this._cast(k, { x: sp.x, y: sp.y + 1, z: sp.z }); return; }
        if (t === 'ult_reveal' || t === 'ult_renewal') { this._cast(k, null); return; }
        if (task.kind === 'post' && sp.defuser !== -1 && (t === 'molly' || t === 'ult_storm')) { this._cast(k, sp); return; }
      }
    }
    if (task.kind === 'post' && sim.spike.defuser !== -1) {
      for (const k of keys) {
        const t = ag[k].type;
        if (t === 'molly' || t === 'ult_storm') { this._cast(k, sim.spike); return; }
      }
    }
  }

  // Lance une compétence vers un point (les fumées et murs sont posés directement sur le point).
  _cast(key, point) {
    const sim = this.sim, p = this.p;
    if (!p.alive) return;
    const type = AGENTS[p.agent].abilities[key].type;
    const T = ABILITY_TYPES[type];
    const ex = p.x, ey = p.y + eyeHeight(p), ez = p.z;
    let dir = dirFromAngles(p.yaw, p.pitch);
    const aim = { x: ex, y: ey, z: ez, dx: dir.x, dy: dir.y, dz: dir.z };
    if (point) {
      if (type === 'smoke' || type === 'ult_veil' || type === 'wall' || type === 'trap') {
        aim.point = { x: point.x, y: sim.world.groundAt(point.x, point.z), z: point.z };
        const a = anglesTo(point.x - ex, 0, point.z - ez);
        dir = dirFromAngles(a.yaw, 0);
        aim.dx = dir.x; aim.dy = dir.y; aim.dz = dir.z;
      } else if (T.throwable) {
        const sol = solveThrow(sim.world, ex, ey, ez, point, T.speed, type === 'flash' ? T.fuse : null);
        aim.dx = sol.x; aim.dy = sol.y; aim.dz = sol.z;
      } else if (type === 'dash') {
        p._dashYaw = anglesTo(point.x - p.x, 0, point.z - p.z).yaw;
      }
    }
    sim.useAbility(p, key, aim);
  }
}

// Distance au-delà de laquelle un bot ne s'arrête pas pour tirer avec cette arme.
function engageRange(w) {
  if (w.melee) return 14;
  switch (w.cat) {
    case 'Fusils de précision': return 160;
    case 'Fusils': return 85;
    case 'Mitrailleuses': return 70;
    case 'Mitraillettes': return 40;
    case 'Fusils à pompe': return 16;
    default: return w.id === 'aiguille' ? 55 : 35;
  }
}

// Cherche un angle de lancer qui fait retomber (ou éclater) un projectile près du point visé.
function solveThrow(world, ex, ey, ez, pt, speed, fuse) {
  const dx = pt.x - ex, dz = pt.z - ez;
  const yaw = Math.atan2(-dx, -dz);
  let best = null, bestErr = Infinity;
  for (let pitch = -0.4; pitch <= 1.25; pitch += 0.05) {
    const dir = dirFromAngles(yaw, pitch);
    let x = ex, y = ey, z = ez, vx = dir.x * speed, vy = dir.y * speed + 2.5, vz = dir.z * speed;
    let t = 0, err = Infinity;
    for (let i = 0; i < 90; i++) {
      const dt = 1 / 30;
      vy -= 18 * dt;
      const nx = x + vx * dt, ny = y + vy * dt, nz = z + vz * dt;
      const sl = Math.hypot(nx - x, ny - y, nz - z);
      const hit = world.raycast(x, y, z, (nx - x) / sl, (ny - y) / sl, (nz - z) / sl, sl, true);
      t += dt;
      if (hit) { x += (nx - x) / sl * hit.t; y += (ny - y) / sl * hit.t; z += (nz - z) / sl * hit.t; err = Math.hypot(x - pt.x, z - pt.z) + Math.abs(y - (pt.y || 0)) * 0.5 + (hit.ny > 0.7 ? 0 : 3); break; }
      x = nx; y = ny; z = nz;
      if (fuse && t >= fuse) { err = Math.hypot(x - pt.x, y - pt.y, z - pt.z); break; }
    }
    if (err < bestErr) { bestErr = err; best = dir; }
  }
  return best || dirFromAngles(yaw, 0.3);
}

// ---------------------------------------------------------------------------
// Achats des bots, selon l'économie de l'équipe.
export function botBuy(sim, p) {
  if (sim.phase !== 'buy' || !p.alive) return;
  const team = sim.players.filter((q) => q.team === p.team);
  const avg = team.reduce((s, q) => s + q.credits, 0) / team.length;
  const pistol = sim.round === 1 || sim.round === sim.format.half + 1;
  const role = AGENTS[p.agent].role;
  const buy = (item) => sim.buy(p, item);
  const abilities = (budget) => {
    for (const k of ['E', 'C', 'Q']) {
      const ab = AGENTS[p.agent].abilities[k];
      while (ab.cost && p.abil[k] < ab.max && p.credits - ab.cost >= budget) { if (!buy(k)) break; }
    }
  };
  if (p.primary && p.armor >= 25) { abilities(0); if (p.armor < 50 && p.credits >= 1000) buy('heavy'); return; }

  if (pistol) {
    const r = Math.random();
    if (r < 0.45) { buy('light'); abilities(0); }
    else if (r < 0.75) { buy('aiguille'); abilities(0); }
    else { buy('rafale'); abilities(0); }
    return;
  }
  const full = p.credits >= 3900 || (sim.overtime);
  const lastRound = Math.max(...sim.score) === sim.format.winTarget - 1;
  const force = !full && (avg >= 2500 || (sim.lossStreak[p.team] >= 2 && p.credits >= 2000) || lastRound);
  if (!p.primary && full) {
    let rifle = Math.random() < 0.55 ? 'lance' : 'faucon';
    if ((role === 'sentinel' || role === 'duelist') && p.credits >= 5700 && Math.random() < 0.18) rifle = 'heron';
    buy(rifle);
    if (p.credits >= 1000) buy('heavy'); else if (p.credits >= 400) buy('light');
    abilities(0);
  } else if (!p.primary && force) {
    const opts = p.credits >= 2450 ? ['frelon', 'volee', 'garde'] : p.credits >= 2000 ? ['frelon', 'brisant'] : ['guepe'];
    buy(pick(opts));
    if (p.credits >= 400) buy('light');
    abilities(100);
  } else {
    // Éco : on garde l'argent, petite arme si on en a beaucoup.
    if (p.credits >= 1600 && avg < 2500 && Math.random() < 0.4) buy(pick(['rafale', 'aiguille']));
    abilities(Math.max(0, p.credits - 400));
  }
  if (p.primary && p.armor === 0 && p.credits >= 400) buy(p.credits >= 1000 ? 'heavy' : 'light');
}
