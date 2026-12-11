/**
 * L'application : relie la sauvegarde, les écrans, le rendu et le son.
 * Les entrées (input.ts), les boutons (actions.ts) et les outils du parcours
 * automatisé (debug.ts) vivent à côté ; ils lisent et pilotent cet objet.
 */
import { Sound } from '../audio/audio';
import { CHAPTERS, buildInfinite, buildLevel, levelId, parseLevelId } from '../gen/levels';
import { COACH_LEVEL, firstGesture, parFrom } from '../game/coach';
import { nextReward, performanceLine, winTitle } from '../game/praise';
import { levelUnlocked, nextLevel } from '../game/progress';
import { CLOCKWISE, Session } from '../game/session';
import type { SceneKey } from '../render/backdrop';
import { Renderer } from '../render/renderer';
import { type Insets, LIFT_MS, liftArea } from '../render/layout';
import { type SaveData, browserKV, load, store } from '../save/save';
import { COACH_HAND, basinsScreen, gameHud, gardensScreen, settingsScreen, titleScreen, winCard } from '../ui/screens';
import { verseFor } from '../ui/verses';
import type { ActionRetour, EtatRetour } from '../native/retour';
import { runAction } from './actions';
import { dailyView, winDaily } from './daily';
import { debugHooks } from './debug';
import { bindInput } from './input';
import { artUrl, thumb } from './thumb';
import { showVitrine } from './vitrine';

type Current = { kind: 'level'; chapter: number; level: number } | { kind: 'infinite'; n: number } | { kind: 'daily'; day: string; chapter: number };
type Screen = 'title' | 'gardens' | 'basins' | 'settings' | 'game';

const BOT = new URLSearchParams(location.search).has('bot');
const ART = ['titre', ...CHAPTERS.map((c) => c.art)];

export class App {
  kv = browserKV();
  save: SaveData;
  sound = new Sound();
  renderer: Renderer;
  ui = document.getElementById('ui')!;
  toastEl = document.getElementById('toast')!;
  art = new Map<string, HTMLImageElement | null>();
  screen: Screen = 'title';
  chapter = 0;
  current: Current | null = null;
  session: Session | null = null;
  elapsed = 0;
  /** Appuis d'une résolution sans geste de trop, depuis la position de départ. */
  par = 0;
  /** Tuile désignée par la main fantôme (premier geste), sinon -1. */
  coach = -1;
  /** Place du jardin hors feuille de réussite (sous le bandeau, au-dessus des outils). */
  areaBase: Insets = { top: 0, bottom: 0 };
  lastTick = performance.now();
  saveTimer = 0;
  overlay: string | null = null;
  pendingConfirm: (() => void) | null = null;
  down = { tile: -1, x: 0, y: 0, button: 0 };

