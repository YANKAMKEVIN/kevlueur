import { describe, expect, it } from 'vitest';
import { bloomSchedule, dawn, distanceToSources, flare, lightDelay } from '../src/render/flow';

describe('la lumière qui court', () => {
  it('chaque case plus loin s’allume un peu plus tard, jamais plus de 0,6 s', () => {
    expect(lightDelay(0)).toBe(0);
    expect(lightDelay(1)).toBeGreaterThan(0);
    expect(lightDelay(3)).toBeGreaterThan(lightDelay(2));
    expect(lightDelay(40)).toBe(0.6);
    expect(lightDelay(5, true)).toBe(0);
  });

  it('éclat bref à l’allumage', () => {
    expect(flare(-0.1)).toBe(0);
    expect(flare(0)).toBe(1);
    expect(flare(0.16)).toBeCloseTo(0.5);
    expect(flare(0.5)).toBe(0);
  });

  it('distance aux pierres de lune', () => {
    const cells = [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: 3, r: 0 }, { q: -2, r: 0 }];
    expect(distanceToSources(cells, [{ q: 3, r: 0 }, { q: -2, r: 0 }])).toEqual([2, 2, 0, 0]);
    expect(distanceToSources(cells, [])).toEqual([0, 1, 3, 2]);
  });

  it('les lotus éclosent du plus proche au plus lointain, au rythme de la vague', () => {
    const dist = [0, 5, 1, 3];
    const s = bloomSchedule([1, 2, 3], dist);
    expect(s.map((x) => x.tile)).toEqual([2, 3, 1]);
    expect(s[0]!.at).toBeLessThan(s[2]!.at);
    expect(bloomSchedule([1, 2], dist, true).every((x) => x.at === 0)).toBe(true);
  });

  it('l’aube monte en douceur puis reste', () => {
    expect(dawn(0)).toBe(0);
    expect(dawn(0.8)).toBeGreaterThan(0.3);
    expect(dawn(0.8)).toBeLessThan(0.7);
    expect(dawn(5)).toBe(1);
  });
});
