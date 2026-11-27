/** Formes de jardins. */
import { type Hex, hexDistance, hexagon } from '../core/hex';

export type ShapeSpec =
  | { readonly kind: 'hex'; readonly radius: number }
  | { readonly kind: 'rect'; readonly cols: number; readonly rows: number }
  | { readonly kind: 'ring'; readonly radius: number; readonly hole: number }
  | { readonly kind: 'flower'; readonly radius: number };

/** Rectangle de rangées décalées (adapté aux écrans de téléphone en portrait). */
function rect(cols: number, rows: number): Hex[] {
  const out: Hex[] = [];
  const r0 = Math.floor(rows / 2);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const r = row - r0;
      const q = col - Math.floor(cols / 2) - Math.floor((r - (r & 1)) / 2);
      out.push({ q, r });
    }
  }
  return out;
}

export function buildShape(s: ShapeSpec): Hex[] {
  switch (s.kind) {
    case 'hex':
      return hexagon(s.radius);
    case 'rect':
      return rect(s.cols, s.rows);
    case 'ring':
      return hexagon(s.radius).filter((h) => hexDistance(h, { q: 0, r: 0 }) >= s.hole);
    case 'flower': {
      // Hexagone entaillé au milieu de chaque arête extérieure : six pétales.
      const R = s.radius;
      const mid = Math.floor(R / 2);
      return hexagon(R).filter((h) => {
        if (hexDistance(h, { q: 0, r: 0 }) < R) return true;
        const m = Math.min(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r));
        return m !== mid;
      });
    }
  }
}
