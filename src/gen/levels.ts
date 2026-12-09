/**
 * Les cinq jardins de Kevlueur et leurs 60 bassins.
 * Chaque bassin est décrit par une recette déterministe (forme, arbres de
 * lumière, mécaniques) et généré à la demande.
 */
import { BLUE, GREEN, type Light, RED, WHITE } from '../core/color';
import type { Puzzle } from '../core/puzzle';
import { hashSeed } from '../core/rng';
import { type GenSpec, type TreeSpec, generate } from './generator';
import { type ShapeSpec, buildShape } from './shapes';

export interface LevelRecipe {
  readonly shape: ShapeSpec;
  readonly trees: readonly TreeSpec[];
  readonly stones?: number;
  readonly bridges?: number;
  readonly locked?: number;
  readonly links?: number;
}

export interface Chapter {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  /** Ce que le jardin enseigne, affiché à l'entrée. */
  readonly lesson: string;
  /** La même règle en une ligne, affichée sous le titre du premier bassin à jouer. */
  readonly tip: string;
  /** Vers affichés quand le jardin est terminé. */
  readonly haiku: readonly [string, string, string];
  readonly art: string;
  /** Teinte d'ambiance (CSS). */
  readonly tint: string;
  readonly levels: readonly LevelRecipe[];
}

const W = WHITE;
const R = RED;
const G = GREEN;
const B = BLUE;
const t = (sources: Light[], lotus: number): TreeSpec => ({ sources, lotus });
const hex = (radius: number): ShapeSpec => ({ kind: 'hex', radius });
const rect = (cols: number, rows: number): ShapeSpec => ({ kind: 'rect', cols, rows });
const ring = (radius: number, hole: number): ShapeSpec => ({ kind: 'ring', radius, hole });
const flower = (radius: number): ShapeSpec => ({ kind: 'flower', radius });

