/** Placement du jardin à l'écran : taille des tuiles et origine. */
import { type Hex, hexToPixel, pixelToHex } from '../core/hex';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Layout {
  readonly size: number;
  readonly ox: number;
  readonly oy: number;
}

const SQ3 = Math.sqrt(3);

/** Ajuste des cases hexagonales dans un rectangle, centrées, avec une taille plafonnée. */
export function fitLayout(cells: readonly Hex[], area: Rect, maxSize = 62): Layout {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const c of cells) {
    const p = hexToPixel(c, 1);
    minX = Math.min(minX, p.x - SQ3 / 2);
    maxX = Math.max(maxX, p.x + SQ3 / 2);
    minY = Math.min(minY, p.y - 1);
    maxY = Math.max(maxY, p.y + 1);
  }
  if (!isFinite(minX)) return { size: 1, ox: area.x + area.w / 2, oy: area.y + area.h / 2 };
  const w = maxX - minX;
  const h = maxY - minY;
  const size = Math.max(8, Math.min(maxSize, area.w / w, area.h / h));
  const ox = area.x + area.w / 2 - ((minX + maxX) / 2) * size;
  const oy = area.y + area.h / 2 - ((minY + maxY) / 2) * size;
  return { size, ox, oy };
}

export function cellCenter(l: Layout, c: Hex): { x: number; y: number } {
  const p = hexToPixel(c, l.size);
  return { x: l.ox + p.x, y: l.oy + p.y };
}

export function cellAt(l: Layout, x: number, y: number): Hex {
  return pixelToHex(x - l.ox, y - l.oy, l.size);
}

/** Marges du jardin à l'écran : espace réservé en haut (bandeau) et en bas (outils ou feuille). */
export interface Insets {
  readonly top: number;
  readonly bottom: number;
}

/** Durée de la montée du jardin quand la feuille de réussite s'ouvre (ms). */
export const LIFT_MS = 520;

/** Montée douce (easeOutCubic) : file au départ, se pose sans à-coup. */
export function liftEase(k: number): number {
  const t = Math.max(0, Math.min(1, k));
  return 1 - (1 - t) ** 3;
}

/**
 * Le jardin remonte au-dessus de la feuille de réussite (version 1.5) : à k = 0 il garde sa place,
 * à k = 1 il tient entier entre le bandeau et le haut de la feuille. Il ne descend jamais et garde
 * au moins `minH` pixels de haut, même si la feuille est très haute (téléphone couché).
 */
export function liftArea(base: Insets, sheetTop: number, viewH: number, k: number, gap = 12, minH = 120): Insets {
  const room = Math.max(0, viewH - base.top - minH);
  const target = Math.min(room, Math.max(base.bottom, viewH - sheetTop + gap));
  return { top: base.top, bottom: base.bottom + (target - base.bottom) * liftEase(k) };
}
