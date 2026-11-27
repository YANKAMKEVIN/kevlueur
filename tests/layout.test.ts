import { describe, expect, it } from 'vitest';
import { hexagon } from '../src/core/hex';
import { cellAt, cellCenter, fitLayout } from '../src/render/layout';

describe('mise en page', () => {
  it('le jardin tient dans la zone et chaque centre retombe sur sa case', () => {
    const cells = hexagon(4);
    const area = { x: 10, y: 80, w: 370, h: 600 };
    const l = fitLayout(cells, area);
    for (const c of cells) {
      const p = cellCenter(l, c);
      expect(p.x).toBeGreaterThanOrEqual(area.x);
      expect(p.x).toBeLessThanOrEqual(area.x + area.w);
      expect(p.y).toBeGreaterThanOrEqual(area.y);
      expect(p.y).toBeLessThanOrEqual(area.y + area.h);
      expect(cellAt(l, p.x, p.y)).toEqual(c);
    }
    expect(l.size).toBeGreaterThan(18);
  });
  it('la taille est plafonnée sur grand écran', () => {
    const l = fitLayout(hexagon(1), { x: 0, y: 0, w: 2000, h: 2000 }, 60);
    expect(l.size).toBe(60);
  });
});
