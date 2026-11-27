/**
 * Solveur par propagation de contraintes (AC-3) et recherche en profondeur.
 * Il ne lit jamais la solution enregistrée : il part des tuiles telles
 * qu'on les voit, comme un joueur. Sert au bot de parcours et aux tests.
 */
import { hasDir, opposite, rotateMask } from '../core/hex';
import type { Board } from '../core/puzzle';

export interface SolveResult {
  readonly rotations: number[] | null;
  readonly nodes: number;
}

interface Edge {
  readonly a: number;
  readonly da: number;
  readonly b: number;
}

export function solve(board: Board, budget = 200_000, fixed?: ReadonlyMap<number, number>): SolveResult {
  const tiles = board.puzzle.tiles;
  const n = tiles.length;
  // Variables : une par tuile tournante isolée ou par groupe de jumelles.
  const varOf = new Array<number>(n).fill(-1);
  const members: number[][] = [];
  const period: number[] = [];
  for (let i = 0; i < n; i++) {
    if (tiles[i].kind === 'stone' || varOf[i] >= 0) continue;
    const g = board.canRotate(i) ? board.group(i) : [i];
    const v = members.length;
    members.push([...g]);
    period.push(board.canRotate(i) ? board.periods[i] : 1);
    for (const j of g) varOf[j] = v;
  }
  const V = members.length;
  const union = (i: number, r: number) => tiles[i].channels.reduce((m, c) => m | rotateMask(c, r), 0);
  const conn: number[][] = tiles.map((_, i) => [0, 1, 2, 3, 4, 5].map((r) => union(i, r)));

  let domain = new Array<number>(V);
  for (let v = 0; v < V; v++) {
    let dm = 0;
    for (let r = 0; r < period[v]; r++) {
      const ok = members[v].every((i) =>
        [0, 1, 2, 3, 4, 5].every((d) => {
          const j = board.neighbors[i][d];
          const open = j < 0 || tiles[j].kind === 'stone';
          return !(open && hasDir(conn[i][r], d));
        }),
      );
      if (ok) dm |= 1 << r;
    }
    const f = fixed?.get(members[v][0]);
    if (f !== undefined) dm &= 1 << (f % period[v]);
    domain[v] = dm;
  }

  // Contraintes entre variables voisines.
  const edgesBetween = new Map<number, Edge[]>();
  const adj: Set<number>[] = Array.from({ length: V }, () => new Set<number>());
  const selfEdges: Edge[][] = Array.from({ length: V }, () => []);
  for (let i = 0; i < n; i++) {
    if (varOf[i] < 0) continue;
    for (let d = 0; d < 3; d++) {
      const j = board.neighbors[i][d];
      if (j < 0 || varOf[j] < 0) continue;
      const x = varOf[i];
      const y = varOf[j];
      if (x === y) {
        selfEdges[x].push({ a: i, da: d, b: j });
        continue;
      }
      const key = x < y ? x * V + y : y * V + x;
      const list = edgesBetween.get(key) ?? [];
      list.push(x < y ? { a: i, da: d, b: j } : { a: j, da: opposite(d), b: i });
      edgesBetween.set(key, list);
      adj[x].add(y);
      adj[y].add(x);
    }
  }
  for (let v = 0; v < V; v++) {
    for (const e of selfEdges[v]) {
      for (let r = 0; r < 6; r++) {
        if (hasDir(conn[e.a][r], e.da) !== hasDir(conn[e.b][r], opposite(e.da))) domain[v] &= ~(1 << r);
      }
    }
  }

  const compatible = (x: number, rx: number, y: number, ry: number): boolean => {
    const lo = Math.min(x, y);
    const edges = edgesBetween.get(lo * V + Math.max(x, y))!;
    const rlo = x === lo ? rx : ry;
    const rhi = x === lo ? ry : rx;
    for (const e of edges) {
      if (hasDir(conn[e.a][rlo], e.da) !== hasDir(conn[e.b][rhi], opposite(e.da))) return false;
    }
    return true;
  };

  const propagate = (dom: number[], start: number[]): boolean => {
    const queue = start.slice();
    const inQ = new Set(queue);
    while (queue.length) {
      const x = queue.shift()!;
      inQ.delete(x);
      for (const y of adj[x]) {
        let ny = 0;
        for (let ry = 0; ry < period[y]; ry++) {
          if (!(dom[y] & (1 << ry))) continue;
          for (let rx = 0; rx < period[x]; rx++) {
            if (dom[x] & (1 << rx) && compatible(x, rx, y, ry)) {
              ny |= 1 << ry;
              break;
            }
          }
        }
        if (ny !== dom[y]) {
          if (!ny) return false;
          dom[y] = ny;
          if (!inQ.has(y)) {
            queue.push(y);
            inQ.add(y);
          }
        }
      }
    }
    return true;
  };

  let count = 0;
  const toRotations = (dom: number[]): number[] => {
    const rots = new Array<number>(n).fill(0);
    for (let v = 0; v < V; v++) {
      const r = Math.log2(dom[v] & -dom[v]);
      for (const i of members[v]) rots[i] = r;
    }
    return rots;
  };

  const search = (dom: number[]): number[] | null => {
    if (++count > budget) return null;
    let best = -1;
    let bestSize = 99;
    for (let v = 0; v < V; v++) {
      const s = popcnt(dom[v]);
      if (s === 0) return null;
      if (s > 1 && s < bestSize) {
        best = v;
        bestSize = s;
      }
    }
    if (best < 0) {
      const rots = toRotations(dom);
      return board.evaluate(rots).solved ? rots : null;
    }
    for (let r = 0; r < period[best]; r++) {
      if (!(dom[best] & (1 << r))) continue;
      const next = dom.slice();
      next[best] = 1 << r;
      if (!propagate(next, [best])) continue;
      const res = search(next);
      if (res) return res;
      if (count > budget) return null;
    }
    return null;
  };

  if (domain.some((d) => d === 0) || !propagate(domain, [...Array(V).keys()])) return { rotations: null, nodes: 0 };
  domain = domain.slice();
  const rotations = search(domain);
  return { rotations, nodes: count };
}

function popcnt(x: number): number {
  let c = 0;
  for (let m = x; m; m &= m - 1) c++;
  return c;
}
