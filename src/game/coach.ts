/**
 * Premier bassin : il se gagne en un seul geste. Toutes les tuiles sont déjà
 * à leur place sauf une, que la main fantôme désigne ; un appui la remet
 * droite et la lueur rejoint le lotus. Logique pure, sans affichage.
 */
import { Board, type Puzzle } from '../core/puzzle';
import { CLOCKWISE } from './session';

export interface FirstGesture {
  /** Orientations de départ : la solution, sauf la tuile à toucher. */
  readonly rots: readonly number[];
  /** Tuile que la main désigne. */
  readonly tile: number;
}

/** Bassin où se joue le premier geste. */
export const COACH_LEVEL = 'aube-1';

export function firstGesture(puzzle: Puzzle): FirstGesture | null {
  const board = new Board(puzzle);
  let best: { rots: number[]; tile: number; score: number } | null = null;
  for (let i = 0; i < board.size; i++) {
    if (!board.canRotate(i) || board.periods[i] < 2) continue;
    const rots = [...puzzle.solution];
    // Un appui fait tourner de CLOCKWISE : on part donc d'un cran avant la solution.
    for (const j of board.group(i)) rots[j] = (rots[j] - CLOCKWISE + 6) % 6;
    const before = board.evaluate(rots);
    if (before.solved) continue;
    const after = [...rots];
    for (const j of board.group(i)) after[j] = (after[j] + CLOCKWISE) % 6;
    if (!board.evaluate(after).solved) continue;
    // Le meilleur geste : aucun lotus encore éclos, une tuile simple déjà touchée par la lueur.
    const lit = before.light[i].some((l) => l !== 0);
    const score = (before.bloomed === 0 ? 4 : 0) + (puzzle.tiles[i].kind === 'pipe' ? 2 : 0) + (lit ? 1 : 0);
    if (!best || score > best.score) best = { rots, tile: i, score };
  }
  return best && { rots: best.rots, tile: best.tile };
}

/** Appuis nécessaires depuis les orientations données (un bassin sans geste de trop). */
export function parFrom(puzzle: Puzzle, rots: readonly number[]): number {
  const board = new Board(puzzle);
  const done = new Set<number>();
  let n = 0;
  rots.forEach((r, i) => {
    if (!board.canRotate(i) || done.has(i)) return;
    board.group(i).forEach((j) => done.add(j));
    const p = board.periods[i];
    n += (((r - puzzle.solution[i]) % p) + p) % p;
  });
  return n;
}
