/**
 * Décors peints au code, un par jardin : ciel, lune(s), rive, roseaux et
 * motifs propres à chaque bassin. Rendus une fois par redimensionnement.
 * Si une illustration peinte (public/art) est présente, elle les remplace.
 */
import { Rng } from '../core/rng';

export type SceneKey = 'titre' | 'aube' | 'lunes' | 'pierres' | 'ponts' | 'jumelles';

interface Palette {
  skyTop: string;
  skyLow: string;
  water: string;
  far: string;
  near: string;
  moons: { x: number; y: number; r: number; color: string }[];
}

const PALETTES: Record<SceneKey, Palette> = {
  titre: { skyTop: '#070d1f', skyLow: '#1d2c55', water: '#081426', far: '#13213f', near: '#0a1428', moons: [{ x: 0.72, y: 0.13, r: 0.085, color: '#fff3d6' }] },
  aube: { skyTop: '#16223f', skyLow: '#e8a58f', water: '#0d1a2e', far: '#2d3352', near: '#111a30', moons: [{ x: 0.24, y: 0.17, r: 0.05, color: '#fff1e6' }] },
  lunes: {
    skyTop: '#0b0a24',
    skyLow: '#3a2a6b',
    water: '#0b0f27',
    far: '#1c1941',
    near: '#0c0d24',
    moons: [
      { x: 0.2, y: 0.1, r: 0.04, color: '#ff8a78' },
      { x: 0.5, y: 0.07, r: 0.045, color: '#7ef0b0' },
      { x: 0.8, y: 0.12, r: 0.04, color: '#7fb4ff' },
    ],
  },
  pierres: { skyTop: '#06110f', skyLow: '#1b3a35', water: '#071512', far: '#12291f', near: '#08130f', moons: [{ x: 0.8, y: 0.1, r: 0.05, color: '#f4e7c4' }] },
  ponts: { skyTop: '#05101f', skyLow: '#1a4060', water: '#061322', far: '#0f2742', near: '#07142a', moons: [{ x: 0.3, y: 0.11, r: 0.06, color: '#e6f6ff' }] },
  jumelles: { skyTop: '#120a1f', skyLow: '#5b2f55', water: '#0f0a1c', far: '#2a1736', near: '#120c1d', moons: [{ x: 0.5, y: 0.09, r: 0.045, color: '#ffe3ef' }] },
};

const HORIZON = 0.3;

