/** Entrées du joueur : doigt et souris sur le bassin, boutons, clavier, vie de la page. */
import { CLOCKWISE } from '../game/session';
import type { App } from './app';
import { showVitrine } from './vitrine';

export function bindInput(app: App) {
  const canvas = app.renderer.canvas;
  const unlock = () => app.sound.unlock();
  addEventListener('pointerdown', unlock, { capture: true });
  addEventListener('keydown', unlock, { capture: true });
  canvas.addEventListener('pointerdown', (e) => {
    if (app.screen !== 'game' || app.overlay) return;
    const i = app.renderer.hitTest(e.offsetX, e.offsetY);
    app.down = { tile: i, x: e.clientX, y: e.clientY, button: e.button };
    app.renderer.pressed = i;
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = app.down;
    app.renderer.pressed = -1;
    app.down = { tile: -1, x: 0, y: 0, button: 0 };
    if (d.tile < 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 24) return;
    const i = app.renderer.hitTest(e.offsetX, e.offsetY);
    if (i === d.tile) app.tapTile(i, d.button === 2 ? 1 : CLOCKWISE);
  });
  canvas.addEventListener('pointercancel', () => (app.renderer.pressed = -1));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  app.ui.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null;
    if (btn && !(btn as HTMLButtonElement).disabled) app.action(btn.dataset.action!, btn);
  });
  app.ui.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.action !== 'volume') return;
    const key = el.dataset.key as 'music' | 'sfx';
    app.save.settings[key] = Number(el.value);
    app.applySettings();
    app.persistSoon();
  });
  addEventListener('keydown', (e) => {
    if (app.screen !== 'game') return;
    if ((e.key === 'z' && (e.ctrlKey || e.metaKey)) || e.key === 'Backspace') app.action('undo');
    if (e.key === 'Escape' && !app.overlay) app.action('leave');
  });
  addEventListener('resize', () => {
    app.renderer.resize();
    if (app.screen === 'game' && app.session) {
      app.fitArea();
      app.placeCoach();
    }
    if (app.screen === 'title') showVitrine(app);
  });
  document.addEventListener('visibilitychange', () => {
    app.sound.suspend(document.hidden);
    if (document.hidden) app.persist();
  });
  addEventListener('pagehide', () => app.persist());
}
