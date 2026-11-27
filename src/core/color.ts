/**
 * Couleurs de lumière : un masque de 3 bits (rouge 1, vert 2, bleu 4),
 * mélange additif par union. 7 = lumière blanche.
 */

export type Light = number;

export const RED = 1;
export const GREEN = 2;
export const BLUE = 4;
export const WHITE = 7;

export interface LightInfo {
  readonly name: string;
  readonly hex: string;
  /** Glyphe pour le mode daltonien. */
  readonly glyph: string;
}

export const LIGHTS: Record<number, LightInfo> = {
  0: { name: 'obscurité', hex: '#1b2238', glyph: '' },
  1: { name: 'corail', hex: '#ff8a78', glyph: '▲' },
  2: { name: 'jade', hex: '#7ef0b0', glyph: '●' },
  3: { name: 'ambre', hex: '#ffd36e', glyph: '▲●' },
  4: { name: 'azur', hex: '#7fb4ff', glyph: '■' },
  5: { name: 'orchidée', hex: '#e59cff', glyph: '▲■' },
  6: { name: 'lagon', hex: '#74ecef', glyph: '●■' },
  7: { name: 'lune', hex: '#fff6e4', glyph: '✦' },
};

export const mix = (a: Light, b: Light): Light => (a | b) & WHITE;

export const isLight = (v: unknown): v is Light =>
  typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 7;

export function lightHex(l: Light): string {
  return LIGHTS[l & 7].hex;
}

/** Composantes RVB 0..255 d'une lumière (pour les dégradés). */
export function lightRgb(l: Light): [number, number, number] {
  const h = lightHex(l);
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}
