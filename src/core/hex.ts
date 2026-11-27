/**
 * Géométrie hexagonale (coordonnées axiales, hexagones « pointe en haut »).
 * Directions : 0 E, 1 NE, 2 NO, 3 O, 4 SO, 5 SE (sens antihoraire à l'écran).
 */

export interface Hex { readonly q: number; readonly r: number }

export const DIRS: readonly Hex[] = [
  { q: 1, r: 0 }, { q: 1, r: -1 }, { q: 0, r: -1 },
  { q: -1, r: 0 }, { q: -1, r: 1 }, { q: 0, r: 1 },
];

export const opposite = (d: number): number => (d + 3) % 6;

export const neighbor = (h: Hex, d: number): Hex => ({ q: h.q + DIRS[d].q, r: h.r + DIRS[d].r });

export const hexKey = (h: Hex): string => `${h.q},${h.r}`;

export const hexDistance = (a: Hex, b: Hex): number => {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
};

/** Toutes les cases d'un hexagone de rayon `radius` centré en (0,0), ordre stable. */
export function hexagon(radius: number): Hex[] {
  const out: Hex[] = [];
  for (let r = -radius; r <= radius; r++) {
    for (let q = -radius; q <= radius; q++) {
      if (Math.abs(q + r) <= radius) out.push({ q, r });
    }
  }
  return out;
}

/** Fait tourner un masque de 6 connecteurs de `steps` crans (sens antihoraire). */
export function rotateMask(mask: number, steps: number): number {
  const s = ((steps % 6) + 6) % 6;
  return ((mask << s) | (mask >> (6 - s))) & 0x3f;
}

export const hasDir = (mask: number, d: number): boolean => (mask & (1 << d)) !== 0;

export const popcount = (mask: number): number => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};

/** Nombre de rotations distinctes d'un ensemble de masques tournant ensemble (1, 2, 3 ou 6). */
export function symmetryPeriod(masks: readonly number[]): number {
  for (const p of [1, 2, 3]) {
    if (6 % p === 0 && masks.every((m) => rotateMask(m, p) === m)) return p;
  }
  return 6;
}

/** Centre d'une case en pixels pour une taille (rayon du cercle circonscrit) donnée. */
export function hexToPixel(h: Hex, size: number): { x: number; y: number } {
  return { x: size * Math.sqrt(3) * (h.q + h.r / 2), y: size * 1.5 * h.r };
}

/** Case contenant le point (x, y) — arrondi cubique. */
export function pixelToHex(x: number, y: number, size: number): Hex {
  const qf = ((Math.sqrt(3) / 3) * x - (1 / 3) * y) / size;
  const rf = ((2 / 3) * y) / size;
  const sf = -qf - rf;
  let q = Math.round(qf);
  let r = Math.round(rf);
  const s = Math.round(sf);
  const dq = Math.abs(q - qf);
  const dr = Math.abs(r - rf);
  const ds = Math.abs(s - sf);
  if (dq > dr && dq > ds) q = -r - s;
  else if (dr > ds) r = -q - s;
  return { q: q + 0, r: r + 0 };
}

/** Angle écran (radians, y vers le bas) de la direction d. */
export const dirAngle = (d: number): number => (-Math.PI / 3) * d;
