/**
 * Générateur de jardins : fait pousser une forêt de canaux de lumière
 * couvrant le jardin, jette des ponts de verre entre arbres, place pierres
 * de lune et lotus sur les extrémités, puis mélange les orientations.
 * Chaque niveau est soluble par construction.
 */
import { type Light, mix } from '../core/color';
import { type Hex, hexDistance, hexKey, neighbor, opposite, popcount, rotateMask, symmetryPeriod } from '../core/hex';
import { Board, type Puzzle, type Tile, type TileKind } from '../core/puzzle';
import { Rng } from '../core/rng';

export interface TreeSpec {
  readonly sources: readonly Light[];
  readonly lotus: number;
}

export interface GenSpec {
  readonly id: string;
  readonly seed: number;
  readonly cells: readonly Hex[];
  readonly trees: readonly TreeSpec[];
  /** Trous (pierres) semés au hasard avant la pousse. */
  readonly stones?: number;
  /** Ponts de verre (deux canaux qui se croisent sans se toucher). */
  readonly bridges?: number;
  /** Tuiles scellées dans leur bonne orientation. */
  readonly locked?: number;
  /** Paires de tuiles jumelles. */
  readonly links?: number;
}

const MAX_ATTEMPTS = 400;

export function generate(spec: GenSpec): Puzzle {
  for (let a = 0; a < MAX_ATTEMPTS; a++) {
    const p = attempt(spec, new Rng(spec.seed + a * 7919));
    if (p) return p;
  }
  throw new Error(`Impossible de générer le jardin ${spec.id}`);
}

const isSingle = (m: number): boolean => m !== 0 && (m & (m - 1)) === 0;

/** Forêt couvrante : masque de connecteurs et arbre de chaque case. */
interface Forest {
  readonly cells: readonly Hex[];
  readonly at: (h: Hex) => number;
  readonly stone: boolean[];
  readonly tree: number[];
  readonly mask: number[];
  /** Second canal (pont) : masque, ou 0. */
  readonly bridge: number[];
  readonly bridgeTree: number[];
}

function growForest(spec: GenSpec, rng: Rng): Forest | null {
  const cells = spec.cells.slice();
  const idx = new Map<string, number>();
  cells.forEach((c, i) => idx.set(hexKey(c), i));
  const at = (h: Hex): number => idx.get(hexKey(h)) ?? -1;
  const n = cells.length;
  const stone = new Array<boolean>(n).fill(false);
  const order = rng.shuffle([...Array(n).keys()]);
  for (let k = 0; k < Math.min(spec.stones ?? 0, n); k++) stone[order[k]] = true;

  const T = spec.trees.length;
  const seeds: number[] = [];
  for (const i of rng.shuffle([...Array(n).keys()])) {
    if (seeds.length >= T) break;
    if (stone[i]) continue;
    const minD = seeds.reduce((m, s) => Math.min(m, hexDistance(cells[s], cells[i])), 99);
    if (minD >= 2) seeds.push(i);
  }
  if (seeds.length < T) return null;

  const tree = new Array<number>(n).fill(-1);
  const mask = new Array<number>(n).fill(0);
  const frontier: [number, number][][] = seeds.map(() => []);
  const claim = (c: number, t: number) => {
    tree[c] = t;
    for (let d = 0; d < 6; d++) frontier[t].push([c, d]);
  };
  seeds.forEach((s, t) => claim(s, t));

  // Pousse en tourniquet : chaque arbre gagne une case à son tour.
  let active = true;
  while (active) {
    active = false;
    for (let t = 0; t < T; t++) {
      const f = frontier[t];
      while (f.length) {
        const k = rng.int(f.length);
        const [u, d] = f[k];
        f[k] = f[f.length - 1];
        f.pop();
        const v = at(neighbor(cells[u], d));
        if (v < 0 || stone[v] || tree[v] >= 0) continue;
        claim(v, t);
        mask[u] |= 1 << d;
        mask[v] |= 1 << opposite(d);
        active = true;
        break;
      }
    }
  }
  for (let i = 0; i < n; i++) if (tree[i] < 0) stone[i] = true;
  return { cells, at, stone, tree, mask, bridge: new Array(n).fill(0), bridgeTree: new Array(n).fill(-1) };
}

/** Chemin (liste de cases) entre a et b dans l'arbre, via les connecteurs. */
function treePath(f: Forest, a: number, b: number): number[] | null {
  const prev = new Map<number, number>([[a, -1]]);
  const queue = [a];
  while (queue.length) {
    const u = queue.shift()!;
    if (u === b) break;
    for (let d = 0; d < 6; d++) {
      if (!(f.mask[u] & (1 << d))) continue;
      const v = f.at(neighbor(f.cells[u], d));
      if (v < 0 || prev.has(v) || f.tree[v] !== f.tree[a]) continue;
      prev.set(v, u);
      queue.push(v);
    }
  }
  if (!prev.has(b)) return null;
  const path: number[] = [];
  for (let c = b; c !== -1; c = prev.get(c)!) path.push(c);
  return path.reverse();
}

const dirTo = (f: Forest, u: number, v: number): number => {
  for (let d = 0; d < 6; d++) if (f.at(neighbor(f.cells[u], d)) === v) return d;
  return -1;
};

/**
 * Pont de verre : une case droite de l'arbre A est traversée par l'arbre B.
 * On relie les deux voisins B à travers le pont et on coupe une arête du
 * cycle ainsi créé, pour que B reste un arbre.
 */
