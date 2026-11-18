// Monde : grille de hauteurs, collisions, lancer de rayons, lignes de vue et navigation (A*).
// Chaque case est un bloc plein de 0 à h ; le sol des cases praticables est le haut de ce bloc.

export const CELL = 2;
export const WALL_H = 6.5;

const HEIGHTS = { '#': WALL_H, O: 2.2, o: 1.1, '=': 1.6, 1: 0.4, 2: 0.8, 3: 1.2 };
const WALKABLE = new Set(['.', 'A', 'B', 'C', 'a', 'd', '~', 'P', 'Q', 'p', 'q', '=', '1', '2', '3']);
const SITES = new Set(['A', 'B', 'C']);
const STEP = 0.45;
const DROP = 2.0;

export class World {
  constructor(mapDef) {
    this.def = mapDef;
    this.rows = mapDef.rows;
    this.H = this.rows.length;
    this.W = this.rows[0].length;
    this.width = this.W * CELL;
    this.depth = this.H * CELL;
    const N = this.W * this.H;
    this.types = new Array(N);
    this.hRay = new Float32Array(N);
    this.hMove = new Float32Array(N);
    this.walk = new Uint8Array(N);
    this.siteOf = new Array(N).fill('');
    this.barrierCells = [];
    this.spawnCells = { a: [], d: [] };
    this.teleport = new Map();
    this.dynWalls = [];
    this.barriersUp = true;

    for (let z = 0; z < this.H; z++) {
      for (let x = 0; x < this.W; x++) {
        const i = z * this.W + x;
        const ch = this.rows[z][x] || '#';
        this.types[i] = ch;
        const h = HEIGHTS[ch] ?? 0;
        this.hRay[i] = h;
        this.hMove[i] = h;
        this.walk[i] = WALKABLE.has(ch) ? 1 : 0;
        if (SITES.has(ch)) this.siteOf[i] = ch;
        if (ch === '~') this.barrierCells.push(i);
        if (ch === 'a' || ch === 'd') this.spawnCells[ch].push(i);
      }
    }
    this.siteNames = [...new Set(this.siteOf.filter(Boolean))].sort();

    for (const tp of mapDef.teleporters || []) {
      const from = this.types.indexOf(tp.from);
      const to = this.types.indexOf(tp.to);
      if (from >= 0 && to >= 0) this.teleport.set(from, { to, yaw: tp.yaw });
    }
    this.setBarriers(true);
    this._initNav();
  }

  // --- utilitaires de cases -------------------------------------------------
  idx(cx, cz) { return (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) ? -1 : cz * this.W + cx; }
  cellCenter(i) { const x = i % this.W, z = (i / this.W) | 0; return { x: (x + 0.5) * CELL, z: (z + 0.5) * CELL, y: this.hMove[i] }; }
  cellAt(x, z) { return this.idx(Math.floor(x / CELL), Math.floor(z / CELL)); }
  // Convertit une coordonnée de case de la définition de carte en position monde.
  fromCell(cx, cz) { const i = this.idx(cx, cz); return { x: (cx + 0.5) * CELL, z: (cz + 0.5) * CELL, y: i >= 0 ? this.floorH(i) : 0 }; }
  floorH(i) { return this.walk[i] ? this.hRay[i] : 0; }
  groundAt(x, z) { const i = this.cellAt(x, z); return i >= 0 ? this.hRay[i] : 0; }
  typeAt(x, z) { const i = this.cellAt(x, z); return i >= 0 ? this.types[i] : '#'; }
  siteAt(x, z) { const i = this.cellAt(x, z); return i >= 0 ? this.siteOf[i] : ''; }

  setBarriers(up) {
    this.barriersUp = up;
    for (const i of this.barrierCells) this.hMove[i] = up ? WALL_H : 0;
  }

  // Hauteur bloquante pour le déplacement (hors grille = infranchissable).
  moveH(cx, cz) {
    if (cx < 0 || cz < 0 || cx >= this.W || cz >= this.H) return Infinity;
    return this.hMove[cz * this.W + cx];
  }

