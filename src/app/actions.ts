/** Ce que fait chaque bouton (attribut data-action des écrans). */
import { chapterUnlocked } from '../game/progress';
import { freshSave } from '../save/save';
import { confirmCard } from '../ui/screens';
import type { App } from './app';
import { openDaily } from './daily';

export function runAction(app: App, name: string, el?: HTMLElement) {
  app.sound.unlock();
  switch (name) {
    case 'continue':
      return app.continueGame();
    case 'title':
    case 'gardens':
    case 'settings':
      app.sound.soft();
      return app.show(name);
    case 'garden': {
      const ch = Number(el?.dataset.chapter);
      if (!chapterUnlocked(app.save, ch)) return app.toast('Ce jardin dort encore');
      app.chapter = ch;
      return app.show('basins');
    }
    case 'level':
      return app.openLevel(Number(el?.dataset.chapter), Number(el?.dataset.level));
    case 'daily':
      return openDaily(app);
    case 'infinite':
      return app.openInfinite(app.save.infinite.next);
    case 'leave':
      return app.leave();
    case 'undo': {
      const m = app.session?.undo();
      if (m) {
        app.renderer.animateTurn(m.tiles, m.delta);
        app.save.progress[app.currentId!] = [...app.session!.rots];
        app.updateHud();
      }
      return;
    }
    case 'hint': {
      const m = app.session?.hint();
      if (m) {
        app.renderer.animateTurn(m.tiles, m.delta);
        app.sound.chime(4, 0, 0.08);
        app.updateHud();
        if (app.session!.solved) app.win();
      }
      return;
    }
    case 'reset':
      if (app.coach >= 0) app.setCoach(-1);
      app.session?.reset();
      app.renderer.setSession(app.session);
      if (app.currentId) delete app.save.progress[app.currentId];
      app.updateHud();
      return;
    case 'next':
      return app.goNext();
    case 'after-win':
      return app.current?.kind === 'level' ? app.show('basins') : app.show('title');
    case 'toggle': {
      const key = el?.dataset.key as 'colorblind' | 'reducedMotion' | 'haptics';
      app.save.settings[key] = !app.save.settings[key];
      el?.setAttribute('aria-checked', String(app.save.settings[key]));
      app.applySettings();
      app.persistSoon();
      return;
    }
    case 'wipe':
      app.pendingConfirm = () => {
        const settings = app.save.settings;
        app.save = freshSave();
        app.save.settings = settings;
        app.persist();
        app.show('settings');
        app.toast('Progression effacée');
      };
      return app.overlayHtml(confirmCard('Toute la progression sera effacée. Vos réglages restent.', 'Effacer'), 'confirm');
    case 'confirm-yes': {
      const f = app.pendingConfirm;
      app.pendingConfirm = null;
      app.closeOverlay();
      f?.();
      return;
    }
    case 'confirm-no':
      app.pendingConfirm = null;
      return app.closeOverlay();
  }
}
