/** Outils pour le parcours automatisé (jamais la solution enregistrée). */
import type { SaveData } from '../save/save';
import { solve } from '../solver/solver';
import type { App } from './app';
import { openDaily } from './daily';

export function debugHooks(app: App, bot: boolean) {
  return {
    screen: () => app.screen,
    overlay: () => app.overlay,
    /** Tuile désignée par la main fantôme, ou -1. */
    coach: () => app.coach,
    levelId: () => app.currentId,
    solved: () => app.session?.solved ?? false,
    bloomed: () => app.session?.evaluation.bloomed ?? 0,
    save: () => JSON.parse(JSON.stringify(app.save)) as SaveData,
    tiles: () => {
      const s = app.session;
      if (!s) return [];
      const rect = app.renderer.canvas.getBoundingClientRect();
      return s.puzzle.tiles.map((t, i) => {
        const p = app.renderer.tileCenter(i);
        return { i, x: rect.left + p.x, y: rect.top + p.y, kind: t.kind, canRotate: s.board.canRotate(i) };
      });
    },
    tileSize: () => app.renderer.tileSize,
    /** Lumière qui court (secondes restantes) et aube de la victoire (0 … 1). */
    flow: () => app.renderer.flowState,
    /** Vitrine de l'accueil : cycle en cours, tuiles allumées, lotus ouverts. */
    vitrine: () => app.renderer.vitrineState,
    /** Centres des tuiles de la vitrine (coordonnées écran). */
    vitrineTiles: () => {
      const n = app.renderer.vitrineState.tuiles;
      const rect = app.renderer.canvas.getBoundingClientRect();
      return Array.from({ length: n }, (_, i) => { const p = app.renderer.tileCenter(i); return { x: rect.left + p.x, y: rect.top + p.y }; });
    },
    /** Ouvre un bassin (parcours automatisé uniquement). */
    open: (chapter: number, level: number) => (bot ? app.openLevel(chapter, level, true) : undefined),
    /** Ouvre le bassin du jour. */
    daily: () => openDaily(app),
    /** Plan d'appuis calculé par le solveur à partir des tuiles visibles. */
    plan: (): [number, number][] => {
      const s = app.session;
      if (!s) return [];
      const res = solve(s.board);
      return res.rotations ? [...s.tapsToReach(res.rotations)] : [];
    },
  };
}
