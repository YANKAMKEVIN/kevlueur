/** Accueil : un petit jardin résolu s'allume en boucle sur l'étang, entre le sous-titre et les boutons. */
import { Session } from '../game/session';
import { buildLevel } from '../gen/levels';
import { TUILE_MAX, VITRINE_ID, zoneVitrine } from '../render/vitrine';
import type { App } from './app';

export function showVitrine(app: App) {
  const tag = app.ui.querySelector('.title-wrap .tagline');
  const next = app.ui.querySelector('.title-wrap .daily') ?? app.ui.querySelector('.title-wrap .menu');
  if (!tag || !next) return;
  const zone = zoneVitrine(tag.getBoundingClientRect().bottom, next.getBoundingClientRect().top, innerHeight);
  if (!zone) {
    app.renderer.setSession(null);
    return;
  }
  const puzzle = buildLevel(VITRINE_ID);
  app.renderer.setArea(zone.top, zone.bottom);
  app.renderer.setSession(new Session(puzzle, puzzle.solution));
  app.renderer.startVitrine(TUILE_MAX);
}
