// Combat : boîtes de collision, tracé des balles, dégâts par distance, dispersion.
import { WEAPONS } from './config.js';
import { raySphere, rayBox } from './world.js';
import { bodyHeight } from './physics.js';

// Boîtes de collision d'un joueur : tête (sphère), torse et jambes (boîtes).
export function hitboxes(p) {
  const h = bodyHeight(p), k = h / 1.8;
  const hw = 0.3;
  return {
    head: { x: p.x, y: p.y + 1.6 * k, z: p.z, r: 0.17 },
    body: { x0: p.x - hw, x1: p.x + hw, y0: p.y + 0.82 * k, y1: p.y + 1.46 * k, z0: p.z - hw, z1: p.z + hw },
    legs: { x0: p.x - hw * 0.85, x1: p.x + hw * 0.85, y0: p.y, y1: p.y + 0.82 * k, z0: p.z - hw * 0.85, z1: p.z + hw * 0.85 },
  };
}

export function rayPlayer(ox, oy, oz, dx, dy, dz, p, maxT) {
  const hb = hitboxes(p);
  let best = null;
  const th = raySphere(ox, oy, oz, dx, dy, dz, hb.head.x, hb.head.y, hb.head.z, hb.head.r);
  if (th !== null && th < maxT) best = { t: th, zone: 'head' };
  const tb = rayBox(ox, oy, oz, dx, dy, dz, hb.body);
  if (tb && tb.t < maxT && (!best || tb.t < best.t)) best = { t: tb.t, zone: 'body' };
  const tl = rayBox(ox, oy, oz, dx, dy, dz, hb.legs);
  if (tl && tl.t < maxT && (!best || tl.t < best.t)) best = { t: tl.t, zone: 'legs' };
  return best;
}

// Trace une balle. positions : fonction optionnelle qui donne la position affichée d'un joueur
// (côté client on vise ce que l'on voit à l'écran).
export function traceShot(world, players, shooter, ox, oy, oz, dx, dy, dz, maxDist = 250, positions = null) {
  const mapHit = world.raycast(ox, oy, oz, dx, dy, dz, maxDist, true);
  const tMap = mapHit ? mapHit.t : maxDist;
  let hit = null;
  for (const p of players) {
    if (!p.alive || p.id === shooter.id || p.team === shooter.team) continue;
    const q = positions ? positions(p) : p;
    const r = rayPlayer(ox, oy, oz, dx, dy, dz, q, hit ? hit.t : tMap);
    if (r) hit = { ...r, player: p };
  }
  return { mapHit, tMap, hit };
}

export function damageFor(w, zone, dist) {
  let row = w.dmg[0];
  for (const r of w.dmg) if (dist >= r[0]) row = r;
  return zone === 'head' ? row[1] : zone === 'body' ? row[2] : row[3];
}

// Imprécision d'une arme selon l'état du tireur.
export function spreadFor(w, st) {
  if (w.melee) return 0;
  let s = w.spread;
  if (st.zoomed && w.zoomSpread !== undefined) s = w.zoomSpread;
  s += w.moveSpread * Math.max(0, st.speed - 0.3) / 0.7;
  if (!st.grounded) s += w.airSpread;
  s += st.bloom || 0;
  if (st.crouch) s *= 0.8;
  if (st.zoomed && w.zoomSpread === undefined && w.zoom > 1) s *= 0.85;
  return s;
}

// Tire une direction aléatoire dans un cône (distribution concentrée au centre).
export function coneDir(dx, dy, dz, angle, rnd = Math.random) {
  if (angle <= 0) return { x: dx, y: dy, z: dz };
  const a = rnd() * Math.PI * 2;
  const r = angle * Math.sqrt(rnd()) * (0.55 + 0.45 * rnd());
  // Base orthonormée autour de la direction.
  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(dy) > 0.95) { ux = 1; uy = 0; }
  let rx = dy * uz - dz * uy, ry = dz * ux - dx * uz, rz = dx * uy - dy * ux;
  const rl = Math.hypot(rx, ry, rz); rx /= rl; ry /= rl; rz /= rl;
  const vx = ry * dz - rz * dy, vy = rz * dx - rx * dz, vz = rx * dy - ry * dx;
  const ca = Math.cos(a) * Math.tan(r), sa = Math.sin(a) * Math.tan(r);
  const x = dx + rx * ca + vx * sa, y = dy + ry * ca + vy * sa, z = dz + rz * ca + vz * sa;
  const l = Math.hypot(x, y, z);
  return { x: x / l, y: y / l, z: z / l };
}