  // --- lancer de rayons -----------------------------------------------------
  // Parcours DDA de la grille en XZ en suivant l'altitude du rayon. Retourne
  // { t, nx, ny, nz, wall } pour le premier impact, ou null.
  raycast(ox, oy, oz, dx, dy, dz, maxDist, useWalls = true) {
    const W = this.W, H = this.H;
    const gx = ox / CELL, gz = oz / CELL;
    let cx = Math.floor(gx), cz = Math.floor(gz);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const adx = Math.abs(dx), adz = Math.abs(dz);
    let tMaxX = adx < 1e-9 ? Infinity : (dx > 0 ? cx + 1 - gx : gx - cx) * CELL / adx;
    let tMaxZ = adz < 1e-9 ? Infinity : (dz > 0 ? cz + 1 - gz : gz - cz) * CELL / adz;
    const tDX = adx < 1e-9 ? Infinity : CELL / adx;
    const tDZ = adz < 1e-9 ? Infinity : CELL / adz;
    let t = 0, axis = -1;
    let best = null;
    for (let iter = 0; iter < 2048; iter++) {
      const h = (cx < 0 || cz < 0 || cx >= W || cz >= H) ? Infinity : this.hRay[cz * W + cx];
      const tExit = Math.min(tMaxX, tMaxZ, maxDist);
      const y0 = oy + dy * t;
      if (y0 < h - 1e-6) {
        best = { t, nx: axis === 0 ? -stepX : 0, ny: axis === -1 ? 1 : 0, nz: axis === 1 ? -stepZ : 0 };
        break;
      }
      const y1 = oy + dy * tExit;
      if (y1 < h && dy < 0) {
        best = { t: Math.max(t, (h - oy) / dy), nx: 0, ny: 1, nz: 0 };
        break;
      }
      if (tExit >= maxDist) break;
      if (tMaxX < tMaxZ) { cx += stepX; t = tMaxX; tMaxX += tDX; axis = 0; }
      else { cz += stepZ; t = tMaxZ; tMaxZ += tDZ; axis = 1; }
    }
    if (useWalls) {
      for (const w of this.dynWalls) {
        const r = rayBox(ox, oy, oz, dx, dy, dz, w);
        if (r && r.t < (best ? best.t : maxDist)) best = { ...r, wall: w };
      }
    }
    return best;
  }

