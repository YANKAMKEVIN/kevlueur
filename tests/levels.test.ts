import { describe, expect, it } from 'vitest';
import { Board, validatePuzzle } from '../src/core/puzzle';
import { allLevelIds, buildInfinite, buildLevel, TOTAL_LEVELS } from '../src/gen/levels';
import { solve } from '../src/solver/solver';

describe('les 60 bassins', () => {
  const ids = allLevelIds();
  it('compte 60 bassins aux identifiants uniques', () => {
    expect(ids.length).toBe(60);
    expect(TOTAL_LEVELS).toBe(60);
    expect(new Set(ids).size).toBe(60);
  });
  for (const id of ids) {
    it(`${id} : bien formé, mélangé, soluble sans regarder la solution`, () => {
      const p = buildLevel(id);
      expect(validatePuzzle(p)).toEqual([]);
      const b = new Board(p);
      expect(b.evaluate(p.solution).solved).toBe(true);
      expect(b.evaluate(p.tiles.map(() => 0)).solved).toBe(false);
      const res = solve(b);
      expect(res.rotations).not.toBeNull();
      expect(b.evaluate(res.rotations!).solved).toBe(true);
    });
  }
});

describe('jardin infini', () => {
  it('génère 100 bassins solubles', () => {
    for (let n = 0; n < 100; n++) {
      const p = buildInfinite(n);
      const b = new Board(p);
      expect(validatePuzzle(p)).toEqual([]);
      expect(solve(b).rotations).not.toBeNull();
    }
  });
});