// État de tir d'une arme : cadence, dispersion cumulée (bloom), recul et rechargement.
// Utilisé à l'identique par le joueur local et par les bots.
export class GunState {
  constructor() { this.reset(); }
  reset() {
    this.nextFire = 0; this.bloom = 0; this.recoilP = 0; this.recoilY = 0;
    this.burst = 0; this.lastShot = -9; this.reloadUntil = 0; this.equipUntil = 0; this.reloadUid = -1;
  }
  ready(time, w, held) {
    if (time < this.nextFire || time < this.equipUntil || time < this.reloadUntil) return false;
    if (!w.melee && (!held || held.mag <= 0)) return false;
    return true;
  }
  // Enregistre un tir et retourne l'imprécision supplémentaire à appliquer.
  shoot(time, w, rateMult = 1) {
    const interval = 1 / (w.fireRate * rateMult);
    this.burst = time - this.lastShot < interval * 1.6 ? this.burst + 1 : 0;
    this.lastShot = time;
    this.nextFire = time + interval;
    const bloom = this.bloom;
    if (!w.melee) {
      this.bloom = Math.min(w.maxBloom, this.bloom + w.bloom);
      const climb = this.burst < 6 ? 1 : this.burst < 12 ? 0.55 : 0.2;
      this.recoilP = Math.min(this.recoilP + w.kick * climb, w.kick * 14 + 0.02);
      const side = this.burst < 4 ? 0.35 : 1;
      this.recoilY += (Math.random() - 0.5) * 2 * w.kickYaw * side;
      this.recoilY = Math.max(-0.08, Math.min(0.08, this.recoilY));
    }
    return bloom;
  }
  update(dt, time, w) {
    if (w.melee) return;
    const settle = time - this.lastShot > 1 / w.fireRate + 0.06;
    if (settle) {
      const k = Math.exp(-(w.recover || 5) * dt);
      this.bloom *= k; this.recoilP *= k; this.recoilY *= k;
      if (this.recoilP < 1e-4) this.recoilP = 0;
    }
  }
  startReload(time, w, held) {
    if (w.melee || !held || held.mag >= w.mag || held.reserve <= 0 || time < this.reloadUntil) return false;
    this.reloadUntil = time + w.reload;
    this.reloadUid = held.uid;
    return true;
  }
  finishReload(time, w, held) {
    if (this.reloadUntil > 0 && time >= this.reloadUntil && held && held.uid === this.reloadUid) {
      const need = w.mag - held.mag, take = Math.min(need, held.reserve);
      held.mag += take; held.reserve -= take;
      this.reloadUntil = 0; this.reloadUid = -1;
      return true;
    }
    return false;
  }
  cancelReload() { this.reloadUntil = 0; this.reloadUid = -1; }
  equip(time, w) { this.equipUntil = time + (w.equip || 0.5) * 0.6; this.cancelReload(); this.burst = 0; }
  reloading(time) { return this.reloadUntil > time; }
}

export function weaponOf(p) {
  if (p.slot === 'primary' && p.primary) return WEAPONS[p.primary.id];
  if (p.slot === 'secondary' && p.secondary) return WEAPONS[p.secondary.id];
  return WEAPONS.knife;
}
export function heldOf(p) {
  if (p.slot === 'primary') return p.primary;
  if (p.slot === 'secondary') return p.secondary;
  return null;
}
export function bestSlot(p) { return p.primary ? 'primary' : p.secondary ? 'secondary' : 'melee'; }