export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'aube',
    name: 'Premières lueurs',
    subtitle: 'Le bassin de l’aube',
    lesson: 'Touchez une tuile pour la faire tourner. Guidez la lumière de la pierre de lune jusqu’à chaque lotus, sans laisser de canal ouvert.',
    tip: 'Tournez les tuiles : chaque lotus veut sa lueur, aucun canal ouvert.',
    haiku: ['Une pierre luit', 'le premier lotus s’éveille', 'l’eau garde le chant'],
    art: 'aube',
    tint: '#f3c9a5',
    levels: [
      { shape: hex(1), trees: [t([W], 1)] },
      { shape: hex(2), trees: [t([W], 1)] },
      { shape: hex(2), trees: [t([W], 2)] },
      { shape: hex(2), trees: [t([W], 2)], stones: 2 },
      { shape: hex(2), trees: [t([W], 3)] },
      { shape: rect(4, 5), trees: [t([W], 3)] },
      { shape: hex(2), trees: [t([W], 1), t([W], 1)] },
      { shape: rect(4, 6), trees: [t([W], 2), t([W], 1)] },
      { shape: hex(3), trees: [t([W], 3)], stones: 4 },
      { shape: hex(3), trees: [t([W], 2), t([W], 2)], stones: 3 },
      { shape: rect(5, 6), trees: [t([W], 3), t([W], 2)], stones: 2 },
      { shape: hex(3), trees: [t([W], 3), t([W], 3)], stones: 2 },
    ],
  },
  {
    id: 'lunes',
    name: 'Les trois lunes',
    subtitle: 'Le bassin des couleurs',
    lesson: 'Chaque lotus attend sa teinte. Deux lumières qui se rejoignent se mélangent : corail et azur donnent l’orchidée, les trois ensemble la lune.',
    tip: 'Deux lumières qui se rejoignent se mélangent : à chaque lotus sa teinte.',
    haiku: ['Corail, jade, azur', 'mêlés au fil de l’étang', 'naît une autre aurore'],
    art: 'lunes',
    tint: '#b9a4ff',
    levels: [
      { shape: hex(2), trees: [t([R], 1), t([B], 1)] },
      { shape: hex(2), trees: [t([G], 2), t([R], 1)] },
      { shape: hex(2), trees: [t([R, B], 1)] },
      { shape: rect(4, 6), trees: [t([R, G], 2)] },
      { shape: hex(3), trees: [t([G, B], 2), t([R], 1)], stones: 4 },
      { shape: hex(3), trees: [t([R], 2), t([R, B], 2)], stones: 3 },
      { shape: rect(5, 6), trees: [t([B], 2), t([G], 1), t([R], 1)], stones: 2 },
      { shape: hex(3), trees: [t([R, G, B], 2)], stones: 3 },
      { shape: hex(3), trees: [t([R, G], 2), t([G, B], 2)], stones: 2 },
      { shape: rect(5, 7), trees: [t([R, B], 2), t([G], 2), t([B], 1)], stones: 3 },
      { shape: hex(3), trees: [t([R, G, B], 2), t([R], 1), t([B], 1)], stones: 1 },
      { shape: rect(6, 7), trees: [t([R, G], 2), t([G, B], 2), t([R, B], 2)], stones: 3 },
    ],
  },
  {
    id: 'pierres',
    name: 'Pierres sculptées',
    subtitle: 'Le bassin des anciens',
    lesson: 'Les tuiles gravées d’un sceau ne tournent plus. Elles ne mentent jamais : partez d’elles pour deviner le reste.',
    tip: 'Les tuiles au sceau ne tournent pas : partez d’elles.',
    haiku: ['Le sceau dans la pierre', 'immobile depuis mille ans', 'montre le chemin'],
    art: 'pierres',
    tint: '#9fd8c4',
    levels: [
      { shape: flower(2), trees: [t([W], 2)], locked: 2 },
      { shape: flower(3), trees: [t([W], 3)], locked: 3, stones: 3 },
      { shape: ring(3, 1), trees: [t([R], 2), t([B], 1)], locked: 3 },
      { shape: flower(3), trees: [t([G, B], 2), t([R], 1)], locked: 4, stones: 2 },
      { shape: ring(3, 1), trees: [t([R, B], 3)], locked: 2, stones: 2 },
      { shape: rect(5, 7), trees: [t([W], 3), t([R], 2)], locked: 5, stones: 4 },
      { shape: flower(3), trees: [t([R, G], 2), t([B], 2)], locked: 4, stones: 2 },
      { shape: ring(4, 2), trees: [t([G], 3), t([R, B], 2)], locked: 5 },
      { shape: hex(3), trees: [t([R, G, B], 3), t([G], 1)], locked: 4, stones: 3 },
      { shape: rect(6, 7), trees: [t([R], 2), t([G, B], 2), t([R, G], 2)], locked: 6, stones: 4 },
      { shape: flower(4), trees: [t([R, B], 3), t([G], 2), t([W], 1)], locked: 6, stones: 6 },
      { shape: ring(4, 1), trees: [t([R, G], 3), t([G, B], 2), t([R, B], 2)], locked: 6, stones: 4 },
    ],
  },
  {
    id: 'ponts',
    name: 'Ponts de verre',
    subtitle: 'Le bassin des passerelles',
    lesson: 'Sur un pont de verre, deux lumières se croisent sans jamais se mêler. Chacune garde sa route.',
    tip: 'Sur un pont de verre, deux lumières se croisent sans se mêler.',
    haiku: ['Deux reflets se croisent', 'sans se toucher sous le pont', 'chacun suit son fleuve'],
    art: 'ponts',
    tint: '#8fd0ff',
    levels: [
      { shape: hex(2), trees: [t([R], 1), t([B], 1)], bridges: 1 },
      { shape: hex(3), trees: [t([G], 2), t([R], 1)], bridges: 1, stones: 4 },
      { shape: rect(5, 6), trees: [t([R], 2), t([B], 2)], bridges: 2 },
      { shape: hex(3), trees: [t([R, B], 2), t([G], 2)], bridges: 2, stones: 2 },
      { shape: flower(3), trees: [t([W], 2), t([R], 2)], bridges: 2, locked: 2 },
      { shape: rect(5, 7), trees: [t([G, B], 2), t([R], 2), t([B], 1)], bridges: 2, stones: 3 },
      { shape: hex(3), trees: [t([R, G], 2), t([B], 2), t([G], 1)], bridges: 3, stones: 2 },
      { shape: ring(4, 1), trees: [t([R], 3), t([G, B], 3)], bridges: 3, locked: 3 },
      { shape: rect(6, 7), trees: [t([R, B], 2), t([G], 2), t([R, G], 2)], bridges: 3, stones: 3 },
      { shape: hex(4), trees: [t([R, G, B], 3), t([R], 2), t([B], 2)], bridges: 4, stones: 8, locked: 3 },
      { shape: flower(4), trees: [t([G, B], 3), t([R, G], 2), t([R, B], 2)], bridges: 4, stones: 5, locked: 4 },
      { shape: hex(4), trees: [t([R], 2), t([G], 2), t([B], 2), t([R, G, B], 2)], bridges: 4, stones: 6, locked: 4 },
    ],
  },
  {
    id: 'jumelles',
    name: 'Les jumelles',
    subtitle: 'Le bassin des miroirs',
    lesson: 'Les tuiles jumelles portent le même signe et tournent ensemble. Une main en guide deux.',
    tip: 'Les jumelles portent le même signe et tournent ensemble.',
    haiku: ['Deux tuiles sœurs dansent', 'un seul geste pour les deux', 'la nuit devient claire'],
    art: 'jumelles',
    tint: '#ffb3d1',
    levels: [
      { shape: hex(2), trees: [t([W], 2)], links: 1 },
      { shape: hex(3), trees: [t([R], 2), t([G], 1)], links: 2, stones: 4 },
      { shape: rect(5, 6), trees: [t([R, B], 2), t([G], 1)], links: 2, stones: 2 },
      { shape: flower(3), trees: [t([W], 3), t([B], 1)], links: 2, locked: 2 },
      { shape: hex(3), trees: [t([R, G], 2), t([B], 2)], links: 3, bridges: 1, stones: 2 },
      { shape: rect(5, 7), trees: [t([G, B], 2), t([R], 2), t([R, B], 1)], links: 3, stones: 3 },
      { shape: ring(4, 1), trees: [t([R, G, B], 3), t([G], 2)], links: 3, locked: 3, bridges: 1 },
      { shape: hex(3), trees: [t([R], 2), t([G], 2), t([B], 2)], links: 4, bridges: 2, stones: 1 },
      { shape: rect(6, 7), trees: [t([R, G], 2), t([G, B], 2), t([R, B], 2)], links: 4, bridges: 2, stones: 3 },
      { shape: flower(4), trees: [t([R, B], 3), t([G], 3), t([W], 1)], links: 4, bridges: 3, locked: 3, stones: 5 },
      { shape: hex(4), trees: [t([R, G], 3), t([B], 2), t([R], 2)], links: 5, bridges: 3, locked: 3, stones: 7 },
      { shape: hex(4), trees: [t([R], 2), t([G], 2), t([B], 2), t([R, G, B], 3)], links: 5, bridges: 4, locked: 4, stones: 6 },
    ],
  },
];