function addBridges(f: Forest, count: number, rng: Rng): number {
  let made = 0;
  for (const x of rng.shuffle([...f.cells.keys()])) {
    if (made >= count) break;
    if (f.stone[x] || f.bridge[x]) continue;
    const m = f.mask[x];
    if (popcount(m) !== 2) continue;
    const near = [0, 1, 2, 3, 4, 5].map((d) => f.at(neighbor(f.cells[x], d)));
    if (near.some((j) => j >= 0 && f.bridge[j])) continue;
    for (const b of rng.shuffle([0, 1, 2].filter((ax) => !(m & ((1 << ax) | (1 << (ax + 3))))))) {
      const y1 = near[b];
      const y2 = near[b + 3];
      if (y1 < 0 || y2 < 0 || f.stone[y1] || f.stone[y2]) continue;
      if (f.tree[y1] !== f.tree[y2]) continue;
      const path = treePath(f, y1, y2);
      if (!path || path.length < 2) continue;
      const k = rng.int(path.length - 1);
      const u = path[k];
      const v = path[k + 1];
      const d = dirTo(f, u, v);
      f.mask[u] &= ~(1 << d);
      f.mask[v] &= ~(1 << opposite(d));
      f.mask[y1] |= 1 << opposite(b);
      f.mask[y2] |= 1 << b;
      f.bridge[x] = (1 << b) | (1 << (b + 3));
      f.bridgeTree[x] = f.tree[y1];
      made++;
      break;
    }
  }
  return made;
}

function attempt(spec: GenSpec, rng: Rng): Puzzle | null {
  const f = growForest(spec, rng);
  if (!f) return null;
  if (addBridges(f, spec.bridges ?? 0, rng) < (spec.bridges ?? 0)) return null;
  const n = f.cells.length;

  // Pierres de lune et lotus sur les extrémités (cases de degré 1, hors ponts).
  const T = spec.trees.length;
  const kind: { kind: TileKind; light: Light }[] = Array.from({ length: n }, () => ({ kind: 'pipe', light: 0 }));
  for (let t = 0; t < T; t++) {
    const tr = spec.trees[t];
    const lv = rng.shuffle([...Array(n).keys()].filter((i) => !f.stone[i] && f.tree[i] === t && !f.bridge[i] && isSingle(f.mask[i])));
    if (lv.length < tr.sources.length + tr.lotus) return null;
    const srcs = lv.slice(0, tr.sources.length);
    // Les lotus : parmi les extrémités les plus éloignées des pierres de lune.
    const dist = (i: number) => Math.min(...srcs.map((s) => hexDistance(f.cells[s], f.cells[i])));
    const rest = lv.slice(tr.sources.length).sort((x, y) => dist(y) - dist(x));
    const pool = rest.slice(0, Math.max(tr.lotus, Math.ceil(rest.length * 0.6)));
    const lotus = rng.shuffle(pool).slice(0, tr.lotus);
    const color = tr.sources.reduce<number>((acc, l) => mix(acc, l), 0);
    srcs.forEach((i, k) => (kind[i] = { kind: 'source', light: tr.sources[k] }));
    lotus.forEach((i) => (kind[i] = { kind: 'lotus', light: color }));
  }

  type Draft = { cell: Hex; kind: TileKind; channels: number[]; light: Light; locked: boolean; link: number };
  const drafts: Draft[] = f.cells.map((c, i) => {
    if (f.stone[i] || !f.mask[i]) return { cell: c, kind: 'stone', channels: [], light: 0, locked: true, link: -1 };
    const channels = f.bridge[i] ? [f.mask[i], f.bridge[i]] : [f.mask[i]];
    return { cell: c, kind: kind[i].kind, channels, light: kind[i].light, locked: false, link: -1 };
  });

  // Tuiles scellées et jumelles parmi les canaux asymétriques.
  const candidates = rng.shuffle(
    drafts.map((_, i) => i).filter((i) => drafts[i].kind === 'pipe' && drafts[i].channels.length === 1 && symmetryPeriod(drafts[i].channels) === 6),
  );
  let ci = 0;
  for (let k = 0; k < (spec.locked ?? 0); k++) {
    if (ci >= candidates.length) return null;
    drafts[candidates[ci++]].locked = true;
  }
  for (let k = 0; k < (spec.links ?? 0); k++) {
    if (ci + 1 >= candidates.length) return null;
    drafts[candidates[ci++]].link = k;
    drafts[candidates[ci++]].link = k;
  }

  // Mélange : chaque tuile (ou groupe de jumelles) tourne d'un même cran aléatoire.
  const turn = new Array<number>(n).fill(0);
  const linkTurn = new Map<number, number>();
  drafts.forEach((t, i) => {
    if (t.kind === 'stone' || t.locked) return;
    if (t.link >= 0) {
      if (!linkTurn.has(t.link)) linkTurn.set(t.link, 1 + rng.int(5));
      turn[i] = linkTurn.get(t.link)!;
    } else turn[i] = rng.int(6);
  });
  const tiles: Tile[] = drafts.map((t, i) => ({
    cell: t.cell,
    kind: t.kind,
    channels: t.channels.map((m) => rotateMask(m, turn[i])),
    light: t.light,
    locked: t.locked,
    link: t.link,
  }));
  const solution = turn.map((r) => (6 - r) % 6);
  const puzzle: Puzzle = { id: spec.id, tiles, solution };
  const board = new Board(puzzle);
  if (!board.evaluate(solution).solved) return null;
  if (board.evaluate(tiles.map(() => 0)).solved) return null;
  // Exige qu'une bonne part des tuiles soit à retourner.
  const rotatable = tiles.filter((_, i) => board.canRotate(i)).length;
  const off = tiles.filter((_, i) => board.canRotate(i) && solution[i] % board.periods[i] !== 0).length;
  if (off < Math.max(2, Math.floor(rotatable * 0.55))) return null;
  return puzzle;
}