export function paintBackdrop(g: CanvasRenderingContext2D, w: number, h: number, key: SceneKey) {
  const p = PALETTES[key];
  const rng = new Rng(key.length * 977 + 13);
  const hy = h * HORIZON;
  const sky = g.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(1, p.skyLow);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, hy + 1);
  // Étoiles.
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(255,248,230,${0.15 + rng.next() * 0.5})`;
    g.fillRect(rng.next() * w, rng.next() * hy * 0.85, 1.2, 1.2);
  }
  const unit = Math.min(w, h * 0.8);
  for (const m of p.moons) {
    const mx = m.x * w;
    const my = m.y * h;
    const r = m.r * unit;
    const halo = g.createRadialGradient(mx, my, r * 0.6, mx, my, r * 5);
    halo.addColorStop(0, m.color + '66');
    halo.addColorStop(1, m.color + '00');
    g.fillStyle = halo;
    g.fillRect(0, 0, w, hy * 1.4);
    g.beginPath();
    g.arc(mx, my, r, 0, Math.PI * 2);
    g.fillStyle = m.color;
    g.fill();
    g.beginPath();
    g.arc(mx - r * 0.3, my - r * 0.2, r * 0.25, 0, Math.PI * 2);
    g.fillStyle = 'rgba(0,0,0,0.06)';
    g.fill();
  }
  // Collines et arbres lointains (silhouettes en couches).
  ridge(g, w, hy, hy * 0.18, p.far, rng, 6);
  ridge(g, w, hy, hy * 0.08, p.near, rng, 11);
  if (key === 'pierres') for (const x of [0.12, 0.86]) lantern(g, x * w, hy, unit * 0.05);
  if (key === 'jumelles') {
    pavilion(g, w * 0.16, hy, unit * 0.13, p.near);
    pavilion(g, w * 0.84, hy, unit * 0.13, p.near);
  }
  // Eau.
  const water = g.createLinearGradient(0, hy, 0, h);
  water.addColorStop(0, p.skyLow + 'cc');
  water.addColorStop(0.08, p.water);
  water.addColorStop(1, '#03060d');
  g.fillStyle = water;
  g.fillRect(0, hy, w, h - hy);
  // Reflets des lunes : traits horizontaux qui tremblent.
  for (const m of p.moons) {
    const mx = m.x * w;
    for (let k = 0; k < 46; k++) {
      const y = hy + 4 + k * ((h - hy) / 60);
      const len = (1 - k / 50) * m.r * unit * (1.2 + rng.next());
      g.fillStyle = m.color + (k < 10 ? '55' : '22');
      g.fillRect(mx - len / 2 + (rng.next() - 0.5) * 8, y, len, 1.4);
    }
  }
  if (key === 'ponts') for (const [x, s] of [[0.2, 0.22], [0.62, 0.3], [0.9, 0.18]] as const) arch(g, x * w, hy, s * unit);
  // Nénuphars sur les bords, roseaux dans les coins.
  for (let i = 0; i < 14; i++) {
    const side = rng.next() < 0.5 ? rng.next() * 0.16 : 0.84 + rng.next() * 0.16;
    const y = hy + (h - hy) * (0.15 + rng.next() * 0.85);
    pad(g, side * w, y, unit * (0.025 + rng.next() * 0.03), rng);
  }
  reeds(g, 0, h, unit, rng, 1);
  reeds(g, w, h, unit, rng, -1);
  if (key === 'aube') {
    const mist = g.createLinearGradient(0, hy - h * 0.04, 0, hy + h * 0.12);
    mist.addColorStop(0, 'rgba(255,220,210,0)');
    mist.addColorStop(0.5, 'rgba(255,220,210,0.14)');
    mist.addColorStop(1, 'rgba(255,220,210,0)');
    g.fillStyle = mist;
    g.fillRect(0, hy - h * 0.04, w, h * 0.16);
  }
}

function ridge(g: CanvasRenderingContext2D, w: number, base: number, amp: number, color: string, rng: Rng, bumps: number) {
  g.beginPath();
  g.moveTo(0, base);
  const pts = Array.from({ length: bumps + 1 }, (_, i) => ({ x: (i / bumps) * w, y: base - amp * (0.3 + rng.next() * 0.7) }));
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    g.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  g.lineTo(w, base);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

function pad(g: CanvasRenderingContext2D, x: number, y: number, r: number, rng: Rng) {
  g.save();
  g.translate(x, y);
  g.scale(1, 0.45);
  g.rotate(rng.next() * Math.PI * 2);
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, 0, r, 0.25, Math.PI * 2 - 0.25);
  g.closePath();
  g.fillStyle = 'rgba(40,92,70,0.55)';
  g.fill();
  g.restore();
}

function reeds(g: CanvasRenderingContext2D, x0: number, h: number, unit: number, rng: Rng, dir: number) {
  g.strokeStyle = 'rgba(4,8,12,0.85)';
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = x0 + dir * (rng.next() * unit * 0.22);
    const top = h - unit * (0.25 + rng.next() * 0.45);
    g.lineWidth = 1.5 + rng.next() * 2.5;
    g.beginPath();
    g.moveTo(x, h + 4);
    g.quadraticCurveTo(x + dir * unit * 0.04, (h + top) / 2, x + dir * unit * (0.02 + rng.next() * 0.08), top);
    g.stroke();
    if (rng.next() < 0.45) {
      g.beginPath();
      g.ellipse(x + dir * unit * 0.05, top + unit * 0.03, unit * 0.008, unit * 0.03, dir * 0.3, 0, Math.PI * 2);
      g.fillStyle = 'rgba(20,14,10,0.9)';
      g.fill();
    }
  }
}

function lantern(g: CanvasRenderingContext2D, x: number, base: number, s: number) {
  g.fillStyle = '#0a1411';
  g.fillRect(x - s * 0.18, base - s * 1.6, s * 0.36, s * 1.6);
  g.fillRect(x - s * 0.5, base - s * 2.3, s, s * 0.7);
  g.beginPath();
  g.moveTo(x - s * 0.75, base - s * 2.3);
  g.lineTo(x, base - s * 2.9);
  g.lineTo(x + s * 0.75, base - s * 2.3);
  g.fill();
  const glow = g.createRadialGradient(x, base - s * 1.95, 0, x, base - s * 1.95, s * 2.2);
  glow.addColorStop(0, 'rgba(255,210,120,0.55)');
  glow.addColorStop(1, 'rgba(255,210,120,0)');
  g.fillStyle = glow;
  g.fillRect(x - s * 2.2, base - s * 4.2, s * 4.4, s * 4.4);
  g.fillStyle = '#ffd98a';
  g.fillRect(x - s * 0.25, base - s * 2.15, s * 0.5, s * 0.35);
}

function pavilion(g: CanvasRenderingContext2D, x: number, base: number, s: number, color: string) {
  g.fillStyle = color;
  g.fillRect(x - s * 0.4, base - s * 0.55, s * 0.8, s * 0.55);
  g.beginPath();
  g.moveTo(x - s * 0.7, base - s * 0.5);
  g.quadraticCurveTo(x, base - s * 0.75, x, base - s * 1.05);
  g.quadraticCurveTo(x, base - s * 0.75, x + s * 0.7, base - s * 0.5);
  g.fill();
  g.fillStyle = 'rgba(255,170,200,0.8)';
  g.beginPath();
  g.arc(x + s * 0.45, base - s * 0.45, s * 0.06, 0, Math.PI * 2);
  g.fill();
}

function arch(g: CanvasRenderingContext2D, x: number, base: number, s: number) {
  g.strokeStyle = 'rgba(190,235,255,0.35)';
  g.lineWidth = Math.max(2, s * 0.03);
  g.beginPath();
  g.ellipse(x, base + s * 0.08, s * 0.5, s * 0.28, 0, Math.PI, 0);
  g.stroke();
  g.strokeStyle = 'rgba(190,235,255,0.12)';
  g.beginPath();
  g.ellipse(x, base + s * 0.1, s * 0.5, s * 0.22, 0, 0, Math.PI);
  g.stroke();
}
