/**
 * Vitrine de l'accueil : un petit jardin résolu flotte sur l'étang, sous le titre. Toutes les 9 secondes,
 * la lumière part des pierres de lune, coule de tuile en tuile, ouvre les lotus, puis s'éteint doucement.
 * On voit la promesse du jeu avant le premier toucher. Fonctions pures, testées.
 */
import type { TileKind } from '../core/puzzle';

/** Bassin montré en vitrine : deux pierres de lune, trois lotus, plusieurs couleurs, ni sceau ni jumelles. */
export const VITRINE_ID = 'lunes-2';

/** Durée d'un cycle complet (s). */
export const CYCLE = 9;
/** Moment du cycle où la lumière s'éteint (s). */
export const EXTINCTION = 6.4;
/** Hauteur libre minimale (px) pour montrer la vitrine ; en dessous, l'accueil reste comme avant. */
export const HAUTEUR_MIN = 150;
/** Taille maximale d'une tuile de vitrine (px, rayon). */
export const TUILE_MAX = 30;

export type PhaseVitrine = 'allume' | 'eteint';

/** Numéro du cycle et phase en cours, `t` secondes après l'arrivée sur l'accueil. */
export function phaseVitrine(t: number): { cycle: number; phase: PhaseVitrine } {
  const s = Math.max(0, t);
  const cycle = Math.floor(s / CYCLE);
  return { cycle, phase: s - cycle * CYCLE < EXTINCTION ? 'allume' : 'eteint' };
}

/** Délai d'allumage d'une tuile à `dist` cases d'une pierre de lune : plus lent qu'en jeu, pour la contemplation. */
export function delaiVitrine(dist: number, reduced = false): number {
  if (reduced || dist <= 0) return 0;
  return Math.min(1.6, dist * 0.16);
}

/**
 * Bandes à laisser libres en haut et en bas pour que la vitrine tienne entre le sous-titre (`haut`)
 * et le premier bouton (`bas`), coordonnées écran ; null s'il n'y a pas la place.
 */
export function zoneVitrine(haut: number, bas: number, viewH: number, marge = 10): { top: number; bottom: number } | null {
  const top = haut + marge;
  const fin = bas - marge;
  if (fin - top < HAUTEUR_MIN) return null;
  return { top, bottom: Math.max(0, viewH - fin) };
}

export interface PlanVitrine {
  /** Moment d'allumage de chaque tuile (1e9 : éteinte jusqu'au prochain cycle). */
  litAt: number[];
  /** Lotus à refermer avant que la lumière ne revienne. */
  fermer: number[];
  /** Pétales et ondes : un lotus qui s'ouvre, à tel moment. */
  eclosions: { tile: number; at: number }[];
  /** Pierres de lune d'où part l'onde. */
  sources: number[];
}

/**
 * Ce que fait la vitrine à l'entrée d'une phase. En phase « eteint », tout s'éteint sauf les pierres de lune ;
 * en phase « allume », la lumière repart des pierres de lune et chaque lotus s'ouvre quand elle l'atteint.
 */
export function planVitrine(kinds: readonly TileKind[], dist: readonly number[], now: number, phase: PhaseVitrine, current: readonly number[], reduced = false): PlanVitrine {
  if (phase === 'eteint') return { litAt: kinds.map((k, i) => (k === 'source' ? current[i] ?? now : 1e9)), fermer: [], eclosions: [], sources: [] };
  const litAt = kinds.map((_, i) => now + delaiVitrine(dist[i] ?? 0, reduced));
  const lotus = kinds.flatMap((k, i) => (k === 'lotus' ? [i] : []));
  return {
    litAt,
    fermer: lotus,
    eclosions: reduced ? [] : lotus.map((tile) => ({ tile, at: litAt[tile] + 0.25 })),
    sources: reduced ? [] : kinds.flatMap((k, i) => (k === 'source' ? [i] : [])),
  };
}
