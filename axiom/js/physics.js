// Déplacement des joueurs : accélération, saut, accroupi, marches, collisions et téléporteurs.
// Partagé par le joueur local (prédiction côté client) et par les bots (côté hôte),
// pour que tout le monde obéisse exactement aux mêmes règles.
import { PLAYER } from './config.js';
import { CELL } from './world.js';

const R = PLAYER.radius;

// Direction de visée à partir des angles. yaw = 0 regarde vers -z.
export function dirFromAngles(yaw, pitch) {
  const cp = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cp, y: Math.sin(pitch), z: -Math.cos(yaw) * cp };
}
export function anglesTo(dx, dy, dz) {
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}
export function eyeHeight(p) { return p.crouch ? PLAYER.crouchEye : PLAYER.eye; }
export function bodyHeight(p) { return p.crouch ? PLAYER.crouchHeight : PLAYER.height; }

function blocked(world, x, z, limit, p) {
  const x0 = Math.floor((x - R) / CELL), x1 = Math.floor((x + R) / CELL);
  const z0 = Math.floor((z - R) / CELL), z1 = Math.floor((z + R) / CELL);
  for (let cz = z0; cz <= z1; cz++)
    for (let cx = x0; cx <= x1; cx++)
      if (world.moveH(cx, cz) > limit) return true;
  if (world.dynWalls.length) {
    const top = p.y + bodyHeight(p);
    for (const w of world.dynWalls) {
      if (w.y1 <= limit || w.y0 >= top) continue;
      const inside = (px, pz) => px + R > w.x0 && px - R < w.x1 && pz + R > w.z0 && pz - R < w.z1;
      // Un joueur déjà pris dans un mur peut en sortir librement.
      if (inside(x, z) && !inside(p.x, p.z)) return true;
    }
  }
  return false;
}

function groundUnder(world, x, z) {
  const x0 = Math.floor((x - R) / CELL), x1 = Math.floor((x + R) / CELL);
  const z0 = Math.floor((z - R) / CELL), z1 = Math.floor((z + R) / CELL);
  let g = 0;
  for (let cz = z0; cz <= z1; cz++)
    for (let cx = x0; cx <= x1; cx++) {
      const h = world.moveH(cx, cz);
      if (h !== Infinity && h > g) g = h;
    }
  return g;
}

function moveAxis(world, p, axis, d, limit) {
  if (Math.abs(d) < 1e-7) return;
  const tx = axis === 0 ? p.x + d : p.x, tz = axis === 1 ? p.z + d : p.z;
  if (!blocked(world, tx, tz, limit, p)) { if (axis === 0) p.x = tx; else p.z = tz; return; }
  // Approche par dichotomie pour venir se coller au mur sans le traverser.
  let lo = 0, hi = d;
  for (let k = 0; k < 5; k++) {
    const m = (lo + hi) / 2;
    const mx = axis === 0 ? p.x + m : p.x, mz = axis === 1 ? p.z + m : p.z;
    if (blocked(world, mx, mz, limit, p)) hi = m; else lo = m;
  }
  if (axis === 0) { p.x += lo; p.vx = 0; } else { p.z += lo; p.vz = 0; }
}

// Fait avancer un corps d'un pas. inp = { fwd, side, jump, crouch, walk, yaw }.
// mods = { speed: multiplicateur, noControl: bool }.
// Retourne { teleported, yaw, landed, moved } pour les sons et la caméra.
export function stepBody(p, inp, dt, world, mods = {}) {
  const out = { teleported: false, yaw: 0, landed: false, moved: 0 };
  p.crouch = !!inp.crouch;
  let max = p.crouch ? PLAYER.crouchSpeed : inp.walk ? PLAYER.walkSpeed : PLAYER.runSpeed;
  max *= mods.speed ?? 1;

  const sy = Math.sin(inp.yaw), cy = Math.cos(inp.yaw);
  let wx = -sy * inp.fwd + cy * inp.side;
  let wz = -cy * inp.fwd - sy * inp.side;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }

  if (!mods.noControl) {
    const acc = p.grounded ? PLAYER.accel : PLAYER.airAccel;
    if (p.grounded || wl > 0.01) {
      let dvx = wx * max - p.vx, dvz = wz * max - p.vz;
      const dl = Math.hypot(dvx, dvz), lim = acc * dt;
      if (dl > lim) { dvx *= lim / dl; dvz *= lim / dl; }
      p.vx += dvx; p.vz += dvz;
    }
  }

  if (inp.jump && p.grounded && !p._jumpLatch) {
    p.vy = PLAYER.jumpVel;
    p.grounded = false;
    p._jumpLatch = true;
  }
  if (!inp.jump) p._jumpLatch = false;

  const x0 = p.x, z0 = p.z;
  const limit = p.y + (p.grounded ? PLAYER.stepHeight : 0.05);
  moveAxis(world, p, 0, p.vx * dt, limit);
  moveAxis(world, p, 1, p.vz * dt, limit);

  let g = groundUnder(world, p.x, p.z);
  if (p.grounded && g > p.y) p.y = g;

  const wasGrounded = p.grounded;
  p.vy -= PLAYER.gravity * dt;
  p.y += p.vy * dt;
  g = groundUnder(world, p.x, p.z);
  if (p.y <= g) {
    if (!wasGrounded && p.vy < -4) out.landed = true;
    p.y = g; p.vy = 0; p.grounded = true;
  } else if (wasGrounded && p.vy <= 0 && p.y - g < 0.5) {
    p.y = g; p.vy = 0; p.grounded = true;   // colle au sol en descendant les marches
  } else {
    p.grounded = false;
  }
  out.moved = Math.hypot(p.x - x0, p.z - z0);

  // Téléporteurs : il faut marcher sur le centre du pad.
  if (world.teleport.size && (p._tpCd || 0) <= 0) {
    const i = world.cellAt(p.x, p.z);
    const tp = world.teleport.get(i);
    if (tp) {
      const c = world.cellCenter(i);
      if (Math.hypot(p.x - c.x, p.z - c.z) < 0.85) {
        const d = world.cellCenter(tp.to);
        p.x = d.x; p.z = d.z; p.y = d.y;
        const sp = Math.hypot(p.vx, p.vz);
        p.vx = -Math.sin(tp.yaw) * sp; p.vz = -Math.cos(tp.yaw) * sp;
        p._tpCd = 1.0;
        out.teleported = true; out.yaw = tp.yaw;
      }
    }
  }
  if (p._tpCd > 0) p._tpCd -= dt;
  return out;
}

// Calcule la destination d'un « Saut » (téléportation courte) sans traverser les murs.
export function blinkTarget(world, p, yaw, range) {
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  const y = p.y + 1.0;
  const hit = world.raycast(p.x, y, p.z, dx, 0, dz, range, true);
  let t = hit ? Math.max(0, hit.t - R - 0.2) : range;
  for (; t > 0; t -= 0.25) {
    const x = p.x + dx * t, z = p.z + dz * t;
    const gy = groundUnder(world, x, z);
    if (gy <= p.y + PLAYER.stepHeight && !blocked(world, x, z, p.y + PLAYER.stepHeight, p)) return { x, y: gy, z };
  }
  return { x: p.x, y: p.y, z: p.z };
}

// Vitesse horizontale normalisée (0 = immobile, 1 = course).
export function speedFrac(p) { return Math.min(1, Math.hypot(p.vx, p.vz) / PLAYER.runSpeed); }
