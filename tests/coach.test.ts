import { describe, expect, it } from 'vitest';
import { Board } from '../src/core/puzzle';
import { COACH_LEVEL, firstGesture, parFrom } from '../src/game/coach';
import { Session } from '../src/game/session';
import { CHAPTERS, allLevelIds, buildLevel, levelId } from '../src/gen/levels';

describe('premier geste', () => {
  it('le premier bassin de la campagne est celui du premier geste', () => {
    expect(COACH_LEVEL).toBe(levelId(0, 0));
  });
  it('le premier bassin se gagne en un seul appui sur la tuile désignée', () => {
    const p = buildLevel(COACH_LEVEL);
    const g = firstGesture(p)!;
    expect(g).not.toBeNull();
    const s = new Session(p, g.rots);
    expect(s.solved).toBe(false);
    expect(s.evaluation.bloomed).toBe(0);
    expect(parFrom(p, s.rots)).toBe(1);
    const res = s.tap(g.tile)!;
    expect(res.solvedNow).toBe(true);
    expect(res.bloomedNow.length).toBe(s.evaluation.lotusTotal);
  });
  it('toute autre tuile laisse le bassin ouvert : la main ne ment pas', () => {
    const p = buildLevel(COACH_LEVEL);
    const g = firstGesture(p)!;
    const board = new Board(p);
    for (let i = 0; i < board.size; i++) {
      if (i === g.tile || !board.canRotate(i) || board.periods[i] < 2) continue;
      const s = new Session(p, g.rots);
      expect(s.tap(i)?.solvedNow, `tuile ${i}`).toBe(false);
    }
  });
  it('un premier geste existe pour chacun des 60 bassins, jumelles comprises', () => {
    for (const id of allLevelIds()) {
      const p = buildLevel(id);
      const g = firstGesture(p)!;
      expect(g, id).not.toBeNull();
      const s = new Session(p, g.rots);
      expect(s.tap(g.tile)?.solvedNow, id).toBe(true);
    }
  });
  it('le pair compte les appuis restants, zéro une fois le bassin apaisé', () => {
    const p = buildLevel('aube-3');
    expect(parFrom(p, p.solution)).toBe(0);
    const s = new Session(p);
    const par = parFrom(p, s.rots);
    expect(par).toBeGreaterThan(0);
    let n = 0;
    for (const [i, k] of s.tapsToReach(p.solution)) for (let j = 0; j < k; j++, n++) s.tap(i);
    expect(n).toBe(par);
    expect(s.solved).toBe(true);
  });
  it('chaque jardin a sa consigne courte (une ligne sous le titre)', () => {
    for (const c of CHAPTERS) {
      expect(c.tip.length, c.id).toBeGreaterThan(20);
      expect(c.tip.length, c.id).toBeLessThanOrEqual(72);
    }
  });
});