export const LEVELS_PER_CHAPTER = 12;
export const TOTAL_LEVELS = CHAPTERS.reduce((n, c) => n + c.levels.length, 0);

export const levelId = (chapter: number, level: number): string => `${CHAPTERS[chapter].id}-${level + 1}`;

export function parseLevelId(id: string): { chapter: number; level: number } | null {
  const m = /^([a-z]+)-(\d+)$/.exec(id);
  if (!m) return null;
  const chapter = CHAPTERS.findIndex((c) => c.id === m[1]);
  const level = Number(m[2]) - 1;
  if (chapter < 0 || level < 0 || level >= CHAPTERS[chapter].levels.length) return null;
  return { chapter, level };
}

export const allLevelIds = (): string[] => CHAPTERS.flatMap((c, ci) => c.levels.map((_, li) => levelId(ci, li)));

function specFor(id: string, recipe: LevelRecipe, seed: number): GenSpec {
  return {
    id,
    seed,
    cells: buildShape(recipe.shape),
    trees: recipe.trees,
    stones: recipe.stones,
    bridges: recipe.bridges,
    locked: recipe.locked,
    links: recipe.links,
  };
}

const cache = new Map<string, Puzzle>();

export function buildLevel(id: string): Puzzle {
  const hit = cache.get(id);
  if (hit) return hit;
  const pos = parseLevelId(id);
  if (!pos) throw new Error(`Bassin inconnu : ${id}`);
  const p = generate(specFor(id, CHAPTERS[pos.chapter].levels[pos.level], hashSeed(`kevlueur:${id}`)));
  cache.set(id, p);
  return p;
}

