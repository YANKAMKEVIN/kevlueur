/**
 * Point d'entrée : relie la sauvegarde, les écrans, le rendu et le son.
 */
// Polices embarquées (l'appli Android marche hors ligne).
import '@fontsource/fraunces/300.css';
import '@fontsource/fraunces/400-italic.css';
import '@fontsource/fraunces/500.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import './ui/style.css';
import { Sound } from './audio/audio';
import { CHAPTERS, buildInfinite, buildLevel, levelId, parseLevelId } from './gen/levels';
import { COACH_LEVEL, firstGesture, parFrom } from './game/coach';
import { nextReward, performanceLine, winTitle } from './game/praise';
import { chapterUnlocked, levelUnlocked, nextLevel } from './game/progress';
import { CLOCKWISE, Session } from './game/session';
import { type SceneKey, paintBackdrop } from './render/backdrop';
import { Renderer } from './render/renderer';
import { type SaveData, browserKV, freshSave, load, store } from './save/save';
import { solve } from './solver/solver';
import { COACH_HAND, basinsScreen, confirmCard, gameHud, gardensScreen, settingsScreen, titleScreen, winCard } from './ui/screens';
import { verseFor } from './ui/verses';
import { initNatif } from './native/natif';
import type { ActionRetour, EtatRetour } from './native/retour';

type Current = { kind: 'level'; chapter: number; level: number } | { kind: 'infinite'; n: number };
type Screen = 'title' | 'gardens' | 'basins' | 'settings' | 'game';

const BOT = new URLSearchParams(location.search).has('bot');
const ART = ['titre', ...CHAPTERS.map((c) => c.art)];
const artUrl = (k: string) => `${import.meta.env.BASE_URL}art/${k}.webp`;
const thumbs = new Map<string, string>();
/** Vignette d'un jardin : l'illustration si elle existe, sinon le décor peint au code. */
function thumb(k: string): string {
  const hit = thumbs.get(k);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 300;
  const g = c.getContext('2d')!;
  g.translate(0, -60);
  paintBackdrop(g, 640, 520, k as SceneKey);
  const url = c.toDataURL('image/jpeg', 0.82);
  thumbs.set(k, url);
  return url;
}

class App {
  private kv = browserKV();
  private save: SaveData;
  private sound = new Sound();
  private renderer: Renderer;
  private ui = document.getElementById('ui')!;
  private toastEl = document.getElementById('toast')!;
  private art = new Map<string, HTMLImageElement | null>();
  screen: Screen = 'title';
  private chapter = 0;
  current: Current | null = null;
  session: Session | null = null;
  private elapsed = 0;
  /** Appuis d'une résolution sans geste de trop, depuis la position de départ. */
  private par = 0;
  /** Tuile désignée par la main fantôme (premier geste), sinon -1. */
  private coach = -1;
  private lastTick = performance.now();
  private saveTimer = 0;
  private overlay: string | null = null;
  private pendingConfirm: (() => void) | null = null;
  private down = { tile: -1, x: 0, y: 0, button: 0 };

  constructor() {
    const res = load(this.kv);
    this.save = res.data;
    if (res.error && res.source !== 'principal') setTimeout(() => this.toast(res.source === 'secours' ? 'Sauvegarde restaurée depuis la copie de secours' : 'Sauvegarde illisible : nouvelle partie'), 600);
    this.renderer = new Renderer(document.getElementById('scene') as HTMLCanvasElement);
    this.applySettings();
    for (const k of ART) this.loadArt(k);
    this.bind();
    this.show('title');
    const loop = (t: number) => {
      this.tick(t);
      this.renderer.frame(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private loadArt(k: string) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      this.art.set(k, img);
      this.refreshScene();
    };
    img.onerror = () => this.art.set(k, null);
    img.src = artUrl(k);
  }

  private refreshScene() {
    let key: SceneKey = 'titre';
    let tint = '#ffd9a0';
    if (this.screen === 'game' || this.screen === 'basins') {
      const ch = this.current?.kind === 'infinite' ? this.current.n % CHAPTERS.length : this.chapter;
      key = CHAPTERS[ch].art as SceneKey;
      tint = CHAPTERS[ch].tint;
    }
    this.renderer.setScene(this.art.get(key) ?? null, tint, key, this.screen === 'game' ? 0.75 : this.screen === 'title' ? 0.15 : 0.45);
  }

  private applySettings() {
    const s = this.save.settings;
    this.sound.setVolumes(s.sfx, s.music);
    this.renderer.options = { colorblind: s.colorblind, reducedMotion: s.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches };
  }

  private persist() {
    try {
      store(this.kv, this.save);
    } catch {
      this.toast('Impossible d’enregistrer (stockage plein ?)');
    }
  }

  private persistSoon() {
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.persist(), 400);
  }

