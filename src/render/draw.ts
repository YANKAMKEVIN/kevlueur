/**
 * Dessin des tuiles : corps de verre, nénuphars, sceaux, canaux de lumière,
 * pierres de lune et lotus. Fonctions pures sur un contexte 2D.
 */
import { type Light, LIGHTS, lightHex } from '../core/color';
import { dirAngle, hasDir } from '../core/hex';

const SQ3 = Math.sqrt(3);
export const LINK_TINTS = ['#ffd9a8', '#b9efff', '#ffc4e1', '#d4ffc4', '#e3ccff', '#fff3b0'];

export function hexPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + (Math.PI / 3) * k;
    const px = x + r * Math.cos(a);
    const py = y + r * Math.sin(a);
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Bruit déterministe par case (variations organiques). */
export const cellNoise = (q: number, r: number, k = 0): number => {
  let h = Math.imul(q * 374761393 + r * 668265263 + k * 2147483647, 1274126177);
  h ^= h >>> 13;
  h = Math.imul(h, 1103515245);
  return ((h >>> 0) % 10000) / 10000;
};

/** Corps d'une tuile de verre posée sur l'eau. */
export function drawGlass(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, locked: boolean, n: number) {
  const r = s * 0.94;
  hexPath(ctx, x, y + s * 0.06, r);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  hexPath(ctx, x, y, r);
  const g = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
  if (locked) {
    g.addColorStop(0, '#4a5a55');
    g.addColorStop(0.55, '#33423e');
    g.addColorStop(1, '#222d2b');
  } else {
    g.addColorStop(0, `rgba(${150 + n * 30},${190 + n * 20},235,0.22)`);
    g.addColorStop(0.5, 'rgba(70,100,150,0.16)');
    g.addColorStop(1, 'rgba(20,30,60,0.30)');
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.045);
  ctx.strokeStyle = locked ? 'rgba(217,183,122,0.55)' : 'rgba(225,238,255,0.28)';
  ctx.stroke();
  // Reflet en haut à gauche.
  ctx.save();
  hexPath(ctx, x, y, r);
  ctx.clip();
  const hl = ctx.createRadialGradient(x - s * 0.45, y - s * 0.55, 0, x - s * 0.45, y - s * 0.55, s * 0.9);
  hl.addColorStop(0, locked ? 'rgba(255,240,210,0.16)' : 'rgba(255,255,255,0.18)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl;
  ctx.fillRect(x - s, y - s, s * 2, s * 2);
  if (locked) {
    // Grain de pierre.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let k = 0; k < 7; k++) {
      const px = x + (cellNoise(k, Math.round(n * 1000), 3) - 0.5) * s * 1.4;
      const py = y + (cellNoise(Math.round(n * 1000), k, 5) - 0.5) * s * 1.4;
      ctx.beginPath();
      ctx.arc(px, py, s * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Nénuphar à la place d'une case vide. */
export function drawLilyPad(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, n: number) {
  const r = s * (0.6 + n * 0.18);
  const a0 = n * Math.PI * 2;
  ctx.save();
  ctx.translate(x + (n - 0.5) * s * 0.2, y + (cellNoise(Math.round(n * 997), 1) - 0.5) * s * 0.2);
  ctx.rotate(a0);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, r, 0.22, Math.PI * 2 - 0.22);
  ctx.closePath();
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
  g.addColorStop(0, '#3f7f5e');
  g.addColorStop(1, '#1d4234');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,220,170,0.25)';
  ctx.lineWidth = Math.max(0.7, s * 0.025);
  for (let k = 1; k < 7; k++) {
    const a = 0.22 + k * ((Math.PI * 2 - 0.44) / 7);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
    ctx.stroke();
  }
  ctx.restore();
  if (n > 0.72) {
    // Une petite fleur blanche posée dessus.
    ctx.fillStyle = 'rgba(255,240,245,0.75)';
    for (let k = 0; k < 5; k++) {
      const a = (Math.PI * 2 * k) / 5;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * s * 0.09, y + Math.sin(a) * s * 0.09, s * 0.08, s * 0.045, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Point milieu de l'arête dans la direction d (repère local). */
const edge = (d: number, s: number): [number, number] => {
  const a = dirAngle(d);
  return [Math.cos(a) * s * (SQ3 / 2) * 0.98, Math.sin(a) * s * (SQ3 / 2) * 0.98];
};

/** Tracé d'un canal : étoile depuis le centre, ou courbe sur un pont. */
function channelPath(ctx: CanvasRenderingContext2D, mask: number, s: number, bridge: boolean) {
  ctx.beginPath();
  const dirs = [0, 1, 2, 3, 4, 5].filter((d) => hasDir(mask, d));
  if (bridge && dirs.length === 2) {
    const [a, b] = dirs;
    const [ax, ay] = edge(a, s);
    const [bx, by] = edge(b, s);
    ctx.moveTo(ax, ay);
    if ((b - a) % 3 === 0) ctx.lineTo(bx, by);
    else ctx.quadraticCurveTo(0, 0, bx, by);
    return;
  }
  for (const d of dirs) {
    const [ex, ey] = edge(d, s);
    ctx.moveTo(0, 0);
    ctx.lineTo(ex, ey);
  }
}

export interface ChannelStyle {
  readonly light: Light;
  readonly time: number;
  readonly glow: boolean;
}

/** Canal : rainure sombre, filet de lumière, halo additif. */
export function drawChannel(ctx: CanvasRenderingContext2D, mask: number, s: number, bridge: boolean, raised: boolean, st: ChannelStyle) {
  const w = s * 0.2;
  if (raised) {
    // Pont : ombre portée puis verre clair.
    ctx.save();
    ctx.translate(s * 0.03, s * 0.06);
    channelPath(ctx, mask, s, true);
    ctx.lineCap = 'round';
    ctx.lineWidth = w * 1.5;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.stroke();
    ctx.restore();
    channelPath(ctx, mask, s, true);
    ctx.lineWidth = w * 1.35;
    ctx.strokeStyle = 'rgba(200,225,255,0.22)';
    ctx.stroke();
  }
  channelPath(ctx, mask, s, bridge);
  ctx.lineCap = 'round';
  ctx.lineWidth = w;
  ctx.strokeStyle = 'rgba(4,8,20,0.78)';
  ctx.stroke();
  if (st.light) {
    const col = lightHex(st.light);
    if (st.glow) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = w * 2.2;
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.restore();
    }
    ctx.lineWidth = w * 0.46;
    ctx.strokeStyle = col;
    ctx.stroke();
    // Flux qui scintille le long du canal.
    ctx.save();
    ctx.setLineDash([s * 0.08, s * 0.22]);
    ctx.lineDashOffset = -st.time * s * 0.6;
    ctx.lineWidth = w * 0.22;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.lineWidth = w * 0.26;
    ctx.strokeStyle = 'rgba(236,228,210,0.30)';
    ctx.stroke();
  }
}

/** Nœud central d'une tuile ordinaire. */
export function drawHub(ctx: CanvasRenderingContext2D, s: number, light: Light) {
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(4,8,20,0.85)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.075, 0, Math.PI * 2);
  ctx.fillStyle = light ? lightHex(light) : 'rgba(236,228,210,0.35)';
  ctx.fill();
}

/** Pierre de lune (source). */
export function drawMoonstone(ctx: CanvasRenderingContext2D, s: number, light: Light, pulse: number, glyphs: boolean) {
  const col = lightHex(light);
  const r = s * 0.36;
  ctx.beginPath();
  ctx.arc(0, s * 0.04, r * 1.05, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35 + pulse * 0.1, col);
  g.addColorStop(1, shade(col, 0.45));
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.stroke();
  if (glyphs) drawGlyph(ctx, light, s * 0.22, 'rgba(10,15,30,0.85)');
}

/** Lotus : bouton fermé (open = 0) jusqu'à la fleur épanouie (open = 1). */
export function drawLotus(ctx: CanvasRenderingContext2D, s: number, light: Light, open: number, lit: Light, glyphs: boolean) {
  const col = lightHex(light);
  const pad = s * 0.42;
  // Feuille de nénuphar sous la fleur.
  ctx.beginPath();
  ctx.arc(0, 0, pad, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,48,38,0.92)';
  ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.strokeStyle = lit && lit !== light ? 'rgba(255,120,120,0.55)' : 'rgba(150,215,170,0.35)';
  ctx.stroke();
  const petals = 8;
  const len = s * (0.16 + open * 0.2);
  const wid = s * (0.07 + open * 0.05);
  for (const layer of [0, 1]) {
    for (let k = 0; k < petals; k++) {
      const a = (Math.PI * 2 * k) / petals + layer * (Math.PI / petals) - Math.PI / 2;
      const spread = layer ? 0.55 + open * 0.35 : 0.85 + open * 0.15;
      const px = Math.cos(a) * len * 0.55 * spread;
      const py = Math.sin(a) * len * 0.55 * spread - (1 - open) * s * 0.02;
      ctx.beginPath();
      ctx.ellipse(px, py, len * (layer ? 0.42 : 0.5), wid * (layer ? 0.8 : 1), a, 0, Math.PI * 2);
      ctx.fillStyle = open > 0.05 ? mixHex('#fff6f0', col, layer ? 0.35 : 0.7) : mixHex('#5d6c80', col, 0.35);
      ctx.globalAlpha = 0.55 + open * 0.45;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.beginPath();
  ctx.arc(0, 0, s * (0.05 + open * 0.03), 0, Math.PI * 2);
  ctx.fillStyle = open > 0.5 ? '#ffe9a6' : 'rgba(240,230,200,0.5)';
  ctx.fill();
  if (glyphs) {
    ctx.save();
    ctx.translate(0, s * 0.62);
    drawGlyph(ctx, light, s * 0.2, col);
    ctx.restore();
  }
}

/** Glyphe daltonien (▲ rouge, ● vert, ■ bleu). */
export function drawGlyph(ctx: CanvasRenderingContext2D, light: Light, size: number, color: string) {
  const g = LIGHTS[light & 7].glyph;
  if (!g) return;
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.round(size)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(g, 0, 0);
}

/** Sceau gravé des tuiles scellées. */
export function drawSeal(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x + s * 0.5, y - s * 0.42);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#d9b77a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,10,0.8)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.beginPath();
  ctx.moveTo(-s * 0.06, 0);
  ctx.lineTo(s * 0.06, 0);
  ctx.moveTo(0, -s * 0.06);
  ctx.lineTo(0, s * 0.06);
  ctx.stroke();
  ctx.restore();
}

/** Signe des tuiles jumelles : un croissant teinté et des points pour le groupe. */
export function drawLinkBadge(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, link: number) {
  const tint = LINK_TINTS[link % LINK_TINTS.length];
  ctx.save();
  ctx.translate(x - s * 0.5, y - s * 0.42);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,12,26,0.85)';
  ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.03);
  ctx.strokeStyle = tint;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.09, Math.PI * 0.35, Math.PI * 1.65);
  ctx.arc(s * 0.04, 0, s * 0.07, Math.PI * 1.5, Math.PI * 0.5, true);
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.restore();
  const dots = (link % 3) + 1;
  for (let k = 0; k < dots; k++) {
    ctx.beginPath();
    ctx.arc(x - s * 0.62 + k * s * 0.11, y - s * 0.2, s * 0.03, 0, Math.PI * 2);
    ctx.fillStyle = tint;
    ctx.fill();
  }
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k);
  const g = Math.round(((n >> 8) & 255) * k);
  const b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

export function mixHex(a: string, b: string, t: number): string {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((x >> sh) & 255) * (1 - t) + ((y >> sh) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
