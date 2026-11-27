import { describe, expect, it } from 'vitest';
import { BLUE, RED, WHITE, mix } from '../src/core/color';
import { Board, type Puzzle, type Tile, validatePuzzle } from '../src/core/puzzle';

const tile = (q: number, r: number, kind: Tile['kind'], channels: number[], light = 0, extra: Partial<Tile> = {}): Tile => ({
  cell: { q, r }, kind, channels, light, locked: false, link: -1, ...extra,
});

/** Source (0,0) → tuyau (1,0) → lotus (2,0), alignés vers l'est. */
function line(lotusColor = WHITE, srcColor = WHITE): Puzzle {
  return {
    id: 'test',
    tiles: [tile(0, 0, 'source', [0b000001], srcColor), tile(1, 0, 'pipe', [0b001001]), tile(2, 0, 'lotus', [0b001000], lotusColor)],
    solution: [0, 0, 0],
  };
}

describe('évaluation de la lumière', () => {
  it('une ligne bien orientée est résolue', () => {
    const b = new Board(line());
    const ev = b.evaluate([0, 0, 0]);
    expect(ev.solved).toBe(true);
    expect(ev.bloomed).toBe(1);
    expect(ev.light[2][0]).toBe(WHITE);
  });
  it('un connecteur vers le vide est une fuite', () => {
    const b = new Board(line());
    const ev = b.evaluate([0, 1, 0]);
    expect(ev.solved).toBe(false);
    expect(ev.leaks[1]).toBeGreaterThan(0);
    expect(ev.light[2][0]).toBe(0);
  });
  it('un lotus de la mauvaise couleur ne fleurit pas', () => {
    const b = new Board(line(BLUE, RED));
    const ev = b.evaluate([0, 0, 0]);
    expect(ev.light[2][0]).toBe(RED);
    expect(ev.lotusOk[2]).toBe(false);
    expect(ev.solved).toBe(false);
  });
  it('les couleurs se mélangent par union', () => {
    expect(mix(RED, BLUE)).toBe(5);
    expect(mix(5, 2)).toBe(WHITE);
  });
  it('deux sources reliées mélangent leur lumière', () => {
    const p: Puzzle = {
      id: 'mix',
      tiles: [tile(0, 0, 'source', [0b000001], RED), tile(1, 0, 'pipe', [0b101001]), tile(2, 0, 'source', [0b001000], BLUE), tile(1, 1, 'lotus', [0b000100], 5)],
      solution: [0, 0, 0, 0],
    };
    // (1,0) relie O, E et SE ; le lotus (1,1) regarde vers NO.
    const ev = new Board(p).evaluate([0, 0, 0, 0]);
    expect(ev.light[3][0]).toBe(5);
    expect(ev.solved).toBe(true);
  });
  it('les canaux d’un pont ne communiquent pas', () => {
    const p: Puzzle = {
      id: 'pont',
      tiles: [
        tile(0, 0, 'pipe', [0b001001, 0b010010]),
        tile(-1, 0, 'source', [0b000001], RED),
        tile(1, 0, 'lotus', [0b001000], RED),
        tile(1, -1, 'source', [0b010000], BLUE),
        tile(-1, 1, 'lotus', [0b000010], BLUE),
      ],
      solution: [0, 0, 0, 0, 0],
    };
    expect(validatePuzzle(p)).toEqual([]);
    const ev = new Board(p).evaluate([0, 0, 0, 0, 0]);
    expect(ev.light[0]).toEqual([RED, BLUE]);
    expect(ev.solved).toBe(true);
  });
  it('les tuiles jumelles forment un groupe et les scellées ne tournent pas', () => {
    const p: Puzzle = {
      id: 'g',
      tiles: [tile(0, 0, 'pipe', [3], 0, { link: 0 }), tile(1, 0, 'pipe', [5], 0, { link: 0 }), tile(2, 0, 'pipe', [9], 0, { locked: true })],
      solution: [0, 0, 0],
    };
    const b = new Board(p);
    expect(b.group(0)).toEqual([0, 1]);
    expect(b.canRotate(2)).toBe(false);
  });
  it('validatePuzzle repère les défauts', () => {
    const bad: Puzzle = { id: 'x', tiles: [tile(0, 0, 'lotus', [3], 1), tile(0, 0, 'stone', [1])], solution: [0] };
    const errs = validatePuzzle(bad);
    expect(errs.length).toBeGreaterThanOrEqual(3);
  });
});