  toast(text: string) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    setTimeout(() => this.toastEl.classList.remove('show'), 2600);
  }

  // ——— Écrans ———

  show(screen: Screen) {
    this.screen = screen;
    this.overlay = null;
    if (screen !== 'game') {
      this.session = null;
      this.renderer.setSession(null);
    }
    switch (screen) {
      case 'title':
        this.ui.innerHTML = titleScreen(this.save);
        break;
      case 'gardens':
        this.ui.innerHTML = gardensScreen(this.save, (k) => (this.art.get(k) ? artUrl(k) : thumb(k)));
        break;
      case 'basins':
        this.ui.innerHTML = basinsScreen(this.save, this.chapter);
        break;
      case 'settings':
        this.ui.innerHTML = settingsScreen(this.save);
        break;
      case 'game':
        break;
    }
    this.refreshScene();
  }

  private overlayHtml(html: string, name: string) {
    this.closeOverlay();
    this.ui.insertAdjacentHTML('beforeend', html);
    this.overlay = name;
  }

  private closeOverlay() {
    this.ui.querySelectorAll('.veil').forEach((n) => n.remove());
    this.overlay = null;
  }

  // ——— Bassins ———

  openLevel(chapter: number, level: number, force = false) {
    if (!force && !levelUnlocked(this.save, chapter, level)) return;
    const id = levelId(chapter, level);
    this.chapter = chapter;
    this.current = { kind: 'level', chapter, level };
    const puzzle = buildLevel(id);
    // Premier bassin jamais touché : tout est en place sauf une tuile, que la main désigne.
    const first = id === COACH_LEVEL && !this.save.completed[id] && !this.save.progress[id] ? firstGesture(puzzle) : null;
    const tip = first ? 'Touchez la tuile qui brille : la lueur rejoindra le lotus.' : !this.save.completed[id] && level === (chapter === 0 ? 1 : 0) ? CHAPTERS[chapter].tip : '';
    this.startSession(new Session(puzzle, first?.rots ?? this.save.progress[id]), CHAPTERS[chapter].name, `Bassin ${level + 1}`, tip, first?.tile ?? -1);
    this.save.lastLevel = id;
    this.persistSoon();
  }

  openInfinite(n: number) {
    this.current = { kind: 'infinite', n };
    const id = `infini-${n}`;
    this.startSession(new Session(buildInfinite(n), this.save.progress[id]), 'Jardin infini', `Bassin ${n + 1}`);
    this.save.lastLevel = id;
    this.persistSoon();
  }

  private startSession(session: Session, chapterLabel: string, levelLabel: string, tip = '', coach = -1) {
    this.screen = 'game';
    this.overlay = null;
    this.session = session;
    this.elapsed = 0;
    this.par = parFrom(session.puzzle, session.rots);
    this.ui.innerHTML = gameHud(chapterLabel, levelLabel, tip);
    this.fitArea();
    this.renderer.setSession(session);
    this.setCoach(coach);
    this.refreshScene();
    this.updateHud();
  }

  /** Le bassin occupe la place libre sous le bandeau (et sa consigne) et au-dessus des outils. */
  private fitArea() {
    const head = (this.ui.querySelector('.hud-tip') ?? this.ui.querySelector('.hud-top')) as HTMLElement;
    const top = head.getBoundingClientRect().bottom + 14;
    const bottom = innerHeight - (this.ui.querySelector('.hud-bottom') as HTMLElement).getBoundingClientRect().top + 14;
    this.renderer.setArea(top, bottom);
  }

  /** Main fantôme sur la tuile du premier geste ; le reste du bassin s'assombrit. */
  private setCoach(tile: number) {
    this.coach = tile;
    this.renderer.spotlight = tile;
    this.ui.querySelector('.coach-hand')?.remove();
    if (tile < 0) return;
    this.ui.querySelector('[data-screen="game"]')?.insertAdjacentHTML('beforeend', COACH_HAND);
    this.placeCoach();
  }

  private placeCoach() {
    const hand = this.ui.querySelector('.coach-hand') as HTMLElement | null;
    if (!hand || this.coach < 0) return;
    const rect = this.renderer.canvas.getBoundingClientRect();
    const p = this.renderer.tileCenter(this.coach);
    hand.style.left = `${rect.left + p.x}px`;
    hand.style.top = `${rect.top + p.y}px`;
  }

  private get currentId(): string | null {
    const c = this.current;
    if (!c) return null;
    return c.kind === 'level' ? levelId(c.chapter, c.level) : `infini-${c.n}`;
  }

  private updateHud() {
    const s = this.session;
    if (!s) return;
    const ev = s.evaluation;
    const el = this.ui.querySelector('[data-ref="lotus"]');
    if (el) el.textContent = `${ev.bloomed}/${ev.lotusTotal}`;
    const undo = this.ui.querySelector('[data-action="undo"]') as HTMLButtonElement | null;
    if (undo) undo.disabled = !s.canUndo;
  }

  tapTile(i: number, delta = CLOCKWISE) {
    const s = this.session;
    if (!s || this.overlay) return;
    const res = s.tap(i, delta);
    if (!res) return;
    if (this.coach >= 0) this.setCoach(-1);
    this.renderer.animateTurn(res.turned, delta);
    this.sound.tap(i);
    if (this.save.settings.haptics) navigator.vibrate?.(6);
    res.bloomedNow.forEach((j, k) => {
      this.sound.chime(2 + ((j + k) % 7), k * 0.08);
      this.renderer.celebrateLotus(j);
    });
    this.save.stats.taps++;
    const id = this.currentId!;
    this.save.progress[id] = [...s.rots];
    this.updateHud();
    if (res.solvedNow) this.win();
    else this.persistSoon();
  }

  private win() {
    const s = this.session!;
    const c = this.current!;
    const id = this.currentId!;
    delete this.save.progress[id];
    this.save.stats.lotus += s.evaluation.lotusTotal;
    this.save.stats.seconds += Math.round(this.elapsed);
    let chapterDone = false;
    let title = 'Jardin infini';
    let verse: readonly string[] = verseFor(id);
    if (c.kind === 'level') {
      const prev = this.save.completed[id];
      const rec = { taps: s.taps, seconds: Math.round(this.elapsed), hints: s.hints };
      this.save.completed[id] = prev && prev.taps <= rec.taps ? prev : rec;
      const ch = CHAPTERS[c.chapter];
      chapterDone = ch.levels.every((_, l) => this.save.completed[levelId(c.chapter, l)]);
      title = `${ch.name} · ${c.level + 1}`;
      if (chapterDone && !prev) verse = ch.haiku;
    } else {
      this.save.infinite.solved++;
      this.save.infinite.next = Math.max(this.save.infinite.next, c.n + 1);
    }
    this.persist();
    this.renderer.celebrateWin();
    this.sound.win();
    if (this.save.settings.haptics) navigator.vibrate?.([10, 60, 14]);
    this.updateHud();
    const hasNext = c.kind === 'infinite' || nextLevel(this.save, c.chapter, c.level) !== null;
    const praise = winTitle(id, s.taps, chapterDone);
    const feat = performanceLine({ taps: s.taps, par: this.par, hints: s.hints, seconds: this.elapsed, lotus: s.evaluation.lotusTotal });
    const reward = nextReward(this.save, c.kind === 'level' ? c.chapter : null);
    setTimeout(
      () => {
        if (this.session !== s) return;
        this.overlayHtml(winCard({ praise, feat, reward, title, verse, taps: s.taps, seconds: this.elapsed, hints: s.hints, hasNext, chapterDone }), 'win');
      },
      BOT ? 250 : 1300,
    );
  }

  private goNext() {
    const c = this.current;
    if (!c) return this.show('title');
    if (c.kind === 'infinite') return this.openInfinite(c.n + 1);
    const nx = nextLevel(this.save, c.chapter, c.level);
    if (!nx) return this.show('gardens');
    if (nx.chapter !== c.chapter) this.toast(`Nouveau jardin : ${CHAPTERS[nx.chapter].name}`);
    this.openLevel(nx.chapter, nx.level);
  }

  private continueGame() {
    const last = this.save.lastLevel;
    if (last && !this.save.completed[last]) {
      const inf = /^infini-(\d+)$/.exec(last);
      if (inf) return this.openInfinite(Number(inf[1]));
      const p = parseLevelId(last);
      if (p && levelUnlocked(this.save, p.chapter, p.level)) return this.openLevel(p.chapter, p.level);
    }
    const nx = nextLevel(this.save, 0, -1);
    if (nx) this.openLevel(nx.chapter, nx.level);
    else this.show('gardens');
  }

  private leave() {
    this.persist();
    if (this.current?.kind === 'level') this.show('basins');
    else this.show('title');
  }

  private tick(now: number) {
    const dt = (now - this.lastTick) / 1000;
    this.lastTick = now;
    if (this.screen === 'game' && this.session && !this.session.solved && !document.hidden && dt < 1) this.elapsed += dt;
  }

  // ——— Entrées ———

  private bind() {
    const canvas = this.renderer.canvas;
    const unlock = () => this.sound.unlock();
    addEventListener('pointerdown', unlock, { capture: true });
    addEventListener('keydown', unlock, { capture: true });
    canvas.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'game' || this.overlay) return;
      const i = this.renderer.hitTest(e.offsetX, e.offsetY);
      this.down = { tile: i, x: e.clientX, y: e.clientY, button: e.button };
      this.renderer.pressed = i;
    });
    canvas.addEventListener('pointerup', (e) => {
      const d = this.down;
      this.renderer.pressed = -1;
      this.down = { tile: -1, x: 0, y: 0, button: 0 };
      if (d.tile < 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 24) return;
      const i = this.renderer.hitTest(e.offsetX, e.offsetY);
      if (i === d.tile) this.tapTile(i, d.button === 2 ? 1 : CLOCKWISE);
    });
    canvas.addEventListener('pointercancel', () => (this.renderer.pressed = -1));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.ui.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null;
      if (btn && !(btn as HTMLButtonElement).disabled) this.action(btn.dataset.action!, btn);
    });
    this.ui.addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement;
      if (el.dataset.action !== 'volume') return;
      const key = el.dataset.key as 'music' | 'sfx';
      this.save.settings[key] = Number(el.value);
      this.applySettings();
      this.persistSoon();
    });
    addEventListener('keydown', (e) => {
      if (this.screen !== 'game') return;
      if ((e.key === 'z' && (e.ctrlKey || e.metaKey)) || e.key === 'Backspace') this.action('undo');
      if (e.key === 'Escape' && !this.overlay) this.action('leave');
    });
    addEventListener('resize', () => {
      this.renderer.resize();
      if (this.screen === 'game' && this.session) {
        this.fitArea();
        this.placeCoach();
      }
    });
    document.addEventListener('visibilitychange', () => {
      this.sound.suspend(document.hidden);
      if (document.hidden) this.persist();
    });
    addEventListener('pagehide', () => this.persist());
  }

  action(name: string, el?: HTMLElement) {
    this.sound.unlock();
    switch (name) {
      case 'continue':
        return this.continueGame();
      case 'title':
      case 'gardens':
      case 'settings':
        this.sound.soft();
        return this.show(name);
      case 'garden': {
        const ch = Number(el?.dataset.chapter);
        if (!chapterUnlocked(this.save, ch)) return this.toast('Ce jardin dort encore');
        this.chapter = ch;
        return this.show('basins');
      }
      case 'level':
        return this.openLevel(Number(el?.dataset.chapter), Number(el?.dataset.level));
      case 'infinite':
        return this.openInfinite(this.save.infinite.next);
      case 'leave':
        return this.leave();
      case 'undo': {
        const m = this.session?.undo();
        if (m) {
          this.renderer.animateTurn(m.tiles, m.delta);
          this.save.progress[this.currentId!] = [...this.session!.rots];
          this.updateHud();
        }
        return;
      }
      case 'hint': {
        const m = this.session?.hint();
        if (m) {
          this.renderer.animateTurn(m.tiles, m.delta);
          this.sound.chime(4, 0, 0.08);
          this.updateHud();
          if (this.session!.solved) this.win();
        }
        return;
      }
      case 'reset':
        if (this.coach >= 0) this.setCoach(-1);
        this.session?.reset();
        this.renderer.setSession(this.session);
        if (this.currentId) delete this.save.progress[this.currentId];
        this.updateHud();
        return;
      case 'next':
        return this.goNext();
      case 'after-win':
        return this.current?.kind === 'level' ? this.show('basins') : this.show('title');
      case 'toggle': {
        const key = el?.dataset.key as 'colorblind' | 'reducedMotion' | 'haptics';
        this.save.settings[key] = !this.save.settings[key];
        el?.setAttribute('aria-checked', String(this.save.settings[key]));
        this.applySettings();
        this.persistSoon();
        return;
      }
      case 'wipe':
        this.pendingConfirm = () => {
          const settings = this.save.settings;
          this.save = freshSave();
          this.save.settings = settings;
          this.persist();
          this.show('settings');
          this.toast('Progression effacée');
        };
        return this.overlayHtml(confirmCard('Toute la progression sera effacée. Vos réglages restent.', 'Effacer'), 'confirm');
      case 'confirm-yes': {
        const f = this.pendingConfirm;
        this.pendingConfirm = null;
        this.closeOverlay();
        f?.();
        return;
      }
      case 'confirm-no':
        this.pendingConfirm = null;
        return this.closeOverlay();
    }
  }

  // ——— Appli Android (voir native/retour.ts) ———

  etatRetour(): EtatRetour {
    return { ecran: this.screen, fenetre: this.overlay };
  }

  retour(a: Exclude<ActionRetour, 'quitter'>) {
    if (a === 'fenetre') {
      const o = this.overlay;
      return this.action(o === 'win' ? 'after-win' : 'confirm-no');
    }
    if (a === 'partie') return this.action('leave');
    this.action(a === 'jardins' ? 'gardens' : 'title');
  }

  /** L'appli passe derrière (true) ou revient (false) : son coupé, progression enregistrée. */
  veille(active: boolean) {
    this.sound.suspend(active);
    if (active) this.persist();
  }

  // ——— Outils pour le parcours automatisé (jamais la solution enregistrée) ———

  debug() {
    return {
      screen: () => this.screen,
      overlay: () => this.overlay,
      /** Tuile désignée par la main fantôme, ou -1. */
      coach: () => this.coach,
      levelId: () => this.currentId,
      solved: () => this.session?.solved ?? false,
      bloomed: () => this.session?.evaluation.bloomed ?? 0,
      save: () => JSON.parse(JSON.stringify(this.save)) as SaveData,
      tiles: () => {
        const s = this.session;
        if (!s) return [];
        const rect = this.renderer.canvas.getBoundingClientRect();
        return s.puzzle.tiles.map((t, i) => {
          const p = this.renderer.tileCenter(i);
          return { i, x: rect.left + p.x, y: rect.top + p.y, kind: t.kind, canRotate: s.board.canRotate(i) };
        });
      },
      tileSize: () => this.renderer.tileSize,
      /** Ouvre un bassin (parcours automatisé uniquement). */
      open: (chapter: number, level: number) => (BOT ? this.openLevel(chapter, level, true) : undefined),
      /** Plan d'appuis calculé par le solveur à partir des tuiles visibles. */
      plan: (): [number, number][] => {
        const s = this.session;
        if (!s) return [];
        const res = solve(s.board);
        return res.rotations ? [...s.tapsToReach(res.rotations)] : [];
      },
    };
  }
}

const app = new App();
initNatif(app);
(window as unknown as { __kevlueur: ReturnType<App['debug']> }).__kevlueur = app.debug();
