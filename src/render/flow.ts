/**
 * La lumière qui court : quand un geste allume des tuiles, elles ne s'allument pas toutes d'un coup,
 * la lueur part de la tuile touchée et gagne les suivantes une à une (comme l'eau qui coule).
 * À la victoire, la vague part des pierres de lune, les lotus s'ouvrent dans l'ordre où la lumière
 * les atteint, puis l'aube se lève sur l'étang. Fonctions pures, testées.
 */
import { type Hex, hexDistance } from '../core/hex';

/** Délai (s) avant qu'une tuile à `dist` cases de l'origine ne s'allume : 55 ms par case, 0,6 s au plus. */
export function lightDelay(dist: number, reduced = false): number {
  if (reduced || dist <= 0) return 0;
  return Math.min(0.6, dist * 0.055);
}

/** Éclat d'une tuile qui vient de s'allumer (0 … 1), `age` secondes après son allumage. */
export function flare(age: number): number {
  if (age < 0 || age >= 0.32) return 0;
  return 1 - age / 0.32;
}

/** Distance de chaque case à la pierre de lune la plus proche (la vague de victoire part de là). */
export function distanceToSources(cells: readonly Hex[], sources: readonly Hex[]): number[] {
  return cells.map((c) => (sources.length ? Math.min(...sources.map((s) => hexDistance(c, s))) : hexDistance(c, { q: 0, r: 0 })));
}

/**
 * Ordre d'éclosion à la victoire : les lotus, triés du plus proche au plus lointain d'une pierre de lune,
 * avec le moment (s) où chacun s'ouvre, au rythme de la vague (7 cases par seconde).
 */
export function bloomSchedule(lotus: readonly number[], dist: readonly number[], reduced = false): { tile: number; at: number }[] {
  return [...lotus]
    .sort((a, b) => (dist[a] ?? 0) - (dist[b] ?? 0) || a - b)
    .map((tile) => ({ tile, at: reduced ? 0 : (dist[tile] ?? 0) / 7 }));
}

/** Lever du jour après la victoire (0 … 1) : monte en 1,6 s, puis reste. */
export function dawn(age: number): number {
  if (age <= 0) return 0;
  const k = Math.min(1, age / 1.6);
  return k * k * (3 - 2 * k);
}
