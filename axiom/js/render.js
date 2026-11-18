// Rendu 3D (Three.js) : carte, personnages, arme en vue subjective, effets.
// Le rendu ne contient aucune logique de jeu : il lit un « état de vue » à chaque image.
import * as THREE from '../vendor/three.module.min.js';
import { CELL } from './world.js';
import * as TX from './textures.js';
import { AGENTS, WEAPONS } from './config.js';

export const ALLY_COLOR = 0x3fe0c8;
export const ENEMY_COLOR = 0xff5468;

const tmpV = new THREE.Vector3();

export class Renderer {
  constructor(canvas, world, settings) {
    this.world = world;
    this.theme = world.def.theme;
    this.settings = settings;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality !== 'low', powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = settings.quality !== 'low';
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(new THREE.Color(this.theme.fog), this.theme.fogDensity);
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 420);
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(54, 1, 0.01, 10);
    this.localTeam = 0;
    this.chars = new Map();
    this.fxObjs = new Map();
    this.time = 0;
    this.shake = 0;
    this._sprite = TX.softSprite();
    this._smokeTex = TX.smokeSprite();
    this._lights();
    this._sky();
    this._buildMap();
    this._initPools();
    this._initViewmodel();
    this._initSpike();
    this.resize();
  }

  setLocalTeam(team) {
    if (team === this.localTeam) return;
    this.localTeam = team;
    for (const c of this.chars.values()) c.dirtyTeam = true;
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const scale = this.settings.quality === 'low' ? 0.75 : this.settings.quality === 'high' ? Math.min(window.devicePixelRatio, 2) : Math.min(window.devicePixelRatio, 1.25);
    this.renderer.setPixelRatio(scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.vmCamera.aspect = w / h;
    this.setFov(this.settings.fov, 1);
  }

  // FOV horizontal (comme dans les FPS compétitifs) → FOV vertical pour Three.js.
  setFov(hfov, zoom) {
    const aspect = this.camera.aspect || 16 / 9;
    const h = (hfov * Math.PI) / 180;
    const v = 2 * Math.atan(Math.tan(h / 2) / aspect / zoom);
    const deg = (v * 180) / Math.PI;
    if (Math.abs(this.camera.fov - deg) > 0.01) { this.camera.fov = deg; this.camera.updateProjectionMatrix(); }
    this.vmCamera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------------------
  _lights() {
    const th = this.theme;
    this.hemi = new THREE.HemisphereLight(0xdfeaff, new THREE.Color(th.floor).multiplyScalar(0.6), 1.15);
    this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(new THREE.Color(th.sun), 2.4);
    const d = new THREE.Vector3(...th.sunDir).normalize();
    const cx = this.world.width / 2, cz = this.world.depth / 2;
    sun.position.set(cx + d.x * 80, d.y * 80, cz + d.z * 80);
    sun.target.position.set(cx, 0, cz);
    sun.castShadow = true;
    const half = Math.max(this.world.width, this.world.depth) * 0.62;
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 220 });
    const ms = this.settings.quality === 'high' ? 4096 : 2048;
    sun.shadow.mapSize.set(ms, ms);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    this.scene.add(sun, sun.target);
    this.flashLight = new THREE.PointLight(0xffd29a, 0, 9, 2);
    this.scene.add(this.flashLight);
  }

  _sky() {
    const [top, horizon] = this.theme.sky;
    const geo = new THREE.SphereGeometry(380, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(horizon) }, bottom: { value: new THREE.Color(top) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.15,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, h),1.0); }',
    });
    this.skyMesh = new THREE.Mesh(geo, mat);
    this.skyMesh.position.set(this.world.width / 2, 0, this.world.depth / 2);
    this.scene.add(this.skyMesh);
  }

  // ---------------------------------------------------------------------------
  // Carte : les cases identiques sont fusionnées en grands rectangles, puis toutes les
  // boîtes d'un même matériau forment une seule géométrie (très peu d'appels de dessin).
  _buildMap() {
    const w = this.world, th = this.theme;
    const mats = {
      wall: new THREE.MeshStandardMaterial({ map: TX.wallTexture(th.wall, th.style), roughness: 0.92, vertexColors: true }),
      crate: new THREE.MeshStandardMaterial({ map: TX.crateTexture(th.crate), roughness: 0.8, vertexColors: true }),
      container: new THREE.MeshStandardMaterial({ map: TX.containerTexture(th.crateBig), roughness: 0.55, metalness: 0.35, vertexColors: true }),
      stone: new THREE.MeshStandardMaterial({ map: TX.stoneTexture(th.wallDark), roughness: 0.9, vertexColors: true }),
    };
    const groups = { wall: [], crate: [], container: [], stone: [] };
    const keyOf = (ch) => ch === '#' ? 'wall' : ch === 'o' ? 'crate' : ch === 'O' ? 'container' : (ch === '=' || ch === '1' || ch === '2' || ch === '3') ? 'stone' : null;
    const rects = greedyRects(w, (i) => { const k = keyOf(w.types[i]); return k ? `${k}:${w.hRay[i]}` : null; });
    for (const r of rects) {
      const [k, hs] = r.key.split(':');
      const h = +hs;
      const ao = k === 'wall' ? 0.55 : 0.7;
      addBox(groups[k], r.x0 * CELL, 0, r.z0 * CELL, (r.x1 + 1) * CELL, h, (r.z1 + 1) * CELL, k === 'wall' ? 4 : 2, ao);
    }
    for (const [k, arr] of Object.entries(groups)) {
      if (!arr.length) continue;
      const mesh = new THREE.Mesh(buildGeometry(arr), mats[k]);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.scene.add(mesh);
    }

    // Sol
    const floorTex = TX.floorTexture(th.floor, th.floor2, th.style);
    floorTex.repeat.set(w.width / 4, w.depth / 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w.width, w.depth), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(w.width / 2, 0, w.depth / 2);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Zones de pose, zones d'apparition, lettres de site.
    const zoneGeo = { site: [], spawnA: [], spawnD: [] };
    const zrects = greedyRects(w, (i) => {
      const t = w.types[i];
      if (w.siteOf[i]) return 'site';
      if (t === 'a') return 'spawnA';
      if (t === 'd') return 'spawnD';
      return null;
    });
    for (const r of zrects) addQuad(zoneGeo[r.key], r.x0 * CELL, 0.012, r.z0 * CELL, (r.x1 + 1) * CELL, (r.z1 + 1) * CELL);
    const zoneMat = (c, o) => new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: o, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const zm = { site: zoneMat(th.accent, 0.13), spawnA: zoneMat(0xff6a5c, 0.07), spawnD: zoneMat(0x5cc8ff, 0.07) };
    for (const [k, arr] of Object.entries(zoneGeo)) if (arr.length) { const m = new THREE.Mesh(buildGeometry(arr), zm[k]); m.receiveShadow = true; this.scene.add(m); }
    for (const s of w.siteNames) {
      let x = 0, z = 0, n = 0;
      w.siteOf.forEach((v, i) => { if (v === s) { const c = w.cellCenter(i); x += c.x; z += c.z; n++; } });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: TX.siteLetterTexture(s, th.accent), transparent: true, depthWrite: false, fog: true }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x / n, 0.02, z / n + 3);
      this.scene.add(m);
    }

    // Barrières de la phase d'achat
    const bar = [];
    const brects = greedyRects(w, (i) => (w.types[i] === '~' ? 'b' : null));
    for (const r of brects) addBox(bar, r.x0 * CELL + 0.2, 0, r.z0 * CELL + 0.2, (r.x1 + 1) * CELL - 0.2, 5.5, (r.z1 + 1) * CELL - 0.2, 2, 1);
    this.barrierMat = new THREE.MeshBasicMaterial({ color: 0x7af0d0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    this.barriers = new THREE.Mesh(buildGeometry(bar), this.barrierMat);
    this.scene.add(this.barriers);

    // Téléporteurs
    this.tpRings = [];
    for (const [from, tp] of w.teleport) {
      for (const [cell, col] of [[from, 0x5cf2ff], [tp.to, 0xffb347]]) {
        const c = w.cellCenter(cell);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(c.x, c.y + 0.03, c.z);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 3, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
        beam.position.set(c.x, c.y + 1.5, c.z);
        this.scene.add(ring, beam);
        this.tpRings.push(ring, beam);
      }
    }
  }

  setBarriers(up) { this.barriers.visible = up; }

  // ---------------------------------------------------------------------------
  _initPools() {
    // Traçantes : un seul LineSegments dynamique.
    this.tracerMax = 96;
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.tracerMax * 6), 3));
    tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.tracerMax * 6), 3));
    this.tracerLines = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tracerLines.frustumCulled = false;
    this.scene.add(this.tracerLines);
    this.tracers = [];
    this.tracerIdx = 0;

    // Étincelles / particules
    this.sparkMat = new THREE.SpriteMaterial({ map: this._sprite, color: 0xffd27a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    this.sparks = [];
    for (let i = 0; i < 64; i++) {
      const s = new THREE.Sprite(this.sparkMat.clone());
      s.visible = false; this.scene.add(s);
      this.sparks.push({ s, life: 0, max: 0, vx: 0, vy: 0, vz: 0, grow: 0 });
    }
    this.sparkIdx = 0;

    // Impacts de balles
    const decalTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 32;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(10,10,10,0.95)'); gr.addColorStop(0.45, 'rgba(25,25,25,0.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      return new THREE.CanvasTexture(c);
    })();
    const dm = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const dg = new THREE.PlaneGeometry(0.14, 0.14);
    this.decals = [];
    for (let i = 0; i < 80; i++) { const m = new THREE.Mesh(dg, dm); m.visible = false; this.scene.add(m); this.decals.push(m); }
    this.decalIdx = 0;

    // Anneaux d'impulsion, éclats de flash
    this.rings = [];
    this.flashes = [];
  }

  addTracer(ax, ay, az, bx, by, bz, color = 0xffe3a0, life = 0.07) {
    const i = this.tracerIdx++ % this.tracerMax;
    this.tracers[i] = { ax, ay, az, bx, by, bz, c: new THREE.Color(color), life, max: life };
  }

  addSparks(x, y, z, color = 0xffd27a, n = 5, speed = 3, size = 0.12) {
    for (let k = 0; k < n; k++) {
      const p = this.sparks[this.sparkIdx++ % this.sparks.length];
      p.s.visible = true; p.s.position.set(x, y, z);
      p.s.material.color.set(color); p.s.material.opacity = 1;
      p.s.scale.setScalar(size);
      p.vx = (Math.random() - 0.5) * speed; p.vy = Math.random() * speed * 0.8; p.vz = (Math.random() - 0.5) * speed;
      p.life = p.max = 0.18 + Math.random() * 0.15; p.grow = 0;
    }
  }

  addPuff(x, y, z, color, size, life, rise = 0.4) {
    const p = this.sparks[this.sparkIdx++ % this.sparks.length];
    p.s.visible = true; p.s.position.set(x, y, z);
    p.s.material.color.set(color); p.s.material.opacity = 0.9;
    p.s.scale.setScalar(size * 0.3);
    p.vx = 0; p.vy = rise; p.vz = 0; p.life = p.max = life; p.grow = size;
  }

  addDecal(x, y, z, nx, ny, nz) {
    const m = this.decals[this.decalIdx++ % this.decals.length];
    m.visible = true;
    m.position.set(x + nx * 0.01, y + ny * 0.01, z + nz * 0.01);
    m.lookAt(x + nx, y + ny, z + nz);
  }

  addImpact(x, y, z, n, hitPlayer) {
    if (hitPlayer) this.addSparks(x, y, z, 0xff5468, 6, 2.5, 0.14);
    else {
      this.addSparks(x, y, z, 0xffd9a0, 4, 3, 0.09);
      this.addPuff(x, y, z, 0xbfae98, 0.6, 0.4, 0.3);
      if (n) this.addDecal(x, y, z, n.nx, n.ny, n.nz);
    }
  }

  addRing(x, y, z, r, color, life = 0.8) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.15, z);
    this.scene.add(m);
    this.rings.push({ m, r, life, max: life });
  }

  addFlashPop(x, y, z) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._sprite, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.position.set(x, y, z); s.scale.setScalar(0.5);
    this.scene.add(s);
    this.flashes.push({ s, life: 0.35, max: 0.35, size: 7 });
  }

  addExplosion(x, y, z) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._sprite, color: 0xffa25c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.position.set(x, y + 1, z); s.scale.setScalar(1);
    this.scene.add(s);
    this.flashes.push({ s, life: 1.2, max: 1.2, size: 34 });
    this.addRing(x, y, z, 15, 0xffb066, 1.0);
    this.muzzleLight(x, y + 2, z, 1.2, 0xffa060, 60, 40);
    this.shake = Math.max(this.shake, 0.6);
  }

  muzzleLight(x, y, z, dur = 0.05, color = 0xffd29a, power = 6, dist = 9) {
    const L = this.flashLight;
    L.position.set(x, y, z); L.color.set(color); L.distance = dist;
    L.intensity = power; this._lightT = dur; this._lightMax = dur; this._lightPower = power;
  }

  // ---------------------------------------------------------------------------
  // Personnages
  _char(p) {
    let c = this.chars.get(p.id);
    if (!c) { c = new CharModel(this, p); this.chars.set(p.id, c); }
    return c;
  }

  removeMissing(ids) {
    for (const [id, c] of this.chars) if (!ids.has(id)) { c.dispose(); this.chars.delete(id); }
  }

  // ---------------------------------------------------------------------------
  // Spike
  _initSpike() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.34, 6), new THREE.MeshStandardMaterial({ color: 0x2a2d35, roughness: 0.45, metalness: 0.6 }));
    body.position.y = 0.17; body.castShadow = true;
    this.spikeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 12), new THREE.MeshBasicMaterial({ color: 0xff3b5c }));
    this.spikeCore.position.y = 0.21;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 24), new THREE.MeshBasicMaterial({ color: 0xff7a8c }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.3;
    g.add(body, this.spikeCore, ring);
    this.spikeHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._sprite, color: 0xff3355, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.spikeHalo.scale.setScalar(1.6); this.spikeHalo.position.y = 0.3;
    g.add(this.spikeHalo);
    this.spike = g;
    this.scene.add(g);
  }

  // ---------------------------------------------------------------------------
  // Arme en vue subjective
  _initViewmodel() {
    const vs = this.vmScene;
    vs.add(new THREE.HemisphereLight(0xffffff, 0x404050, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(0.5, 1, 0.6); vs.add(d);
    this.vm = new THREE.Group();
    this.vmCamera.add(this.vm);
    vs.add(this.vmCamera);
    this.vmState = { weapon: null, agent: null, kick: 0, kickY: 0, reload: 0, equip: 0, swing: 0, cast: 0, bobT: 0, swayX: 0, swayY: 0, muzzle: 0 };
    this.muzzleSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._sprite, color: 0xffcf7a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.muzzleSprite.visible = false;
  }

  setViewmodel(weaponId, agentId) {
    const st = this.vmState;
    if (st.weapon === weaponId && st.agent === agentId) return;
    st.weapon = weaponId; st.agent = agentId;
    while (this.vm.children.length) this.vm.remove(this.vm.children[0]);
    if (!weaponId) return;
    const color = AGENTS[agentId]?.color || '#888888';
    const built = buildWeaponModel(weaponId, color, true);
    this.vm.add(built.group);
    this.vmMuzzle = built.muzzle;
    this.vmMuzzle.add(this.muzzleSprite);
    st.equip = 1;
  }

  vmKick(amount) { this.vmState.kick = Math.min(1, this.vmState.kick + amount); this.vmState.muzzle = 0.05; }
  vmSwing() { this.vmState.swing = 1; }
  vmCast() { this.vmState.cast = 1; }

  // ---------------------------------------------------------------------------
  // Mise à jour d'une image. view = état lisible du jeu, cam = pose de la caméra.
  update(view, cam, dt) {
    this.time += dt;
    const now = view.time;

    // Caméra
    let sx = 0, sy = 0;
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 1.5); sx = (Math.random() - 0.5) * this.shake * 0.08; sy = (Math.random() - 0.5) * this.shake * 0.08; }
    this.camera.position.set(cam.x, cam.y, cam.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(cam.pitch + sy, cam.yaw + sx, 0);
    this.setFov(this.settings.fov, cam.zoom || 1);

    // Personnages
    const ids = new Set();
    for (const p of view.players) {
      ids.add(p.id);
      const c = this._char(p);
      c.update(p, view, dt, p.id === view.firstPersonId);
    }
    this.removeMissing(ids);

    // Spike
    const sp = view.spike;
    const carrier = sp.state === 'carried' ? view.players.find((q) => q.id === sp.carrier) : null;
    if (sp.state === 'dropped' || sp.state === 'planted' || sp.state === 'defused') {
      this.spike.visible = true;
      this.spike.position.set(sp.x, sp.y, sp.z);
      this.spike.rotation.set(0, 0, 0);
      const t = sp.state === 'planted' ? (view.beepPulse || 0) : 0.4 + 0.3 * Math.sin(this.time * 3);
      this.spikeCore.material.color.setHSL(sp.state === 'defused' ? 0.5 : 0.97, 1, 0.35 + t * 0.4);
      this.spikeHalo.material.opacity = sp.state === 'defused' ? 0.2 : 0.25 + t * 0.75;
      this.spikeHalo.scale.setScalar(1.2 + t * 1.5);
    } else if (carrier && carrier.alive && carrier.id !== view.firstPersonId && this.chars.get(carrier.id)) {
      const c = this.chars.get(carrier.id);
      this.spike.visible = true;
      c.root.updateMatrixWorld();
      tmpV.set(0, 1.08, 0.2).applyMatrix4(c.root.matrixWorld);
      this.spike.position.copy(tmpV);
      this.spike.rotation.set(Math.PI / 2, c.root.rotation.y, 0);
      this.spikeHalo.material.opacity = 0.2;
      this.spikeHalo.scale.setScalar(0.8);
    } else this.spike.visible = false;

    this._updateEffects(view, now, dt);
    this._updateDrops(view);
    this._updateFx(dt);
    this._updateViewmodel(cam, dt);

    for (const r of this.tpRings) if (r.geometry.type === 'RingGeometry') r.rotation.z += dt * 1.2;
  }

  _updateFx(dt) {
    // Traçantes
    const pos = this.tracerLines.geometry.attributes.position, col = this.tracerLines.geometry.attributes.color;
    for (let i = 0; i < this.tracerMax; i++) {
      const t = this.tracers[i];
      if (t && t.life > 0) {
        t.life -= dt;
        const k = Math.max(0, t.life / t.max);
        pos.setXYZ(i * 2, t.ax, t.ay, t.az); pos.setXYZ(i * 2 + 1, t.bx, t.by, t.bz);
        col.setXYZ(i * 2, t.c.r * k * 0.3, t.c.g * k * 0.3, t.c.b * k * 0.3);
        col.setXYZ(i * 2 + 1, t.c.r * k, t.c.g * k, t.c.b * k);
      } else { pos.setXYZ(i * 2, 0, -100, 0); pos.setXYZ(i * 2 + 1, 0, -100, 0); }
    }
    pos.needsUpdate = true; col.needsUpdate = true;
    // Étincelles et bouffées
    for (const p of this.sparks) {
      if (!p.s.visible) continue;
      p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; continue; }
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      if (!p.grow) p.vy -= 9 * dt;
      const k = p.life / p.max;
      p.s.material.opacity = k * (p.grow ? 0.55 : 1);
      if (p.grow) p.s.scale.setScalar(p.grow * (1.2 - k * 0.9));
    }
    // Anneaux
    this.rings = this.rings.filter((r) => {
      r.life -= dt;
      const k = 1 - r.life / r.max;
      r.m.scale.setScalar(0.5 + r.r * k);
      r.m.material.opacity = Math.max(0, 0.9 * (1 - k));
      if (r.life <= 0) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); return false; }
      return true;
    });
    this.flashes = this.flashes.filter((f) => {
      f.life -= dt;
      const k = 1 - f.life / f.max;
      f.s.scale.setScalar(f.size * Math.sin(Math.min(1, k * 2.2) * Math.PI / 2));
      f.s.material.opacity = Math.max(0, 1 - k);
      if (f.life <= 0) { this.scene.remove(f.s); f.s.material.dispose(); return false; }
      return true;
    });
    if (this._lightT > 0) {
      this._lightT -= dt;
      this.flashLight.intensity = Math.max(0, this._lightPower * (this._lightT / this._lightMax));
    } else this.flashLight.intensity = 0;
  }

  // Effets persistants (fumées, feux, murs…) synchronisés depuis l'état de jeu.
  _updateEffects(view, now, dt) {
    const seen = new Set();
    for (const e of view.effects) {
      seen.add(e.id);
      let o = this.fxObjs.get(e.id);
      if (!o) { o = this._makeEffect(e); if (!o) continue; this.fxObjs.set(e.id, o); this.scene.add(o.group); }
      o.update(e, now, dt, view);
    }
    for (const q of view.projectiles) {
      const id = 'pj' + q.id;
      seen.add(id);
      let o = this.fxObjs.get(id);
      if (!o) {
        const color = new THREE.Color(AGENTS[q.agent]?.color || (q.kind === 'orb' ? '#d8d8ff' : '#ffffff'));
        const g = new THREE.Group();
        const m = new THREE.Mesh(new THREE.SphereGeometry(q.kind === 'orb' ? 0.16 : 0.09, 10, 8), new THREE.MeshBasicMaterial({ color }));
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._sprite, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        halo.scale.setScalar(q.kind === 'orb' ? 1.1 : 0.6);
        g.add(m, halo);
        o = { group: g, target: new THREE.Vector3(q.x, q.y, q.z), update: (qq) => { o.target.set(qq.x, qq.y, qq.z); }, dispose: () => { m.geometry.dispose(); m.material.dispose(); halo.material.dispose(); } };
        g.position.set(q.x, q.y, q.z);
        this.fxObjs.set(id, o); this.scene.add(g);
      }
      o.update(q);
      o.group.position.lerp(o.target, Math.min(1, dt * 20));
    }
    for (const [id, o] of this.fxObjs) {
      if (!seen.has(id)) { this.scene.remove(o.group); o.dispose && o.dispose(); this.fxObjs.delete(id); }
    }
  }

  _makeEffect(e) {
    const g = new THREE.Group();
    g.position.set(e.x ?? 0, e.y ?? 0, e.z ?? 0);
    const disposables = [];
    const track = (o) => { disposables.push(o); return o; };
    const dispose = () => disposables.forEach((o) => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); });
    const agentColor = new THREE.Color(AGENTS[e.agent]?.color || e.color || '#a0a8ff');

    if (e.type === 'smoke') {
      const tint = e.team === this.localTeam ? new THREE.Color(0xb9c7d9) : new THREE.Color(0xd9c0c4);
      const shell = track(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({ color: tint, roughness: 1, transparent: true, opacity: 0.96, side: THREE.DoubleSide })));
      shell.position.y = 1.2;
      g.add(shell);
      const puffs = [];
      for (let i = 0; i < 14; i++) {
        const s = track(new THREE.Sprite(new THREE.SpriteMaterial({ map: this._smokeTex, color: tint, transparent: true, depthWrite: false, opacity: 0.8 })));
        const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2;
        s.userData = { dir: new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b) * 0.7 + 0.2, Math.sin(a) * Math.cos(b)), ph: Math.random() * 6 };
        puffs.push(s); g.add(s);
      }
      return {
        group: g, dispose,
        update: (ee) => {
          const k = Math.max(0.001, ee.k), r = ee.r * k;
          shell.scale.set(r * 0.92, r * 0.78, r * 0.92);
          for (const s of puffs) {
            const ph = s.userData.ph + this.time * 0.25;
            s.position.copy(s.userData.dir).multiplyScalar(r * (0.72 + Math.sin(ph) * 0.05)); s.position.y += 1.2;
            s.scale.setScalar(r * 0.95);
            s.material.rotation = ph * 0.3;
            s.material.opacity = 0.75 * k;
          }
        },
      };
    }
    if (e.type === 'fire') {
      const big = e.big;
      const baseColor = big ? new THREE.Color(0x9f6bff) : agentColor.clone().lerp(new THREE.Color(0xff7a2a), 0.6);
      const disc = track(new THREE.Mesh(new THREE.CircleGeometry(e.r, 40), new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending })));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.04;
      g.add(disc);
      const flames = [];
      const n = big ? 30 : 18;
      for (let i = 0; i < n; i++) {
        const s = track(new THREE.Sprite(new THREE.SpriteMaterial({ map: this._sprite, color: baseColor, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
        const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * e.r * 0.92;
        s.userData = { x: Math.cos(a) * rr, z: Math.sin(a) * rr, ph: Math.random() };
        flames.push(s); g.add(s);
      }
      return {
        group: g, dispose,
        update: (ee, now) => {
          const fade = Math.min(1, (ee.until - now) / 0.6);
          disc.material.opacity = 0.3 * fade + Math.sin(this.time * 9) * 0.03;
          for (const s of flames) {
            const t = (s.userData.ph + this.time * (big ? 1.1 : 0.8)) % 1;
            s.position.set(s.userData.x, t * (big ? 2.6 : 1.5), s.userData.z);
            s.scale.setScalar((big ? 1.6 : 1.1) * (1 - t * 0.6));
            s.material.opacity = (1 - t) * 0.85 * fade;
          }
        },
      };
    }
    if (e.type === 'slow' || e.type === 'stim') {
      const color = e.type === 'slow' ? new THREE.Color(0x8fdcff) : new THREE.Color(0x8dff9e);
      const disc = track(new THREE.Mesh(new THREE.CircleGeometry(e.r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, depthWrite: false })));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.04;
      const ring = track(new THREE.Mesh(new THREE.RingGeometry(e.r - 0.12, e.r, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
      g.add(disc, ring);
      const bits = [];
      for (let i = 0; i < 16; i++) {
        const s = track(new THREE.Sprite(new THREE.SpriteMaterial({ map: this._sprite, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
        const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * e.r;
        s.userData = { x: Math.cos(a) * rr, z: Math.sin(a) * rr, ph: Math.random() };
        s.scale.setScalar(0.25); bits.push(s); g.add(s);
      }
      return {
        group: g, dispose,
        update: (ee, now) => {
          const fade = Math.min(1, (ee.until - now) / 0.6);
          disc.material.opacity = 0.2 * fade; ring.material.opacity = 0.7 * fade;
          for (const s of bits) { const t = (s.userData.ph + this.time * 0.35) % 1; s.position.set(s.userData.x, t * 1.6, s.userData.z); s.material.opacity = (1 - t) * fade; }
        },
      };
    }
    if (e.type === 'wall') {
      g.position.set(0, 0, 0);
      const w = e.x1 - e.x0, h = e.y1 - e.y0, d = e.z1 - e.z0;
      const geo = new THREE.BoxGeometry(w, h, d);
      const box = track(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: agentColor, emissive: agentColor, emissiveIntensity: 0.35, transparent: true, opacity: 0.55, roughness: 0.2, metalness: 0.1 })));
      box.position.set((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2, (e.z0 + e.z1) / 2);
      box.castShadow = true;
      const edges = track(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: agentColor })));
      edges.position.copy(box.position);
      g.add(box, edges);
      return {
        group: g, dispose,
        update: (ee, now) => {
          const grow = Math.min(1, (now - ee.t0) / 0.5);
          box.scale.y = edges.scale.y = Math.max(0.01, grow);
          box.position.y = edges.position.y = ee.y0 + h * grow / 2;
          box.material.opacity = 0.45 + 0.1 * Math.sin(this.time * 4);
        },
      };
    }
    if (e.type === 'trap') {
      g.position.set(0, 0, 0);
      const len = Math.hypot(e.bx - e.ax, e.bz - e.az);
      const color = e.team === this.localTeam ? agentColor : new THREE.Color(0xff5468);
      const wire = track(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })));
      wire.position.set((e.ax + e.bx) / 2, e.y, (e.az + e.bz) / 2);
      wire.rotation.z = Math.PI / 2;
      wire.rotation.y = -Math.atan2(e.bz - e.az, e.bx - e.ax);
      const ends = [];
      for (const [x, z] of [[e.ax, e.az], [e.bx, e.bz]]) {
        const s = track(new THREE.Sprite(new THREE.SpriteMaterial({ map: this._sprite, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
        s.position.set(x, e.y, z); s.scale.setScalar(0.35); ends.push(s); g.add(s);
      }
      g.add(wire);
      return {
        group: g, dispose,
        update: (ee, now, dt2, view) => {
          // L'ennemi ne voit le fil qu'en s'en approchant.
          let vis = ee.team === this.localTeam;
          if (!vis && view.camPos) vis = Math.hypot(view.camPos.x - wire.position.x, view.camPos.z - wire.position.z) < 6;
          g.visible = vis;
          wire.material.opacity = 0.55 + 0.35 * Math.sin(this.time * 6);
        },
      };
    }
    return null;
  }

  _updateDrops(view) {
    if (!this.dropObjs) this.dropObjs = new Map();
    const seen = new Set();
    for (const d of view.drops) {
      seen.add(d.id);
      let o = this.dropObjs.get(d.id);
      if (!o) {
        const built = buildWeaponModel(d.w.id, '#9aa4b2', false);
        o = built.group;
        o.scale.setScalar(1.6);
        o.rotation.set(0, Math.random() * Math.PI * 2, Math.PI / 2);
        o.position.set(d.x, d.y + 0.12, d.z);
        o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._sprite, color: 0xfff1b8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35 }));
        glow.scale.setScalar(0.6);
        o.add(glow);
        this.scene.add(o);
        this.dropObjs.set(d.id, o);
      }
    }
    for (const [id, o] of this.dropObjs) if (!seen.has(id)) { this.scene.remove(o); this.dropObjs.delete(id); }
  }

  _updateViewmodel(cam, dt) {
    const st = this.vmState;
    this.vm.visible = !!cam.viewmodel && !!st.weapon;
    if (!this.vm.visible) return;
    const speed = cam.speed || 0;
    st.bobT += dt * (4 + speed * 7);
    const bob = speed * (cam.grounded ? 1 : 0.2);
    st.kick *= Math.exp(-dt * 14);
    st.reload = cam.reloading ? Math.min(1, st.reload + dt * 5) : Math.max(0, st.reload - dt * 5);
    st.equip = Math.max(0, st.equip - dt * 3.2);
    st.swing = Math.max(0, st.swing - dt * 4);
    st.cast = Math.max(0, st.cast - dt * 3);
    st.swayX += ((cam.mouseDX || 0) * -0.0006 - st.swayX) * Math.min(1, dt * 10);
    st.swayY += ((cam.mouseDY || 0) * 0.0006 - st.swayY) * Math.min(1, dt * 10);
    const ads = cam.ads ? 1 : 0;
    st.ads = (st.ads || 0) + (ads - (st.ads || 0)) * Math.min(1, dt * 14);
    const melee = WEAPONS[st.weapon]?.melee;
    const bx = 0.15 * (1 - st.ads), by = -0.155 + 0.06 * st.ads, bz = -0.44 + 0.06 * st.ads;
    this.vm.position.set(
      bx + Math.sin(st.bobT) * 0.012 * bob + st.swayX,
      by + Math.abs(Math.cos(st.bobT)) * 0.012 * bob - st.reload * 0.12 - st.equip * 0.3 + st.swayY - (cam.crouch ? 0.01 : 0),
      bz + st.kick * 0.07 - st.cast * 0.05,
    );
    // Légère rotation vers le centre de l'écran : on voit le profil de l'arme, pas seulement sa crosse.
    const yawIn = 0.14 * (1 - st.ads);
    this.vm.rotation.set(0.03 + st.kick * 0.12 + st.reload * 0.5 - st.equip * 0.6 + st.cast * -0.3, yawIn + st.swayX * 2 + (melee ? st.swing * -1.4 : 0), -0.04 * (1 - st.ads) + st.reload * 0.35 + (melee ? st.swing * 0.8 : 0));
    st.muzzle -= dt;
    this.muzzleSprite.visible = st.muzzle > 0;
    if (st.muzzle > 0) { this.muzzleSprite.scale.setScalar(0.14 + Math.random() * 0.1); this.muzzleSprite.material.rotation = Math.random() * 6; }
  }

  render() {
    const r = this.renderer;
    r.autoClear = true;
    r.render(this.scene, this.camera);
    if (this.vm.visible) {
      r.autoClear = false;
      r.clearDepth();
      r.render(this.vmScene, this.vmCamera);
    }
  }

  // Projette un point du monde à l'écran (pour les indicateurs du HUD).
  project(x, y, z) {
    tmpV.set(x, y, z).project(this.camera);
    return { x: (tmpV.x + 1) / 2 * window.innerWidth, y: (1 - tmpV.y) / 2 * window.innerHeight, behind: tmpV.z > 1 };
  }

  dispose() {
    this.renderer.dispose();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); } });
  }
}

