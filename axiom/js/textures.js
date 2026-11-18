// Textures procédurales (aucune image externe) : pierre, dalles, bois, métal, marquages.
import * as THREE from '../vendor/three.module.min.js';

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

// Bruit de valeur déterministe pour des textures stables d'une partie à l'autre.
function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function shade(hex, k) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return `#${c.getHexString()}`;
}

function speckle(ctx, size, rng, base, amount, dark = 0.82, light = 1.12) {
  for (let i = 0; i < amount; i++) {
    const x = rng() * size, y = rng() * size, r = rng() * 2.2 + 0.4;
    ctx.fillStyle = shade(base, rng() < 0.5 ? dark + rng() * 0.1 : light - rng() * 0.08);
    ctx.globalAlpha = 0.25 + rng() * 0.35;
    ctx.fillRect(x, y, r, r);
  }
  ctx.globalAlpha = 1;
}

function finish(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 8;
  return t;
}

export function wallTexture(base, style) {
  const size = 256, [c, ctx] = canvas(size), rng = makeRng(11);
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  speckle(ctx, size, rng, base, 2600);
  if (style === 'sand') {
    // Enduit de terre avec grandes briques estompées.
    ctx.strokeStyle = shade(base, 0.78); ctx.lineWidth = 2; ctx.globalAlpha = 0.35;
    for (let row = 0; row < 4; row++) {
      const y = row * 64;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
      for (let k = 0; k < 3; k++) {
        const x = ((k * 96 + (row % 2) * 48) % size);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 64); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = shade(base, 0.9 + rng() * 0.2); ctx.globalAlpha = 0.18;
      ctx.beginPath(); ctx.ellipse(rng() * size, rng() * size, 20 + rng() * 40, 8 + rng() * 20, rng() * 3, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Ardoise taillée : blocs réguliers et joints marqués.
    ctx.strokeStyle = shade(base, 0.62); ctx.lineWidth = 3;
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const x = (k * 64 + (row % 2) * 32) % size;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
        ctx.fillStyle = shade(base, 0.92 + rng() * 0.16); ctx.globalAlpha = 0.35;
        ctx.fillRect(x + 2, y + 2, 60, 28);
        ctx.globalAlpha = 1;
      }
    }
  }
  ctx.globalAlpha = 1;
  return finish(c);
}

export function floorTexture(base, alt, style) {
  const size = 256, [c, ctx] = canvas(size), rng = makeRng(23);
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  const n = style === 'sand' ? 4 : 2;
  const step = size / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    ctx.fillStyle = (i + j) % 2 ? base : alt;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(i * step, j * step, step, step);
  }
  ctx.globalAlpha = 1;
  speckle(ctx, size, rng, base, 3200, 0.8, 1.1);
  ctx.strokeStyle = shade(base, 0.7); ctx.lineWidth = 2; ctx.globalAlpha = 0.5;
  for (let i = 0; i <= n; i++) {
    ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(size, i * step); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finish(c);
}

export function crateTexture(base) {
  const size = 256, [c, ctx] = canvas(size), rng = makeRng(37);
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = shade(base, 0.85 + rng() * 0.3);
    ctx.fillRect(0, i * 32, size, 30);
  }
  speckle(ctx, size, rng, base, 1600, 0.75, 1.15);
  ctx.strokeStyle = shade(base, 0.55); ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, size - 14, size - 14);
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(size - 10, size - 10); ctx.stroke();
  return finish(c);
}

export function containerTexture(base) {
  const size = 256, [c, ctx] = canvas(size), rng = makeRng(41);
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 16) {
    const g = ctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, shade(base, 0.8)); g.addColorStop(0.5, shade(base, 1.15)); g.addColorStop(1, shade(base, 0.8));
    ctx.fillStyle = g; ctx.fillRect(x, 0, 16, size);
  }
  speckle(ctx, size, rng, base, 900, 0.6, 1.2);
  ctx.fillStyle = shade(base, 0.6); ctx.fillRect(0, 0, size, 10); ctx.fillRect(0, size - 10, size, 10);
  return finish(c);
}

export function stoneTexture(base) {
  const size = 128, [c, ctx] = canvas(size), rng = makeRng(53);
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  speckle(ctx, size, rng, base, 1500, 0.78, 1.15);
  ctx.strokeStyle = shade(base, 0.7); ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  return finish(c);
}

// Grande lettre de site peinte au sol.
export function siteLetterTexture(letter, color) {
  const size = 256, [c, ctx] = canvas(size);
  ctx.clearRect(0, 0, size, size);
  ctx.font = '900 200px "Rajdhani", "Arial Black", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.globalAlpha = 0.55;
  ctx.fillText(letter, size / 2, size / 2 + 10);
  const t = finish(c, false);
  return t;
}

// Halo doux réutilisé pour fumées, flammes, éclairs et étincelles.
export function softSprite() {
  const size = 128, [c, ctx] = canvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return finish(c, false);
}

export function smokeSprite() {
  const size = 128, [c, ctx] = canvas(size), rng = makeRng(77);
  for (let i = 0; i < 26; i++) {
    const x = size / 2 + (rng() - 0.5) * 50, y = size / 2 + (rng() - 0.5) * 50, r = 18 + rng() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  }
  return finish(c, false);
}

export function nameTagTexture(text, color) {
  const [c, ctx] = canvas(256);
  c.height = 64;
  ctx.font = '700 30px "Rajdhani", Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(text, 128, 32);
  ctx.fillStyle = color; ctx.fillText(text, 128, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
