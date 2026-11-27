import { describe, expect, it } from 'vitest';
import { DIRS, hexagon, hexDistance, hexToPixel, neighbor, opposite, pixelToHex, popcount, rotateMask, symmetryPeriod } from '../src/core/hex';

describe('géométrie hexagonale', () => {
  it('les directions opposées s’annulent', () => {
    for (let d = 0; d < 6; d++) {
      const o = DIRS[opposite(d)];
      expect(DIRS[d].q + o.q).toBe(0);
      expect(DIRS[d].r + o.r).toBe(0);
    }
  });
  it('un hexagone de rayon r compte 3r(r+1)+1 cases', () => {
    for (const r of [0, 1, 2, 3, 4]) expect(hexagon(r).length).toBe(3 * r * (r + 1) + 1);
  });
  it('les voisins sont à distance 1', () => {
    const c = { q: 2, r: -1 };
    for (let d = 0; d < 6; d++) expect(hexDistance(c, neighbor(c, d))).toBe(1);
  });
  it('la rotation de masque est cyclique et conserve le nombre de connecteurs', () => {
    for (let m = 0; m < 64; m++) {
      expect(rotateMask(m, 6)).toBe(m);
      expect(rotateMask(rotateMask(m, 2), -2)).toBe(m);
      expect(popcount(rotateMask(m, 1))).toBe(popcount(m));
    }
    expect(rotateMask(0b000001, 1)).toBe(0b000010);
    expect(rotateMask(0b100000, 1)).toBe(0b000001);
  });
  it('calcule la période de symétrie', () => {
    expect(symmetryPeriod([0b001001])).toBe(3);
    expect(symmetryPeriod([0b010101])).toBe(2);
    expect(symmetryPeriod([0b111111])).toBe(1);
    expect(symmetryPeriod([0b000011])).toBe(6);
    expect(symmetryPeriod([0b001001, 0b010010])).toBe(3);
  });
  it('pixel ↔ case aller-retour', () => {
    for (const h of hexagon(4)) {
      const p = hexToPixel(h, 30);
      expect(pixelToHex(p.x + 3, p.y - 4, 30)).toEqual(h);
    }
  });
  it('la direction 1 (NE) pointe vers le haut à droite à l’écran', () => {
    const p = hexToPixel(DIRS[1], 10);
    expect(p.x).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(0);
  });
});