// ---------------------------------------------------------------------------
// Modèle de personnage : silhouette lisible, couleurs d'agent, liseré allié/ennemi.
const GEO = {};
function geo(name, make) { return GEO[name] || (GEO[name] = make()); }

class CharModel {
  constructor(r, p) {
    this.r = r;
    this.id = p.id;
    this.agent = p.agent;
    this.dirtyTeam = true;
    const ag = AGENTS[p.agent];
    const root = this.root = new THREE.Group();
    const suit = new THREE.MeshStandardMaterial({ color: 0x2b303b, roughness: 0.7 });
    const accent = new THREE.MeshStandardMaterial({ color: ag.color, roughness: 0.45, metalness: 0.2 });
    this.teamMat = new THREE.MeshStandardMaterial({ color: ALLY_COLOR, emissive: ALLY_COLOR, emissiveIntensity: 1.2 });
    const skin = new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.4, metalness: 0.4 });
    this.mats = [suit, accent, this.teamMat, skin];

    const box = (w, h, d) => geo(`b${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
    const legGeo = geo('leg', () => { const g = new THREE.BoxGeometry(0.17, 0.84, 0.2); g.translate(0, -0.42, 0); return g; });
    const armGeo = geo('arm', () => { const g = new THREE.BoxGeometry(0.12, 0.55, 0.12); g.translate(0, -0.27, 0); return g; });

    this.hips = new THREE.Group(); this.hips.position.y = 0.86; root.add(this.hips);
    this.legL = new THREE.Mesh(legGeo, suit); this.legL.position.x = -0.11;
    this.legR = new THREE.Mesh(legGeo, suit); this.legR.position.x = 0.11;
    this.hips.add(this.legL, this.legR);
    this.upper = new THREE.Group(); this.upper.position.y = 0.86; root.add(this.upper);
    const torso = new THREE.Mesh(box(0.5, 0.62, 0.28), suit); torso.position.y = 0.32;
    const vest = new THREE.Mesh(box(0.52, 0.32, 0.3), accent); vest.position.y = 0.42;
    const stripe = new THREE.Mesh(box(0.53, 0.05, 0.31), this.teamMat); stripe.position.y = 0.2;
    const head = new THREE.Mesh(box(0.27, 0.3, 0.28), skin); head.position.y = 0.78;
    const helm = new THREE.Mesh(box(0.3, 0.1, 0.31), accent); helm.position.y = 0.94;
    const visor = new THREE.Mesh(box(0.23, 0.07, 0.03), this.teamMat); visor.position.set(0, 0.8, -0.15);
    this.upper.add(torso, vest, stripe, head, helm, visor);
    this.shoulders = new THREE.Group(); this.shoulders.position.y = 0.56; this.upper.add(this.shoulders);
    this.armL = new THREE.Mesh(armGeo, suit); this.armL.position.x = -0.3;
    this.armR = new THREE.Mesh(armGeo, suit); this.armR.position.x = 0.3;
    const padL = new THREE.Mesh(box(0.16, 0.1, 0.16), this.teamMat); padL.position.set(-0.3, 0.02, 0);
    const padR = new THREE.Mesh(box(0.16, 0.1, 0.16), this.teamMat); padR.position.set(0.3, 0.02, 0);
    this.gun = new THREE.Mesh(box(0.07, 0.11, 0.62), skin); this.gun.position.set(0.12, -0.18, -0.42);
    this.shoulders.add(this.armL, this.armR, padL, padR, this.gun);
    root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } });

    // Silhouette visible à travers les murs quand l'ennemi est révélé.
    const ghostMat = new THREE.MeshBasicMaterial({ color: ENEMY_COLOR, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false });
    this.ghost = new THREE.Mesh(geo('ghost', () => new THREE.CapsuleGeometry(0.28, 1.15, 4, 10)), ghostMat);
    this.ghost.position.y = 0.9; this.ghost.renderOrder = 999; this.ghost.visible = false;
    root.add(this.ghost);
    this.mats.push(ghostMat);

    this.tag = null;
    this.walkT = 0;
    this.death = 0;
    this.pos = new THREE.Vector3(p.x, p.y, p.z);
    this.yaw = p.yaw;
    this.crouchK = 0;
    r.scene.add(root);
  }

  setTag(name, color) {
    if (this.tag && this.tagName === name) return;
    if (this.tag) { this.root.remove(this.tag); this.tag.material.map.dispose(); this.tag.material.dispose(); }
    this.tagName = name;
    const mat = new THREE.SpriteMaterial({ map: TX.nameTagTexture(name, color), transparent: true, depthWrite: false, depthTest: false });
    this.tag = new THREE.Sprite(mat);
    this.tag.scale.set(1.3, 0.33, 1);
    this.tag.position.y = 2.15;
    this.tag.renderOrder = 998;
    this.root.add(this.tag);
  }

  update(p, view, dt, firstPerson) {
    const ally = p.team === this.r.localTeam;
    if (this.dirtyTeam || this.lastAlly !== ally) {
      const c = ally ? ALLY_COLOR : ENEMY_COLOR;
      this.teamMat.color.setHex(c); this.teamMat.emissive.setHex(c);
      this.lastAlly = ally; this.dirtyTeam = false;
    }
    if (ally && !firstPerson) this.setTag(p.name, '#bff7ee');
    if (this.tag) this.tag.visible = ally && !firstPerson && p.alive;

    // Interpolation douce des positions reçues.
    const target = tmpV.set(p.x, p.y, p.z);
    if (this.pos.distanceTo(target) > 3 || this.seq !== p.spawnSeq) { this.pos.copy(target); this.yaw = p.yaw; this.seq = p.spawnSeq; this.death = 0; }
    else this.pos.lerp(target, Math.min(1, dt * 18));
    let dy = p.yaw - this.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    this.yaw += dy * Math.min(1, dt * 18);

    const root = this.root;
    root.visible = !firstPerson;
    root.position.copy(this.pos);
    root.rotation.y = this.yaw;

    // Mort : chute puis disparition.
    if (!p.alive) {
      this.death = Math.min(1, this.death + dt * 2.5);
      root.rotation.x = 0;
      this.upper.rotation.x = -this.death * 1.45;
      this.upper.position.y = 0.86 - this.death * 0.62;
      this.hips.rotation.x = -this.death * 1.4;
      this.hips.position.y = 0.86 - this.death * 0.62;
      this.ghost.visible = false;
      const hideAfter = view.time - (p._deathT ?? view.time);
      root.visible = !firstPerson && hideAfter < 8;
      return;
    }
    this.upper.rotation.x = 0; this.hips.rotation.x = 0;

    const speed = Math.hypot(p.vx || 0, p.vz || 0);
    this.crouchK += ((p.crouch ? 1 : 0) - this.crouchK) * Math.min(1, dt * 12);
    this.walkT += dt * speed * 1.9;
    const swing = Math.sin(this.walkT) * Math.min(1, speed / 5) * 0.7;
    this.legL.rotation.x = swing - this.crouchK * 0.9;
    this.legR.rotation.x = -swing - this.crouchK * 0.9;
    const drop = this.crouchK * 0.36;
    this.hips.position.y = 0.86 - drop;
    this.upper.position.y = 0.86 - drop;
    this.legL.scale.y = this.legR.scale.y = 1 - this.crouchK * 0.12;
    // Bras qui suivent la visée verticale.
    const aim = p.pitch || 0;
    this.shoulders.rotation.x = aim;
    // Les deux bras convergent vers l'arme tenue devant l'épaule droite.
    this.armL.rotation.x = -1.3; this.armL.rotation.z = 0.72;
    this.armR.rotation.x = -1.05; this.armR.rotation.z = -0.32;
    // Recul visible quand il tire.
    const sinceShot = view.time - (p.lastShotT ?? -9);
    this.gun.position.z = -0.42 + (sinceShot < 0.08 ? 0.05 : 0);

    const revealed = !ally && p.revealUntil > view.time && p.revealTeam === this.r.localTeam;
    this.ghost.visible = revealed;
  }

  dispose() {
    this.r.scene.remove(this.root);
    for (const m of this.mats) m.dispose();
    if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); }
  }
}

// ---------------------------------------------------------------------------
// Modèles d'armes construits à partir de primitives, un par catégorie.
export function buildWeaponModel(id, accent, firstPerson) {
  const w = WEAPONS[id] || WEAPONS.knife;
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x23262d, roughness: 0.5, metalness: 0.55 });
  const mid = new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.6, metalness: 0.3 });
  const acc = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.4, metalness: 0.25 });
  const glove = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.8 });
  const sleeve = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.7 });
  const add = (mat, sx, sy, sz, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  const muzzle = new THREE.Object3D();
  let len = 0.5;
  if (w.melee) {
    add(dark, 0.03, 0.05, 0.14, 0, 0, 0.02);
    const blade = add(new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.2, metalness: 0.9 }), 0.012, 0.045, 0.3, 0, 0.01, -0.2);
    blade.rotation.x = 0.05;
    add(acc, 0.05, 0.06, 0.02, 0, 0, -0.05);
    len = 0.35;
  } else {
    const cat = w.cat;
    const pistol = cat === 'Pistolets';
    const sniper = cat === 'Fusils de précision';
    const heavy = cat === 'Mitrailleuses';
    const shotgun = cat === 'Fusils à pompe';
    len = pistol ? 0.22 : sniper ? 0.95 : heavy ? 0.8 : shotgun ? 0.7 : cat === 'Mitraillettes' ? 0.45 : 0.68;
    const h = pistol ? 0.06 : heavy ? 0.11 : 0.075;
    add(dark, 0.05, h, len, 0, 0, -len / 2);                                     // corps
    add(mid, 0.03, 0.03, len * 0.35, 0, 0.01, -len - len * 0.15);                // canon
    add(acc, 0.052, 0.02, len * 0.5, 0, h / 2 + 0.005, -len * 0.45);             // liseré
    add(dark, 0.045, pistol ? 0.11 : 0.12, 0.05, 0, -h / 2 - 0.05, pistol ? -0.04 : -len * 0.25, 0.25); // poignée
    if (!pistol) {
      add(mid, 0.045, 0.07, 0.2, 0, -0.005, 0.1);                                // crosse
      add(dark, 0.04, heavy ? 0.16 : 0.14, heavy ? 0.14 : 0.06, 0, -h / 2 - 0.06, -len * 0.5, heavy ? 0 : 0.2); // chargeur
    }
    if (sniper || id === 'garde') {
      add(dark, 0.045, 0.045, 0.24, 0, h / 2 + 0.035, -len * 0.4);
      add(acc, 0.05, 0.05, 0.02, 0, h / 2 + 0.035, -len * 0.4 - 0.13);
    }
    if (shotgun) add(mid, 0.06, 0.05, 0.2, 0, -0.06, -len * 0.7);
    muzzle.position.set(0, 0.01, -len - len * 0.33);
  }
  g.add(muzzle);
  if (firstPerson) {
    // Avant-bras et gants : ils partent du bas de l'écran vers l'arme, sans jamais
    // s'approcher du plan de la caméra (sinon ils occuperaient tout l'écran).
    const forearm = (x, y, z, rx, ry) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.32), sleeve);
      arm.position.set(x, y, z); arm.rotation.set(rx, ry, 0);
      g.add(arm);
    };
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.08), glove);
    handR.position.set(0, -0.07, w.melee ? 0.03 : -0.01);
    g.add(handR);
    forearm(0.04, -0.15, 0.13, 0.5, -0.12);
    if (!w.melee) {
      const handL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), glove);
      handL.position.set(-0.01, -0.06, -len * 0.62);
      g.add(handL);
      forearm(-0.09, -0.14, -len * 0.62 + 0.16, 0.45, 0.42);
    }
  }
  return { group: g, muzzle };
}

// ---------------------------------------------------------------------------
// Géométrie fusionnée
function greedyRects(w, keyFn) {
  const W = w.W, H = w.H;
  const keys = new Array(W * H);
  for (let i = 0; i < W * H; i++) keys[i] = keyFn(i);
  const used = new Uint8Array(W * H);
  const out = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const i = z * W + x;
    const k = keys[i];
    if (!k || used[i]) continue;
    let x1 = x;
    while (x1 + 1 < W && keys[z * W + x1 + 1] === k && !used[z * W + x1 + 1]) x1++;
    let z1 = z;
    outer: while (z1 + 1 < H) {
      for (let xx = x; xx <= x1; xx++) { const j = (z1 + 1) * W + xx; if (keys[j] !== k || used[j]) break outer; }
      z1++;
    }
    for (let zz = z; zz <= z1; zz++) for (let xx = x; xx <= x1; xx++) used[zz * W + xx] = 1;
    out.push({ key: k, x0: x, z0: z, x1, z1 });
  }
  return out;
}

// Ajoute une boîte (sans face inférieure) avec des UV en coordonnées monde et un
// léger dégradé d'occlusion en pied de mur.
function addBox(arr, x0, y0, z0, x1, y1, z1, uvScale, ao) {
  const s = 1 / uvScale;
  const faces = [
    // +x
    [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], 'zy'],
    // -x
    [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], 'zy'],
    // +z
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 'xy'],
    // -z
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], 'xy'],
    // +y
    [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], 'xz'],
  ];
  for (const [a, b, c, d, n, plane] of faces) {
    const vs = [a, b, c, a, c, d];
    for (const v of vs) {
      arr.push({
        p: v, n,
        uv: plane === 'zy' ? [v[2] * s, v[1] * s] : plane === 'xy' ? [v[0] * s, v[1] * s] : [v[0] * s, v[2] * s],
        c: plane === 'xz' ? 1 : ao + (1 - ao) * Math.min(1, (v[1] - y0) / Math.max(0.01, Math.min(2.2, y1 - y0))),
      });
    }
  }
}

function addQuad(arr, x0, y, z0, x1, z1) {
  const v = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z1], [x1, y, z0], [x0, y, z0]];
  for (const p of v) arr.push({ p, n: [0, 1, 0], uv: [p[0] / 4, p[2] / 4], c: 1 });
}

function buildGeometry(arr) {
  const n = arr.length;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  arr.forEach((v, i) => {
    pos.set(v.p, i * 3); nor.set(v.n, i * 3); uv.set(v.uv, i * 2);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = v.c;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
