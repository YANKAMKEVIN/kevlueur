/**
 * Modèle d'un jardin (niveau) et évaluation de la lumière.
 *
 * Chaque tuile porte un ou plusieurs « canaux » (masques de 6 connecteurs
 * qui ne communiquent pas entre eux : un pont de verre en a deux).
 * La lumière circule entre canaux reliés ; une composante prend la
 * couleur mélangée de toutes ses pierres de lune.
 */
import { type Light, isLight } from './color';
import { type Hex, hasDir, hexKey, neighbor, opposite, rotateMask, symmetryPeriod } from './hex';

export type TileKind = 'pipe' | 'source' | 'lotus' | 'stone';

export interface Tile {
  readonly cell: Hex;
  readonly kind: TileKind;
  /** Masques de canaux dans l'orientation de départ (rotation 0). */
  readonly channels: readonly number[];
  /** Couleur émise (source) ou attendue (lotus). */
  readonly light: Light;
  /** Tuile scellée : ne tourne pas. */
  readonly locked: boolean;
  /** Groupe de tuiles jumelles qui tournent ensemble (-1 : aucune). */
  readonly link: number;
}

export interface Puzzle {
  readonly id: string;
  readonly tiles: readonly Tile[];
  /** Une rotation gagnante par tuile (sert aux indices). */
  readonly solution: readonly number[];
}

export interface Evaluation {
  /** Couleur reçue par chaque canal : light[tile][channel]. */
  readonly light: readonly (readonly Light[])[];
  /** Connecteurs ouverts (vers le vide ou un canal non relié), par tuile. */
  readonly leaks: readonly number[];
  readonly lotusOk: readonly boolean[];
  readonly bloomed: number;
  readonly lotusTotal: number;
  readonly solved: boolean;
}

export class Board {
  readonly puzzle: Puzzle;
  readonly index = new Map<string, number>();
  /** Pour chaque tuile, les voisins par direction (-1 si hors jardin). */
  readonly neighbors: readonly (readonly number[])[];
  /** Membres de chaque groupe de jumelles. */
  readonly links = new Map<number, number[]>();
  readonly periods: readonly number[];

  constructor(puzzle: Puzzle) {
    this.puzzle = puzzle;
    puzzle.tiles.forEach((t, i) => this.index.set(hexKey(t.cell), i));
    this.neighbors = puzzle.tiles.map((t) =>
      [0, 1, 2, 3, 4, 5].map((d) => this.index.get(hexKey(neighbor(t.cell, d))) ?? -1),
    );
    puzzle.tiles.forEach((t, i) => {
      if (t.link < 0) return;
      const arr = this.links.get(t.link) ?? [];
      arr.push(i);
      this.links.set(t.link, arr);
    });
    this.periods = puzzle.tiles.map((t) => {
      if (t.link >= 0) return symmetryPeriod(this.links.get(t.link)!.flatMap((j) => puzzle.tiles[j].channels));
      return symmetryPeriod(t.channels);
    });
  }

  get size(): number {
    return this.puzzle.tiles.length;
  }

  tileAt(h: Hex): number {
    return this.index.get(hexKey(h)) ?? -1;
  }

  canRotate(i: number): boolean {
    const t = this.puzzle.tiles[i];
    return t.kind !== 'stone' && !t.locked && t.channels.length > 0;
  }

  /** Tuiles affectées par une rotation de la tuile i (elle-même et ses jumelles). */
  group(i: number): readonly number[] {
    const t = this.puzzle.tiles[i];
    return t.link >= 0 ? this.links.get(t.link)! : [i];
  }

  masks(i: number, rot: number): number[] {
    return this.puzzle.tiles[i].channels.map((m) => rotateMask(m, rot));
  }

  /** Canal de la tuile i qui contient la direction d (ou -1). */
  channelWith(i: number, rot: number, d: number): number {
    const ch = this.puzzle.tiles[i].channels;
    for (let c = 0; c < ch.length; c++) if (hasDir(rotateMask(ch[c], rot), d)) return c;
    return -1;
  }

  evaluate(rots: readonly number[]): Evaluation {
    const tiles = this.puzzle.tiles;
    const offset: number[] = [];
    let n = 0;
    for (const t of tiles) {
      offset.push(n);
      n += t.channels.length;
    }
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (x: number): number => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const leaks = new Array<number>(tiles.length).fill(0);
    tiles.forEach((t, i) => {
      t.channels.forEach((base, c) => {
        const m = rotateMask(base, rots[i]);
        for (let d = 0; d < 6; d++) {
          if (!hasDir(m, d)) continue;
          const j = this.neighbors[i][d];
          const cj = j >= 0 ? this.channelWith(j, rots[j], opposite(d)) : -1;
          if (cj < 0) {
            leaks[i]++;
            continue;
          }
          const a = find(offset[i] + c);
          const b = find(offset[j] + cj);
          if (a !== b) parent[a] = b;
        }
      });
    });
    const compLight = new Array<number>(n).fill(0);
    tiles.forEach((t, i) => {
      if (t.kind === 'source') for (let c = 0; c < t.channels.length; c++) compLight[find(offset[i] + c)] |= t.light;
    });
    const light = tiles.map((t, i) => t.channels.map((_, c) => compLight[find(offset[i] + c)]));
    let bloomed = 0;
    let lotusTotal = 0;
    const lotusOk = tiles.map((t, i) => {
      if (t.kind !== 'lotus') return false;
      lotusTotal++;
      const ok = leaks[i] === 0 && light[i][0] === t.light;
      if (ok) bloomed++;
      return ok;
    });
    const allLit = light.every((ls) => ls.every((l) => l !== 0));
    const noLeak = leaks.every((l) => l === 0);
    return { light, leaks, lotusOk, bloomed, lotusTotal, solved: allLit && noLeak && bloomed === lotusTotal };
  }
}

/** Contrôle de cohérence d'un niveau (utilisé par les tests et au chargement). */
export function validatePuzzle(p: Puzzle): string[] {
  const errs: string[] = [];
  const seen = new Set<string>();
  p.tiles.forEach((t, i) => {
    const k = hexKey(t.cell);
    if (seen.has(k)) errs.push(`case en double ${k}`);
    seen.add(k);
    if (t.kind === 'stone' && t.channels.length) errs.push(`pierre avec canaux ${k}`);
    if (t.kind !== 'stone' && !t.channels.length) errs.push(`tuile vide ${k}`);
    if ((t.kind === 'source' || t.kind === 'lotus') && !isLight(t.light)) errs.push(`couleur invalide ${k}`);
    if (t.kind === 'lotus' && (t.channels.length !== 1 || t.channels[0] === 0)) errs.push(`lotus mal formé ${k}`);
    let union = 0;
    for (const m of t.channels) {
      if (m & union) errs.push(`canaux qui se chevauchent ${k}`);
      union |= m;
    }
    if (!Number.isInteger(p.solution[i])) errs.push(`solution manquante ${k}`);
  });
  if (p.solution.length !== p.tiles.length) errs.push('solution de mauvaise taille');
  return errs;
}
