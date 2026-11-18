// Audio entièrement synthétisé (WebAudio) et spatialisé. Aucun fichier son externe.
const SHOT = {
  pistol: { f: 1900, q: 0.9, len: 0.11, body: 140, gain: 0.6 },
  heavyPistol: { f: 1200, q: 0.8, len: 0.22, body: 90, gain: 0.85 },
  smg: { f: 2300, q: 1.1, len: 0.08, body: 160, gain: 0.5 },
  shotgun: { f: 900, q: 0.6, len: 0.32, body: 70, gain: 1.0 },
  rifle: { f: 1500, q: 0.9, len: 0.14, body: 105, gain: 0.75 },
  rifleSilenced: { f: 2600, q: 1.6, len: 0.09, body: 140, gain: 0.5 },
  marksman: { f: 1300, q: 0.9, len: 0.18, body: 95, gain: 0.8 },
  sniper: { f: 1000, q: 0.8, len: 0.3, body: 70, gain: 0.95 },
  heavySniper: { f: 700, q: 0.7, len: 0.5, body: 55, gain: 1.1 },
  lmg: { f: 1250, q: 0.9, len: 0.13, body: 90, gain: 0.75 },
};

export class Audio {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.listener = { x: 0, y: 0, z: 0, yaw: 0 };
  }

  // Le navigateur exige un geste de l'utilisateur avant de démarrer l'audio.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14; this.comp.ratio.value = 4;
      this.master.connect(this.comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.setVolume(this.settings.volume);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setVolume(v) { if (this.master) this.master.gain.value = Math.max(0, Math.min(1, v)) * 0.9; }

  setListener(x, y, z, yaw) {
    if (![x, y, z, yaw].every(Number.isFinite)) return;
    this.listener.x = x; this.listener.y = y; this.listener.z = z; this.listener.yaw = yaw;
  }

  // Panoramique stéréo + atténuation selon la position par rapport à l'auditeur.
  _spatial(x, y, z, maxD = 60) {
    const L = this.listener;
    const dx = x - L.x, dz = z - L.z, dy = y - L.y;
    const d = Math.hypot(dx, dy, dz);
    if (!Number.isFinite(d) || d > maxD) return null;
    const rx = Math.cos(L.yaw), rz = -Math.sin(L.yaw);
    const pan = d < 0.5 ? 0 : Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d));
    const gain = 1 / (1 + (d / 9) ** 1.6);
    const out = this.ctx.createGain();
    out.gain.value = gain;
    const p = this.ctx.createStereoPanner();
    p.pan.value = pan * 0.85;
    // Les sons lointains perdent leurs aigus.
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 18000 / (1 + d / 12);
    out.connect(lp).connect(p).connect(this.master);
    return out;
  }

  _dest(pos, maxD) { return pos ? this._spatial(pos.x, pos.y, pos.z, maxD) : this.master; }

  _noise(dest, t, len, type, freq, q, gain, decay = 'exp') {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    if (decay === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    else g.gain.linearRampToValueAtTime(0, t + len);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 0.5, len + 0.05);
    return f;
  }

  _tone(dest, t, freq, len, type = 'sine', gain = 0.3, endFreq = null, attack = 0.005) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + len);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(dest);
    o.start(t); o.stop(t + len + 0.05);
  }

  // ---------------------------------------------------------------------------
  shot(kind, pos) {
    if (!this.ctx) return;
    const s = SHOT[kind] || SHOT.rifle;
    const dest = this._dest(pos, 110);
    if (!dest) return;
    const t = this.ctx.currentTime;
    const g = pos ? 1 : 0.55;
    this._noise(dest, t, s.len, 'bandpass', s.f, s.q, s.gain * g);
    this._noise(dest, t, s.len * 0.5, 'highpass', 4000, 0.7, s.gain * 0.35 * g);
    this._tone(dest, t, s.body, s.len * 1.4, 'triangle', s.gain * 0.7 * g, s.body * 0.45);
  }

  knife(pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos, 20); if (!dest) return;
    const t = this.ctx.currentTime;
    const f = this._noise(dest, t, 0.16, 'bandpass', 1500, 2, 0.35, 'lin');
    f.frequency.linearRampToValueAtTime(4000, t + 0.15);
  }

  step(pos, surface = 1) {
    if (!this.ctx) return;
    const dest = this._dest(pos, 32); if (!dest) return;
    const t = this.ctx.currentTime;
    this._noise(dest, t, 0.07, 'lowpass', 700 * surface, 1, 0.45);
    this._tone(dest, t, 85, 0.08, 'sine', 0.25, 50);
  }

  land(pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos, 30); if (!dest) return;
    const t = this.ctx.currentTime;
    this._noise(dest, t, 0.12, 'lowpass', 500, 1, 0.6);
  }

  reload() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(this.master, t + 0.05, 0.04, 'bandpass', 2500, 4, 0.25);
    this._noise(this.master, t + 0.45, 0.05, 'bandpass', 1800, 4, 0.3);
    this._noise(this.master, t + 0.9, 0.04, 'bandpass', 3200, 5, 0.3);
  }

  equip() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(this.master, t, 0.05, 'bandpass', 2200, 3, 0.18);
  }

  dry() {
    if (!this.ctx) return;
    this._noise(this.master, this.ctx.currentTime, 0.03, 'bandpass', 3500, 6, 0.2);
  }

  hit(head) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (head) { this._tone(this.master, t, 2400, 0.18, 'sine', 0.22); this._tone(this.master, t, 3600, 0.12, 'sine', 0.1); }
    else this._tone(this.master, t, 1300, 0.05, 'square', 0.06);
  }

  kill(streak = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 520 * Math.pow(1.122, Math.min(streak - 1, 5));
    this._tone(this.master, t, base, 0.25, 'triangle', 0.22);
    this._tone(this.master, t + 0.07, base * 1.5, 0.3, 'triangle', 0.18);
  }

  hurt() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(this.master, t, 0.12, 'lowpass', 400, 1, 0.5);
    this._tone(this.master, t, 140, 0.12, 'sine', 0.3, 70);
  }

  ability(type, pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos, 45); if (!dest) return;
    const t = this.ctx.currentTime;
    switch (type) {
      case 'smoke': { const f = this._noise(dest, t, 1.1, 'lowpass', 300, 0.8, 0.5, 'lin'); f.frequency.linearRampToValueAtTime(1600, t + 1); break; }
      case 'molly': this._noise(dest, t, 1.2, 'bandpass', 900, 0.6, 0.5, 'lin'); this._tone(dest, t, 90, 0.5, 'sawtooth', 0.12, 60); break;
      case 'flash': this._tone(dest, t, 3800, 0.25, 'sine', 0.35, 900); this._noise(dest, t, 0.2, 'highpass', 3000, 1, 0.5); break;
      case 'slow': this._tone(dest, t, 1200, 0.6, 'sine', 0.2, 300); this._noise(dest, t, 0.6, 'highpass', 5000, 1, 0.15, 'lin'); break;
      case 'reveal': this._tone(dest, t, 900, 0.5, 'sine', 0.3, 1800); this._tone(dest, t + 0.25, 1800, 0.5, 'sine', 0.2); break;
      case 'dash': { const f = this._noise(dest, t, 0.35, 'bandpass', 600, 1.5, 0.6, 'lin'); f.frequency.exponentialRampToValueAtTime(3000, t + 0.3); break; }
      case 'blink': this._tone(dest, t, 300, 0.3, 'sine', 0.3, 2400); break;
      case 'heal': for (let i = 0; i < 4; i++) this._tone(dest, t + i * 0.12, 700 + i * 180, 0.3, 'sine', 0.12); break;
      case 'wall': this._noise(dest, t, 0.5, 'lowpass', 1200, 1, 0.5); this._tone(dest, t, 70, 0.5, 'triangle', 0.4, 40); break;
      case 'trap': this._tone(dest, t, 2200, 0.08, 'square', 0.08); this._tone(dest, t + 0.1, 2600, 0.08, 'square', 0.08); break;
      case 'trapHit': this._tone(dest, t, 1800, 0.3, 'sawtooth', 0.2, 600); break;
      case 'stim': this._tone(dest, t, 400, 0.4, 'triangle', 0.2, 800); break;
      case 'teleport': this._tone(dest, t, 200, 0.4, 'sawtooth', 0.15, 1600); this._noise(dest, t, 0.3, 'highpass', 2000, 1, 0.3); break;
      case 'ult': this._tone(dest, t, 220, 1.2, 'sawtooth', 0.2, 880); this._tone(dest, t, 330, 1.2, 'triangle', 0.2, 1320); break;
      case 'bounce': this._tone(dest, t, 700, 0.04, 'square', 0.06); break;
      default: this._noise(dest, t, 0.3, 'bandpass', 1500, 1, 0.3);
    }
  }

  explode(pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos, 200) || this.master;
    const t = this.ctx.currentTime;
    this._noise(dest, t, 2.4, 'lowpass', 600, 0.6, 1.4);
    this._tone(dest, t, 60, 2.0, 'sine', 0.9, 25);
  }

  beep(pos, urgent) {
    if (!this.ctx) return;
    const dest = this._dest(pos, 80) || this.master;
    this._tone(dest, this.ctx.currentTime, urgent ? 1800 : 1500, 0.07, 'sine', 0.35);
  }

  plant(pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos, 120) || this.master;
    const t = this.ctx.currentTime;
    [660, 880, 1320].forEach((f, i) => this._tone(dest, t + i * 0.12, f, 0.2, 'square', 0.12));
  }

  defuseTick(pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos, 50) || this.master;
    this._noise(dest, this.ctx.currentTime, 0.04, 'bandpass', 3000, 5, 0.25);
  }

  ui(kind = 'click') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (kind === 'click') this._tone(this.master, t, 900, 0.05, 'sine', 0.08);
    else if (kind === 'buy') { this._tone(this.master, t, 700, 0.08, 'triangle', 0.15); this._tone(this.master, t + 0.06, 1050, 0.1, 'triangle', 0.12); }
    else if (kind === 'deny') this._tone(this.master, t, 220, 0.12, 'square', 0.08);
    else if (kind === 'hover') this._tone(this.master, t, 1400, 0.025, 'sine', 0.03);
  }

  sting(kind) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const seq = {
      win: [523, 659, 784, 1047], loss: [392, 349, 311, 262], start: [440, 554, 659],
      buy: [330, 440], plant: [880, 660], half: [392, 523, 659], match: [523, 659, 784, 1047, 1319],
    }[kind] || [440];
    seq.forEach((f, i) => { this._tone(this.master, t + i * 0.13, f, 0.45, 'triangle', 0.16); this._tone(this.master, t + i * 0.13, f / 2, 0.45, 'sine', 0.1); });
  }
}