  // Ligne de vue entre deux points : murs, murs d'énergie et fumées.
  los(ax, ay, az, bx, by, bz, smokes) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-4) return true;
    const hit = this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05, true);
    if (hit) return false;
    if (smokes) for (const s of smokes) if (segSphere(ax, ay, az, bx, by, bz, s.x, s.y + 1.2, s.z, s.r * s.k)) return false;
    return true;
  }

  // Point d'impact au sol en visant (pour poser fumées, murs…).
  aimPoint(ox, oy, oz, dx, dy, dz, maxDist) {
    const hit = this.raycast(ox, oy, oz, dx, dy, dz, maxDist, true);
    let t = hit ? hit.t : maxDist;
    let x = ox + dx * t, z = oz + dz * t;
    if (hit) { x -= dx * 0.4; z -= dz * 0.4; }
    const i = this.cellAt(x, z);
    if (i < 0 || !this.walk[i]) {
      // Recule jusqu'à une case praticable.
      for (let k = 0; k < 60; k++) {
        t -= 0.5; if (t <= 0) break;
        x = ox + dx * t; z = oz + dz * t;
        const j = this.cellAt(x, z);
        if (j >= 0 && this.walk[j]) break;
      }
    }
    return { x, y: this.groundAt(x, z), z };
  }

  // --- navigation -----------------------------------------------------------
  _initNav() {
    const N = this.W * this.H;
    this.g = new Float32Array(N);
    this.f = new Float32Array(N);
    this.came = new Int32Array(N);
    this.stamp = new Uint32Array(N);
    this.closed = new Uint32Array(N);
    this.gen = 0;
  }

  // Voisins praticables d'une case (8 directions, sans couper les coins).
  neighbors(i, out) {
    out.length = 0;
    const tp = this.teleport.get(i);
    if (tp) { out.push(tp.to, 0.5); return out; }
    const W = this.W, x = i % W, z = (i / W) | 0;
    const h = this.hRay[i];
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const j = this.idx(x + dx, z + dz);
        if (j < 0 || !this.walk[j]) continue;
        const dh = this.hRay[j] - h;
        if (dh > STEP || dh < -DROP) continue;
        if (dx && dz) {
          const a = this.idx(x + dx, z), b = this.idx(x, z + dz);
          if (!this.walk[a] || !this.walk[b]) continue;
          if (Math.abs(this.hRay[a] - h) > STEP || Math.abs(this.hRay[b] - h) > STEP) continue;
        }
        // Pénalise légèrement les cases collées aux murs pour garder les bots au centre.
        const cost = (dx && dz ? 1.4142 : 1) * CELL * (this.teleport.has(j) ? 1.0 : 1);
        out.push(j, cost);
      }
    }
    return out;
  }

  nearestWalkable(x, z, maxR = 8) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const i0 = this.idx(cx, cz);
    if (i0 >= 0 && this.walk[i0] && !this.teleport.has(i0)) return i0;
    for (let r = 1; r <= maxR; r++) {
      let best = -1, bd = Infinity;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const j = this.idx(cx + dx, cz + dz);
        if (j < 0 || !this.walk[j] || this.teleport.has(j)) continue;
        const c = this.cellCenter(j);
        const d = (c.x - x) ** 2 + (c.z - z) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  // A* sur la grille. Retourne une liste de points lissée [{x,y,z,tp}] ou null.
  findPath(sx, sz, tx, tz) {
    const s = this.nearestWalkable(sx, sz);
    const t = this.nearestWalkable(tx, tz);
    if (s < 0 || t < 0) return null;
    if (s === t) return [{ ...this.cellCenter(t), x: tx, z: tz }];
    const gen = ++this.gen;
    const W = this.W;
    const txc = t % W, tzc = (t / W) | 0;
    const heur = (i) => {
      const dx = Math.abs((i % W) - txc), dz = Math.abs(((i / W) | 0) - tzc);
      return (Math.max(dx, dz) + 0.4142 * Math.min(dx, dz)) * CELL;
    };
    const heap = new MinHeap();
    this.g[s] = 0; this.stamp[s] = gen; this.came[s] = -1;
    heap.push(s, heur(s));
    const nb = [];
    let found = false, iter = 0;
    while (heap.size && iter++ < 20000) {
      const cur = heap.pop();
      if (cur === t) { found = true; break; }
      if (this.closed[cur] === gen) continue;
      this.closed[cur] = gen;
      this.neighbors(cur, nb);
      for (let k = 0; k < nb.length; k += 2) {
        const j = nb[k];
        if (this.closed[j] === gen) continue;
        const ng = this.g[cur] + nb[k + 1];
        if (this.stamp[j] !== gen || ng < this.g[j]) {
          this.stamp[j] = gen; this.g[j] = ng; this.came[j] = cur;
          heap.push(j, ng + heur(j));
        }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let c = t; c !== -1; c = this.came[c]) cells.push(c);
    cells.reverse();
    return this._smooth(cells, tx, tz);
  }

  pathLength(path, x, z) {
    let d = 0, px = x, pz = z;
    for (const p of path) { if (!p.tpArrive) d += Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z; }
    return d;
  }

  _smooth(cells, tx, tz) {
    const pts = cells.map((c, k) => {
      const p = this.cellCenter(c);
      p.cell = c;
      if (k > 0 && this.teleport.get(cells[k - 1])?.to === c) p.tpArrive = true;
      if (this.teleport.has(c)) p.tpEnter = true;
      return p;
    });
    // Le dernier point vise la position exacte demandée si elle est dans la case cible.
    const last = pts[pts.length - 1];
    if (this.cellAt(tx, tz) === last.cell) { last.x = tx; last.z = tz; }
    const out = [];
    let i = 0;
    while (i < pts.length - 1) {
      let j = i + 1;
      while (j + 1 < pts.length && !pts[j].tpEnter && !pts[j + 1].tpArrive && !pts[j].tpArrive && this.walkLine(pts[i], pts[j + 1])) j++;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }

  // Vérifie qu'on peut marcher en ligne droite de a à b (en tenant compte du rayon du joueur).
  walkLine(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return true;
    const nx = -dz / len * 0.45, nz = dx / len * 0.45;
    const steps = Math.ceil(len / 0.5);
    let prevH = this.groundAt(a.x, a.z);
    for (let s = 1; s <= steps; s++) {
      const k = s / steps;
      const x = a.x + dx * k, z = a.z + dz * k;
      const i = this.cellAt(x, z);
      if (i < 0 || !this.walk[i] || this.teleport.has(i)) return false;
      const h = this.hRay[i];
      if (h - prevH > STEP || prevH - h > STEP) return false;
      for (const sgn of [-1, 1]) {
        const j = this.cellAt(x + nx * sgn, z + nz * sgn);
        if (j < 0 || !this.walk[j] || Math.abs(this.hRay[j] - h) > STEP || this.teleport.has(j)) return false;
      }
      prevH = h;
    }
    return true;
  }

  // Répartit n positions d'apparition dans une zone ('a' ou 'd').
  spawnPoints(kind, n) {
    const cells = this.spawnCells[kind].slice();
    if (!cells.length) return [];
    const xs = cells.map(i => i % this.W), zs = cells.map(i => (i / this.W) | 0);
    const midZ = Math.round((Math.min(...zs) + Math.max(...zs)) / 2);
    const row = cells.filter(i => ((i / this.W) | 0) === midZ).sort((a, b) => a - b);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const pts = [];
    for (let k = 0; k < n; k++) {
      const fx = minX + 1.5 + (maxX - minX - 3) * (n === 1 ? 0.5 : k / (n - 1));
      const zOff = (k % 2) ? -1 : 1;
      const cx = Math.round(fx), cz = midZ + (n > 5 ? zOff : 0);
      const i = this.idx(cx, cz);
      const c = this.cellCenter(i >= 0 && this.walk[i] ? i : row[k % row.length]);
      pts.push(c);
    }
    return pts;
  }
}

// --- géométrie ---------------------------------------------------------------
export function rayBox(ox, oy, oz, dx, dy, dz, b) {
  let tmin = -Infinity, tmax = Infinity, axis = -1, sign = 0;
  const o = [ox, oy, oz], d = [dx, dy, dz], mn = [b.x0, b.y0, b.z0], mx = [b.x1, b.y1, b.z1];
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-9) {
      if (o[k] < mn[k] || o[k] > mx[k]) return null;
    } else {
      let t1 = (mn[k] - o[k]) / d[k], t2 = (mx[k] - o[k]) / d[k];
      let s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = k; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  if (tmax < 0) return null;
  const t = tmin < 0 ? 0 : tmin;
  return { t, nx: axis === 0 ? sign : 0, ny: axis === 1 ? sign : 0, nz: axis === 2 ? sign : 0 };
}

export function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const lx = ox - cx, ly = oy - cy, lz = oz - cz;
  const b = lx * dx + ly * dy + lz * dz;
  const c = lx * lx + ly * ly + lz * lz - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t = -b - s;
  if (t >= 0) return t;
  return -b + s >= 0 ? 0 : null;
}

export function segSphere(ax, ay, az, bx, by, bz, cx, cy, cz, r) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const L2 = dx * dx + dy * dy + dz * dz;
  let t = L2 > 0 ? ((cx - ax) * dx + (cy - ay) * dy + (cz - az) * dz) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  const px = ax + dx * t - cx, py = ay + dy * t - cy, pz = az + dz * t - cz;
  return px * px + py * py + pz * pz < r * r;
}

class MinHeap {
  constructor() { this.ids = []; this.keys = []; }
  get size() { return this.ids.length; }
  push(id, key) {
    const ids = this.ids, keys = this.keys;
    let i = ids.length; ids.push(id); keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      ids[i] = ids[p]; keys[i] = keys[p]; i = p;
    }
    ids[i] = id; keys[i] = key;
  }
  pop() {
    const ids = this.ids, keys = this.keys;
    const top = ids[0];
    const lastId = ids.pop(), lastKey = keys.pop();
    if (ids.length) {
      let i = 0; const n = ids.length;
      while (true) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= lastKey) break;
        ids[i] = ids[c]; keys[i] = keys[c]; i = c;
      }
      ids[i] = lastId; keys[i] = lastKey;
    }
    return top;
  }
}
