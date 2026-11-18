// Entrées clavier/souris. Les touches sont liées par code physique (event.code) :
// un clavier AZERTY joue donc en ZQSD sans réglage, et les libellés suivent la disposition réelle.

export const DEFAULT_BINDS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD',
  jump: 'Space', crouch: 'ControlLeft', walk: 'ShiftLeft',
  reload: 'KeyR', interact: 'KeyF', drop: 'KeyG',
  abilC: 'KeyC', abilQ: 'KeyQ', abilE: 'KeyE', abilX: 'KeyX',
  slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4',
  buy: 'KeyB', score: 'Tab', map: 'KeyM', chat: 'Enter',
};

export const BIND_LABELS = {
  forward: 'Avancer', back: 'Reculer', left: 'Gauche', right: 'Droite', jump: 'Sauter', crouch: 'S\'accroupir',
  walk: 'Marcher (silencieux)', reload: 'Recharger', interact: 'Interagir / poser / désamorcer', drop: 'Lâcher l\'arme',
  abilC: 'Compétence 1', abilQ: 'Compétence 2', abilE: 'Compétence signature', abilX: 'Ultime',
  slot1: 'Arme principale', slot2: 'Arme secondaire', slot3: 'Couteau', slot4: 'Spike',
  buy: 'Boutique', score: 'Tableau des scores', map: 'Grande carte', chat: 'Discussion',
};

let layoutMap = null;
if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
  navigator.keyboard.getLayoutMap().then((m) => { layoutMap = m; }).catch(() => {});
}

const SPECIAL = {
  Space: 'Espace', ControlLeft: 'Ctrl', ControlRight: 'Ctrl D', ShiftLeft: 'Maj', ShiftRight: 'Maj D', AltLeft: 'Alt',
  Tab: 'Tab', Enter: 'Entrée', Escape: 'Échap', Backspace: 'Retour', CapsLock: 'Verr. maj',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse3: 'Molette', Mouse4: 'Souris 4', Mouse5: 'Souris 5',
};

export function keyLabel(code) {
  if (!code) return '—';
  if (SPECIAL[code]) return SPECIAL[code];
  const fromLayout = layoutMap && layoutMap.get(code);
  if (fromLayout) return fromLayout.toUpperCase();
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Pavé ' + code.slice(6);
  return code;
}

export class Input {
  constructor(canvas, binds) {
    this.canvas = canvas;
    this.binds = { ...DEFAULT_BINDS, ...binds };
    this.down = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.mouseDX = 0; this.mouseDY = 0;
    this.lastDX = 0; this.lastDY = 0;
    this.fire = false; this.firePressed = false; this.alt = false; this.altPressed = false;
    this.wheel = 0;
    this.locked = false;
    this.enabled = true;
    this.typing = false;
    this.onLockChange = null;
    this._bind();
  }

  _bind() {
    this._kd = (e) => {
      if (this.typing) return;
      if (e.code === 'Tab' || e.code === 'Space' || (this.locked && e.ctrlKey)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    };
    this._ku = (e) => { this.down.delete(e.code); this.released.add(e.code); };
    this._mm = (e) => { if (this.locked) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; } };
    this._md = (e) => {
      if (!this.locked) return;
      if (e.button === 0) { this.fire = true; this.firePressed = true; }
      if (e.button === 2) { this.alt = true; this.altPressed = true; }
      if (e.button === 3 || e.button === 4) { const c = e.button === 3 ? 'Mouse4' : 'Mouse5'; this.pressed.add(c); this.down.add(c); }
      if (e.button === 1) { this.pressed.add('Mouse3'); this.down.add('Mouse3'); e.preventDefault(); }
    };
    this._mu = (e) => {
      if (e.button === 0) this.fire = false;
      if (e.button === 2) this.alt = false;
      if (e.button === 3) this.down.delete('Mouse4');
      if (e.button === 4) this.down.delete('Mouse5');
      if (e.button === 1) this.down.delete('Mouse3');
    };
    this._wh = (e) => { if (this.locked) this.wheel += Math.sign(e.deltaY); };
    this._ctx = (e) => e.preventDefault();
    this._plc = () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.fire = false; this.alt = false; this.down.clear(); }
      if (this.onLockChange) this.onLockChange(this.locked);
    };
    this._blur = () => { this.down.clear(); this.fire = false; this.alt = false; };
    window.addEventListener('keydown', this._kd);
    window.addEventListener('keyup', this._ku);
    window.addEventListener('mousemove', this._mm);
    window.addEventListener('mousedown', this._md);
    window.addEventListener('mouseup', this._mu);
    window.addEventListener('wheel', this._wh, { passive: true });
    window.addEventListener('contextmenu', this._ctx);
    window.addEventListener('blur', this._blur);
    document.addEventListener('pointerlockchange', this._plc);
  }

  lock() {
    if (this.locked) return;
    const req = this.canvas.requestPointerLock({ unadjustedMovement: true });
    // Certains navigateurs refusent unadjustedMovement : on réessaie sans.
    if (req && req.catch) req.catch(() => this.canvas.requestPointerLock());
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  is(action) { return this.down.has(this.binds[action]); }
  hit(action) { return this.pressed.has(this.binds[action]); }
  up(action) { return this.released.has(this.binds[action]); }

  // Consommé une fois par image par le jeu.
  takeMouse() {
    const dx = this.mouseDX, dy = this.mouseDY;
    this.mouseDX = 0; this.mouseDY = 0;
    this.lastDX = dx; this.lastDY = dy;
    return { dx, dy };
  }
  endFrame() {
    this.pressed.clear(); this.released.clear();
    this.firePressed = false; this.altPressed = false; this.wheel = 0;
  }

  dispose() {
    window.removeEventListener('keydown', this._kd);
    window.removeEventListener('keyup', this._ku);
    window.removeEventListener('mousemove', this._mm);
    window.removeEventListener('mousedown', this._md);
    window.removeEventListener('mouseup', this._mu);
    window.removeEventListener('wheel', this._wh);
    window.removeEventListener('contextmenu', this._ctx);
    window.removeEventListener('blur', this._blur);
    document.removeEventListener('pointerlockchange', this._plc);
    this.unlock();
  }
}