  constructor() {
    const res = load(this.kv);
    this.save = res.data;
    if (res.error && res.source !== 'principal') setTimeout(() => this.toast(res.source === 'secours' ? 'Sauvegarde restaurée depuis la copie de secours' : 'Sauvegarde illisible : nouvelle partie'), 600);
    this.renderer = new Renderer(document.getElementById('scene') as HTMLCanvasElement);
    this.applySettings();
    for (const k of ART) this.loadArt(k);
    bindInput(this);
    this.show('title');
    const loop = (t: number) => {
      this.tick(t);
      this.renderer.frame(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  loadArt(k: string) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      this.art.set(k, img);
      this.refreshScene();
    };
    img.onerror = () => this.art.set(k, null);
    img.src = artUrl(k);
  }

  refreshScene() {
    let key: SceneKey = 'titre';
    let tint = '#ffd9a0';
    if (this.screen === 'game' || this.screen === 'basins') {
      const c = this.current;
      const ch = c?.kind === 'infinite' ? c.n % CHAPTERS.length : c?.kind === 'daily' ? c.chapter : this.chapter;
      key = CHAPTERS[ch].art as SceneKey;
      tint = CHAPTERS[ch].tint;
    }
    this.renderer.setScene(this.art.get(key) ?? null, tint, key, this.screen === 'game' ? 0.75 : this.screen === 'title' ? 0.15 : 0.45);
  }

  applySettings() {
    const s = this.save.settings;
    this.sound.setVolumes(s.sfx, s.music);
    this.renderer.options = { colorblind: s.colorblind, reducedMotion: s.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches };
  }

  persist() {
    try {
      store(this.kv, this.save);
    } catch {
      this.toast('Impossible d’enregistrer (stockage plein ?)');
    }
  }

  persistSoon() {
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
        this.ui.innerHTML = titleScreen(this.save, dailyView(this));
        showVitrine(this);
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

  overlayHtml(html: string, name: string) {
    this.closeOverlay();
    this.ui.insertAdjacentHTML('beforeend', html);
    this.overlay = name;
  }

  closeOverlay() {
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

  startSession(session: Session, chapterLabel: string, levelLabel: string, tip = '', coach = -1) {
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
  fitArea() {
    const head = (this.ui.querySelector('.hud-tip') ?? this.ui.querySelector('.hud-top')) as HTMLElement;
    const top = head.getBoundingClientRect().bottom + 14;
    const bottom = innerHeight - (this.ui.querySelector('.hud-bottom') as HTMLElement).getBoundingClientRect().top + 14;
    this.areaBase = { top, bottom };
    const sheet = this.overlay === 'win' ? this.ui.querySelector('.card.win') : null;
    if (sheet) this.liftGarden(false);
    else this.renderer.setArea(top, bottom);
  }

  /** Feuille de réussite ouverte : le jardin apaisé remonte entier au-dessus d'elle (voir render/layout.ts). */
  liftGarden(animate = true) {
    const sheet = this.ui.querySelector('.card.win') as HTMLElement | null;
    if (!sheet) return;
    const base = this.areaBase;
    // la feuille est posée au ras du bas ; sa hauteur suffit (son rectangle bouge pendant qu'elle glisse)
    const sheetTop = innerHeight - sheet.offsetHeight;
    const s = this.session;
    const still = !animate || BOT || this.save.settings.reducedMotion;
    const t0 = performance.now();
    const step = (now: number) => {
      if (this.session !== s || this.overlay !== 'win') return;
      const k = still ? 1 : (now - t0) / LIFT_MS;
      const a = liftArea(base, sheetTop, innerHeight, k);
      this.renderer.setArea(a.top, a.bottom);
      if (k < 1) requestAnimationFrame(step);
    };
    step(t0);
  }

  /** Main fantôme sur la tuile du premier geste ; le reste du bassin s'assombrit. */
  setCoach(tile: number) {
    this.coach = tile;
    this.renderer.spotlight = tile;
    this.ui.querySelector('.coach-hand')?.remove();
    if (tile < 0) return;
    this.ui.querySelector('[data-screen="game"]')?.insertAdjacentHTML('beforeend', COACH_HAND);
    this.placeCoach();
  }

  placeCoach() {
    const hand = this.ui.querySelector('.coach-hand') as HTMLElement | null;
    if (!hand || this.coach < 0) return;
    const rect = this.renderer.canvas.getBoundingClientRect();
    const p = this.renderer.tileCenter(this.coach);
    hand.style.left = `${rect.left + p.x}px`;
    hand.style.top = `${rect.top + p.y}px`;
  }

  get currentId(): string | null {
    const c = this.current;
    if (!c) return null;
    return c.kind === 'level' ? levelId(c.chapter, c.level) : c.kind === 'daily' ? `jour-${c.day}` : `infini-${c.n}`;
  }

  updateHud() {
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
    this.renderer.lightFrom(i);
    this.sound.tap(i);
    if (this.save.settings.haptics) navigator.vibrate?.(6);
    res.bloomedNow.forEach((j, k) => {
      // Le lotus s'ouvre quand la lumière l'atteint, pas avant.
      const wait = this.renderer.delayOf(j);
      this.sound.chime(2 + ((j + k) % 7), wait + k * 0.08);
      setTimeout(() => this.renderer.celebrateLotus(j), wait * 1000);
    });
    this.save.stats.taps++;
    const id = this.currentId!;
    this.save.progress[id] = [...s.rots];
    this.updateHud();
    if (res.solvedNow) this.win();
    else this.persistSoon();
  }

  win() {
    const s = this.session!;
    const c = this.current!;
    const id = this.currentId!;
    delete this.save.progress[id];
    this.save.stats.lotus += s.evaluation.lotusTotal;
    this.save.stats.seconds += Math.round(this.elapsed);
    let chapterDone = false;
    let title = c.kind === 'daily' ? 'Bassin du jour' : 'Jardin infini';
    const daily = c.kind === 'daily' ? winDaily(this, c.day) : undefined;
    let verse: readonly string[] = verseFor(id);
    if (c.kind === 'level') {
      const prev = this.save.completed[id];
      const rec = { taps: s.taps, seconds: Math.round(this.elapsed), hints: s.hints };
      this.save.completed[id] = prev && prev.taps <= rec.taps ? prev : rec;
      const ch = CHAPTERS[c.chapter];
      chapterDone = ch.levels.every((_, l) => this.save.completed[levelId(c.chapter, l)]);
      title = `${ch.name} · ${c.level + 1}`;
      if (chapterDone && !prev) verse = ch.haiku;
    } else if (c.kind === 'infinite') {
      this.save.infinite.solved++;
      this.save.infinite.next = Math.max(this.save.infinite.next, c.n + 1);
    }
    this.persist();
    // La vague de victoire part quand la lumière du dernier geste est arrivée au bout.
    const arrive = BOT ? 0 : this.renderer.lightPending;
    setTimeout(() => {
      if (this.session !== s) return;
      this.renderer.celebrateWin();
      this.sound.win();
      if (this.save.settings.haptics) navigator.vibrate?.([10, 60, 14, 60, 24]);
    }, arrive * 1000);
    this.updateHud();
    const hasNext = c.kind !== 'level' || nextLevel(this.save, c.chapter, c.level) !== null;
    const praise = winTitle(id, s.taps, chapterDone);
    const feat = performanceLine({ taps: s.taps, par: this.par, hints: s.hints, seconds: this.elapsed, lotus: s.evaluation.lotusTotal });
    const reward = nextReward(this.save, c.kind === 'level' ? c.chapter : null);
    setTimeout(
      () => {
        if (this.session !== s) return;
        this.overlayHtml(winCard({ praise, feat, reward, title, verse, taps: s.taps, seconds: this.elapsed, hints: s.hints, hasNext, chapterDone, daily }), 'win');
        this.liftGarden();
      },
      BOT ? 250 : 1900 + arrive * 1000,
    );
  }

  goNext() {
    const c = this.current;
    if (!c) return this.show('title');
    if (c.kind === 'infinite') return this.openInfinite(c.n + 1);
    if (c.kind === 'daily') return this.continueGame();
    const nx = nextLevel(this.save, c.chapter, c.level);
    if (!nx) return this.show('gardens');
    if (nx.chapter !== c.chapter) this.toast(`Nouveau jardin : ${CHAPTERS[nx.chapter].name}`);
    this.openLevel(nx.chapter, nx.level);
  }

  continueGame() {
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

  leave() {
    this.persist();
    if (this.current?.kind === 'level') this.show('basins');
    else this.show('title');
  }

  tick(now: number) {
    const dt = (now - this.lastTick) / 1000;
    this.lastTick = now;
    if (this.screen === 'game' && this.session && !this.session.solved && !document.hidden && dt < 1) this.elapsed += dt;
  }

  action(name: string, el?: HTMLElement) {
    runAction(this, name, el);
  }

  // ——— Appli Android (voir native/retour.ts) ———

  etatRetour(): EtatRetour {
    return { ecran: this.screen, fenetre: this.overlay };
  }

  retour(a: Exclude<ActionRetour, 'quitter'>) {
    if (a === 'fenetre') return this.action(this.overlay === 'win' ? 'after-win' : 'confirm-no');
    if (a === 'partie') return this.action('leave');
    this.action(a === 'jardins' ? 'gardens' : 'title');
  }

  /** L'appli passe derrière (true) ou revient (false) : son coupé, progression enregistrée. */
  veille(active: boolean) {
    this.sound.suspend(active);
    if (active) this.persist();
  }

  debug() {
    return debugHooks(this, BOT);
  }
}