/** Bassin du « jardin infini » numéro n : difficulté qui monte doucement puis se stabilise. */
export function infiniteRecipe(n: number): LevelRecipe {
  const palette: Light[][] = [[R], [G], [B], [R, G], [G, B], [R, B], [R, G, B]];
  const step = Math.min(n, 30);
  const shapes: ShapeSpec[] = [hex(2), rect(4, 6), hex(3), flower(3), rect(5, 7), ring(4, 1), rect(6, 7), hex(4)];
  const shape = shapes[Math.max(0, Math.min(shapes.length - 1, Math.floor(step / 4)) - (n % 2 && step > 6 ? 1 : 0))];
  const treesN = 1 + Math.min(3, Math.floor(step / 7));
  const trees = Array.from({ length: treesN }, (_, k) => t(palette[(n * 3 + k * 5) % palette.length], 1 + ((n + k) % 3)));
  return {
    shape,
    trees,
    stones: 1 + (n % 4),
    bridges: step > 10 ? 1 + (n % 3) : 0,
    locked: step > 6 ? 2 + (n % 3) : 0,
    links: step > 14 ? 1 + (n % 3) : 0,
  };
}

export function buildInfinite(n: number): Puzzle {
  const id = `infini-${n}`;
  const base = infiniteRecipe(n);
  // Si la recette est trop serrée pour sa forme, on retire un arbre à la fois.
  for (let drop = 0; drop < base.trees.length; drop++) {
    const recipe = { ...base, trees: base.trees.slice(0, base.trees.length - drop) };
    try {
      return generate(specFor(id, recipe, hashSeed(`kevlueur:${id}`)));
    } catch {
      /* recette suivante */
    }
  }
  return generate(specFor(id, { shape: hex(2), trees: [t([WHITE], 2)] }, hashSeed(`kevlueur:${id}`)));
}

/**
 * Bassin du jour : la recette d'un bassin des jardins (`chapter`, `level`),
 * tirée avec une graine propre au jour, donc une disposition neuve.
 */
export function buildDaily(day: string, chapter: number, level: number): Puzzle {
  const id = `jour-${day}`;
  const base = CHAPTERS[chapter].levels[level];
  const seed = hashSeed(`kevlueur:${id}`);
  for (let drop = 0; drop < base.trees.length; drop++) {
    const recipe = { ...base, trees: base.trees.slice(0, base.trees.length - drop) };
    try {
      return generate(specFor(id, recipe, seed));
    } catch {
      /* recette suivante */
    }
  }
  return generate(specFor(id, { shape: hex(2), trees: [t([WHITE], 2)] }, seed));
}
