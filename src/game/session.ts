/**
 * Une partie sur un bassin : rotations, annulation, indices, victoire.
 * Logique pure, sans affichage, entièrement testable.
 */
import { Board, type Evaluation, type Puzzle } from '../core/puzzle';

/** Un appui fait tourner la tuile d'un cran dans le sens horaire. */
export const CLOCKWISE = 5;

export interface Move {
  readonly tiles: readonly number[];
  readonly delta: number;
}

export interface TapResult {
  readonly turned: readonly number[];
  readonly before: Evaluation;
  readonly after: Evaluation;
  /** Lotus qui viennent d'éclore avec cet appui. */
  readonly bloomedNow: readonly number[];
  readonly solvedNow: boolean;
}

export class Session {
  readonly board: Board;
  readonly rots: number[];
  private history: Move[] = [];
  private evalCache: Evaluation | null = null;
  taps = 0;
  hints = 0;
  /** Tuiles révélées par un indice (dessinées avec un liseré). */
  readonly revealed = new Set<number>();

  constructor(readonly puzzle: Puzzle, initial?: readonly number[]) {
    this.board = new Board(puzzle);
    this.rots = puzzle.tiles.map((_, i) => (initial && Number.isInteger(initial[i]) ? ((initial[i] % 6) + 6) % 6 : 0));
    // Les tuiles scellées gardent toujours leur orientation.
    puzzle.tiles.forEach((t, i) => {
      if (!this.board.canRotate(i)) this.rots[i] = 0;
      if (t.link >= 0) this.rots[i] = this.rots[this.board.group(i)[0]];
    });
  }

  get evaluation(): Evaluation {
    if (!this.evalCache) this.evalCache = this.board.evaluate(this.rots);
    return this.evalCache;
  }

  get solved(): boolean {
    return this.evaluation.solved;
  }

  private turn(tiles: readonly number[], delta: number) {
    for (const j of tiles) this.rots[j] = (this.rots[j] + delta + 6) % 6;
    this.evalCache = null;
  }

  tap(i: number, delta = CLOCKWISE): TapResult | null {
    if (i < 0 || i >= this.board.size || !this.board.canRotate(i) || this.solved) return null;
    const before = this.evaluation;
    const tiles = this.board.group(i);
    this.turn(tiles, delta);
    this.history.push({ tiles, delta });
    this.taps++;
    for (const j of tiles) this.revealed.delete(j);
    const after = this.evaluation;
    const bloomedNow = after.lotusOk.flatMap((ok, j) => (ok && !before.lotusOk[j] ? [j] : []));
    return { turned: tiles, before, after, bloomedNow, solvedNow: after.solved && !before.solved };
  }

  get canUndo(): boolean {
    return this.history.length > 0 && !this.solved;
  }

  /** Annule le dernier geste ; renvoie le mouvement inverse appliqué. */
  undo(): Move | null {
    if (!this.canUndo) return null;
    const last = this.history.pop()!;
    this.turn(last.tiles, -last.delta);
    return { tiles: last.tiles, delta: -last.delta };
  }

  /** Remet toutes les tuiles dans leur orientation de départ. */
  reset() {
    this.rots.fill(0);
    this.history = [];
    this.revealed.clear();
    this.evalCache = null;
  }

  /** Tuiles qui ne sont pas encore dans une orientation gagnante. */
  wrongTiles(): number[] {
    const sol = this.puzzle.solution;
    return this.rots.flatMap((r, i) => {
      if (!this.board.canRotate(i)) return [];
      const p = this.board.periods[i];
      return (r - sol[i]) % p === 0 ? [] : [i];
    });
  }

  /**
   * Indice : place correctement une tuile mal orientée, de préférence
   * voisine de la lumière déjà présente. Renvoie les tuiles tournées.
   */
  hint(): Move | null {
    if (this.solved) return null;
    const wrong = this.wrongTiles();
    if (!wrong.length) return null;
    const ev = this.evaluation;
    const lit = (i: number) => ev.light[i].some((l) => l !== 0);
    const score = (i: number) => (lit(i) ? 2 : 0) + (this.board.neighbors[i].some((j) => j >= 0 && lit(j)) ? 1 : 0);
    wrong.sort((a, b) => score(b) - score(a) || a - b);
    const i = wrong[0];
    const target = this.puzzle.solution[i];
    const p = this.board.periods[i];
    const delta = (((target - this.rots[i]) % p) + p) % p;
    const tiles = this.board.group(i);
    this.turn(tiles, delta);
    this.history.push({ tiles, delta });
    this.hints++;
    for (const j of tiles) this.revealed.add(j);
    return { tiles, delta };
  }

  /** Appuis nécessaires sur chaque tuile pour atteindre des rotations cibles. */
  tapsToReach(target: readonly number[]): Map<number, number> {
    const plan = new Map<number, number>();
    const done = new Set<number>();
    this.rots.forEach((r, i) => {
      if (!this.board.canRotate(i) || done.has(i)) return;
      const group = this.board.group(i);
      group.forEach((j) => done.add(j));
      const p = this.board.periods[i];
      // Chaque appui retire 1 cran (sens horaire).
      const k = (((r - target[i]) % p) + p) % p;
      if (k) plan.set(i, k);
    });
    return plan;
  }
}
