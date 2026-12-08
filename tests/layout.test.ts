import { describe, expect, it } from 'vitest';
import { hexagon } from '../src/core/hex';
import { cellAt, cellCenter, fitLayout, liftArea, liftEase } from '../src/render/layout';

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

describe('le jardin remonte au-dessus de la feuille de réussite', () => {
  const base = { top: 90, bottom: 110 };
  it('garde sa place au départ et finit juste au-dessus de la feuille', () => {
    expect(liftArea(base, 400, 840, 0)).toEqual(base);
    const fin = liftArea(base, 400, 840, 1);
    expect(fin.top).toBe(90);
    expect(840 - fin.bottom).toBe(400 - 12);
  });
  it('monte sans à-coup et sans jamais redescendre', () => {
    let prev = base.bottom;
    for (let k = 0; k <= 1.0001; k += 0.05) {
      const b = liftArea(base, 400, 840, k).bottom;
      expect(b).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = b;
    }
    expect(liftEase(0.5)).toBeGreaterThan(0.5);
    expect(liftEase(-1)).toBe(0);
    expect(liftEase(2)).toBe(1);
  });
  it('ne descend pas si la feuille est plus basse que les outils', () => {
    expect(liftArea(base, 800, 840, 1).bottom).toBe(110);
  });
  it('laisse toujours au moins 120 px au jardin, même téléphone couché', () => {
    const r = liftArea({ top: 60, bottom: 60 }, 100, 400, 1);
    expect(400 - r.top - r.bottom).toBeGreaterThanOrEqual(120);
  });
});
