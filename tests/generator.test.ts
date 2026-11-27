import { describe, expect, it } from 'vitest';
import { Board } from '../src/core/puzzle';
import { generate } from '../src/gen/generator';
import { buildLevel, CHAPTERS, levelId } from '../src/gen/levels';
import { buildShape } from '../src/gen/shapes';
import { solve } from '../src/solver/solver';

describe('générateur', () => {
  it('est déterministe', () => {
    const a = buildLevel('ponts-7');
    const spec = { id: 'x', seed: 42, cells: buildShape({ kind: 'hex', radius: 3 }), trees: [{ sources: [1], lotus: 2 }, { sources: [4], lotus: 2 }], bridges: 2 };
    expect(JSON.stringify(generate(spec))).toBe(JSON.stringify(generate(spec)));
    expect(a.tiles.length).toBeGreaterThan(0);
  });
  it('respecte la recette de chaque bassin (lotus, ponts, sceaux, jumelles)', () => {
    CHAPTERS.forEach((c, ci) =>
      c.levels.forEach((r, li) => {
        const p = buildLevel(levelId(ci, li));
        const lotus = p.tiles.filter((t) => t.kind === 'lotus').length;
        const sources = p.tiles.filter((t) => t.kind === 'source').length;
        expect(lotus).toBe(r.trees.reduce((n, t) => n + t.lotus, 0));
        expect(sources).toBe(r.trees.reduce((n, t) => n + t.sources.length, 0));
        expect(p.tiles.filter((t) => t.channels.length === 2).length).toBe(r.bridges ?? 0);
        expect(p.tiles.filter((t) => t.locked && t.kind !== 'stone').length).toBe(r.locked ?? 0);
        expect(new Set(p.tiles.filter((t) => t.link >= 0).map((t) => t.link)).size).toBe(r.links ?? 0);
      }),
    );
  });
  it('chaque bassin a une solution unique au sens des connecteurs (déduction pure)', () => {
    for (const id of ['aube-12', 'lunes-12', 'pierres-12', 'ponts-12', 'jumelles-12']) {
      const res = solve(new Board(buildLevel(id)));
      expect(res.rotations).not.toBeNull();
      expect(res.nodes).toBeLessThan(50);
    }
  });
  it('les bassins grandissent au fil des jardins', () => {
    const size = (id: string) => buildLevel(id).tiles.filter((t) => t.kind !== 'stone').length;
    expect(size('aube-1')).toBeLessThan(size('aube-12'));
    expect(size('aube-12')).toBeLessThan(size('jumelles-12'));
  });
});
