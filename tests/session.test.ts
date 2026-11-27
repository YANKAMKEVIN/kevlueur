import { describe, expect, it } from 'vitest';
import { Board } from '../src/core/puzzle';
import { Session } from '../src/game/session';
import { buildLevel } from '../src/gen/levels';
import { solve } from '../src/solver/solver';

describe('partie', () => {
  it('un appui tourne la tuile et ses jumelles, l’annulation revient en arrière', () => {
    const p = buildLevel('jumelles-3');
    const s = new Session(p);
    const linked = p.tiles.findIndex((t) => t.link >= 0);
    const group = s.board.group(linked);
    expect(group.length).toBe(2);
    const before = [...s.rots];
    const res = s.tap(linked)!;
    expect(res.turned).toEqual(group);
    for (const j of group) expect(s.rots[j]).toBe((before[j] + 5) % 6);
    expect(s.taps).toBe(1);
    s.undo();
    expect(s.rots).toEqual(before);
  });
  it('les tuiles scellées et les nénuphars ignorent les appuis', () => {
    const p = buildLevel('pierres-2');
    const s = new Session(p);
    const locked = p.tiles.findIndex((t) => t.locked && t.kind !== 'stone');
    const stone = p.tiles.findIndex((t) => t.kind === 'stone');
    expect(s.tap(locked)).toBeNull();
    expect(s.tap(stone)).toBeNull();
    expect(s.taps).toBe(0);
  });
  it('suivre le plan du solveur résout le bassin et fait éclore tous les lotus', () => {
    const p = buildLevel('lunes-8');
    const s = new Session(p);
    const target = solve(new Board(p)).rotations!;
    let bloomedEvents = 0;
    let solvedEvents = 0;
    for (const [i, k] of s.tapsToReach(target)) {
      for (let n = 0; n < k; n++) {
        const r = s.tap(i);
        if (!r) continue;
        bloomedEvents += r.bloomedNow.length;
        if (r.solvedNow) solvedEvents++;
      }
    }
    expect(s.solved).toBe(true);
    expect(solvedEvents).toBe(1);
    expect(bloomedEvents).toBeGreaterThanOrEqual(1);
    expect(s.tap(0)).toBeNull();
  });
  it('les indices finissent par résoudre n’importe quel bassin', () => {
    for (const id of ['aube-12', 'ponts-9', 'jumelles-12']) {
      const s = new Session(buildLevel(id));
      let guard = 0;
      while (!s.solved && guard++ < 200) s.hint();
      expect(s.solved).toBe(true);
      expect(s.hints).toBeGreaterThan(0);
    }
  });
  it('reprend une partie depuis des rotations sauvegardées', () => {
    const p = buildLevel('aube-5');
    const s1 = new Session(p);
    s1.tap(3);
    s1.tap(4);
    const s2 = new Session(p, s1.rots);
    expect(s2.rots).toEqual(s1.rots);
    s2.reset();
    expect(s2.rots.every((r) => r === 0)).toBe(true);
  });
});
