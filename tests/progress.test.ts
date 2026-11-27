import { describe, expect, it } from 'vitest';
import { CHAPTERS, allLevelIds, levelId, parseLevelId } from '../src/gen/levels';
import { chapterUnlocked, infiniteUnlocked, levelUnlocked, nextLevel, TO_UNLOCK_NEXT } from '../src/game/progress';
import { freshSave } from '../src/save/save';

describe('progression', () => {
  it('au départ : premier jardin ouvert, trois premiers bassins jouables', () => {
    const s = freshSave();
    expect(chapterUnlocked(s, 0)).toBe(true);
    expect(chapterUnlocked(s, 1)).toBe(false);
    expect([0, 1, 2, 3].map((l) => levelUnlocked(s, 0, l))).toEqual([true, true, true, false]);
    expect(nextLevel(s, 0, -1)).toEqual({ chapter: 0, level: 0 });
    expect(infiniteUnlocked(s)).toBe(false);
  });
  it(`${TO_UNLOCK_NEXT} bassins ouvrent le jardin suivant`, () => {
    const s = freshSave();
    for (let l = 0; l < TO_UNLOCK_NEXT; l++) s.completed[levelId(0, l)] = { taps: 1, seconds: 1, hints: 0 };
    expect(chapterUnlocked(s, 1)).toBe(true);
    expect(chapterUnlocked(s, 2)).toBe(false);
    expect(infiniteUnlocked(s)).toBe(false);
  });
  it('on peut tout finir dans l’ordre proposé', () => {
    const s = freshSave();
    let pos = nextLevel(s, 0, -1);
    let n = 0;
    while (pos && n < 100) {
      s.completed[levelId(pos.chapter, pos.level)] = { taps: 1, seconds: 1, hints: 0 };
      pos = nextLevel(s, pos.chapter, pos.level);
      n++;
    }
    expect(n).toBe(60);
    expect(infiniteUnlocked(s)).toBe(true);
  });
  it('identifiants de bassins', () => {
    expect(parseLevelId('lunes-12')).toEqual({ chapter: 1, level: 11 });
    expect(parseLevelId('lunes-13')).toBeNull();
    expect(parseLevelId('nimporte')).toBeNull();
    expect(allLevelIds()[0]).toBe(`${CHAPTERS[0].id}-1`);
  });
});
