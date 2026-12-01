/**
 * Rendu du jardin sur un canvas plein écran.
 * Couche statique (verre, nénuphars, sceaux) pré-rendue à chaque mise en
 * page ; couche vivante (canaux, lumière, lotus) dessinée à chaque image.
 * Qualité adaptative : si les images ralentissent, halos et lucioles baissent.
 */
import { lightHex } from '../core/color';
import { hexDistance } from '../core/hex';
import type { Session } from '../game/session';
import { glowSprite, Ambience } from './ambience';
import type { SceneKey } from './backdrop';
import { cellNoise, drawChannel, drawGlass, drawHub, drawLilyPad, drawLinkBadge, drawLotus, drawMoonstone, drawSeal, hexPath } from './draw';
import { type Layout, type Rect, cellAt, cellCenter, fitLayout } from './layout';

interface Turn {
  start: number;
  from: number;
}

export interface RenderOptions {
  colorblind: boolean;
  reducedMotion: boolean;
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  readonly ambience = new Ambience();
  private session: Session | null = null;
  private layout: Layout = { size: 1, ox: 0, oy: 0 };
  private base = document.createElement('canvas');
  private turns = new Map<number, Turn>();
  private bloom: number[] = [];
  private wave = -1;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private last = 0;
  private time = 0;
  private slowFrames = 0;
  private area: Rect = { x: 0, y: 0, w: 1, h: 1 };
  options: RenderOptions = { colorblind: false, reducedMotion: false };
  /** Premier geste : seule cette tuile reste éclairée, les autres s'assombrissent (-1 : aucune). */
  spotlight = -1;
  /** Survol / appui en cours (retour visuel). */
  pressed = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.resize();
  }

  get tileSize(): number {
    return this.layout.size;
  }

  resize() {
    this.dpr = Math.min(2, globalThis.devicePixelRatio || 1) * (this.ambience.quality < 0.6 ? 0.8 : 1);
    this.w = Math.max(1, this.canvas.clientWidth || globalThis.innerWidth);
    this.h = Math.max(1, this.canvas.clientHeight || globalThis.innerHeight);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ambience.resize(this.w, this.h, this.dpr);
    this.relayout();
  }

  /** Zone libre pour le jardin (sous le bandeau, au-dessus des boutons). */
  setArea(top: number, bottom: number) {
    const side = Math.max(12, this.w * 0.03);
    this.area = { x: side, y: top, w: this.w - side * 2, h: Math.max(60, this.h - top - bottom) };
    this.relayout();
  }

  setSession(s: Session | null) {
    this.session = s;
    this.turns.clear();
    this.wave = -1;
    this.bloom = s ? s.puzzle.tiles.map((_, i) => (s.evaluation.lotusOk[i] ? 1 : 0)) : [];
    this.relayout();
  }

  private relayout() {
    const s = this.session;
    if (!s) return;
    this.layout = fitLayout(
      s.puzzle.tiles.map((t) => t.cell),
      this.area,
      Math.min(70, Math.max(this.w, this.h) / 9),
    );
    this.renderBase();
  }

  private renderBase() {
    const s = this.session;
    if (!s) return;
    this.base.width = Math.round(this.w * this.dpr);
    this.base.height = Math.round(this.h * this.dpr);
    const g = this.base.getContext('2d')!;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    const size = this.layout.size;
    s.puzzle.tiles.forEach((t) => {
      const { x, y } = cellCenter(this.layout, t.cell);
      const n = cellNoise(t.cell.q, t.cell.r);
      if (t.kind === 'stone') drawLilyPad(g, x, y, size, n);
      else drawGlass(g, x, y, size, t.locked, n);
    });
    s.puzzle.tiles.forEach((t) => {
      if (t.kind === 'stone') return;
      const { x, y } = cellCenter(this.layout, t.cell);
      if (t.locked) drawSeal(g, x, y, size);
    });
  }

  setScene(image: HTMLImageElement | null, tint: string, key: SceneKey, veil: number) {
    this.ambience.setScene(image, tint, key, veil);
  }

  /** Lance l'animation de rotation des tuiles tournées de `delta` crans. */
  animateTurn(tiles: readonly number[], delta: number) {
    const norm = ((delta % 6) + 6) % 6;
    const steps = norm > 3 ? norm - 6 : norm;
    for (const i of tiles) {
      const cur = this.turns.get(i);
      const rest = cur ? this.turnOffset(cur) : 0;
      this.turns.set(i, { start: this.time, from: rest + steps * (Math.PI / 3) });
    }
  }

  private turnOffset(t: Turn): number {
    const dur = this.options.reducedMotion ? 0.06 : 0.17;
    const k = Math.min(1, (this.time - t.start) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    return t.from * (1 - e);
  }

  /** Ondulation et pétales quand un lotus éclot. */
  celebrateLotus(i: number) {
    const s = this.session;
    if (!s) return;
    const p = this.tileCenter(i);
    this.ambience.ripple(p.x, p.y, this.layout.size * 2.4);
    if (!this.options.reducedMotion) this.ambience.scatterPetals(p.x, p.y, s.puzzle.tiles[i].light, 8);
  }

  /** Vague de lumière sur tout le jardin à la victoire. */
  celebrateWin() {
    this.wave = this.time;
    const s = this.session;
    if (!s) return;
    s.puzzle.tiles.forEach((t, i) => {
      if (t.kind === 'lotus') {
        const p = this.tileCenter(i);
        this.ambience.scatterPetals(p.x, p.y, t.light, this.options.reducedMotion ? 2 : 12);
      }
    });
    const c = { x: this.layout.ox, y: this.layout.oy };
    this.ambience.ripple(c.x, c.y, Math.max(this.w, this.h) * 0.6);
  }

  tileCenter(i: number): { x: number; y: number } {
    const s = this.session;
    if (!s) return { x: 0, y: 0 };
    return cellCenter(this.layout, s.puzzle.tiles[i].cell);
  }

  /** Tuile sous un point écran (coordonnées CSS du canvas), ou -1. */
  hitTest(x: number, y: number): number {
    const s = this.session;
    if (!s) return -1;
    return s.board.tileAt(cellAt(this.layout, x, y));
  }

  frame(now: number) {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0.016;
    this.last = now;
    this.time += dt;
    this.adaptQuality(dt);
    this.ambience.reducedMotion = this.options.reducedMotion;
    this.ambience.update(dt);
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ambience.drawBack(ctx);
    if (this.session) {
      ctx.drawImage(this.base, 0, 0, this.w, this.h);
      this.drawLive(ctx, dt);
    }
    this.ambience.drawFront(ctx, this.time);
  }

  private adaptQuality(dt: number) {
    if (dt > 0.034) this.slowFrames = Math.min(120, this.slowFrames + 1);
    else this.slowFrames = Math.max(0, this.slowFrames - 0.25);
    const q = this.slowFrames > 60 ? 0.4 : this.slowFrames > 25 ? 0.7 : 1;
    this.ambience.quality += (q - this.ambience.quality) * 0.05;
  }

  private drawLive(ctx: CanvasRenderingContext2D, dt: number) {
    const s = this.session!;
    const ev = s.evaluation;
    const size = this.layout.size;
    const glow = this.ambience.quality > 0.55;
    const tiles = s.puzzle.tiles;
    const center = { q: 0, r: 0 };
    const waveR = this.wave >= 0 ? (this.time - this.wave) * 7 : -1;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t.kind === 'stone') continue;
      const { x, y } = cellCenter(this.layout, t.cell);
      const turn = this.turns.get(i);
      let ang = 0;
      if (turn) {
        ang = this.turnOffset(turn);
        if (Math.abs(ang) < 0.0005) this.turns.delete(i);
      }
      if (t.kind === 'lotus') {
        const target = ev.lotusOk[i] ? 1 : 0;
        this.bloom[i] += (target - this.bloom[i]) * Math.min(1, dt * (this.options.reducedMotion ? 20 : 4));
      }
      ctx.save();
      ctx.translate(x, y);
      if (this.pressed === i) ctx.scale(0.94, 0.94);
      // Halo sous les tuiles éclairées.
      const lights = ev.light[i];
      const lit = lights.reduce((m, l) => m | l, 0);
      if (lit && glow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = t.kind === 'source' ? 0.5 + 0.12 * Math.sin(this.time * 2 + i) : 0.16;
        const gs = size * (t.kind === 'source' ? 2.6 : 1.9);
        ctx.drawImage(glowSprite(lightHex(lit)), -gs / 2, -gs / 2, gs, gs);
        ctx.restore();
      }
      if (waveR >= 0) {
        const d = hexDistance(t.cell, center);
        const k = 1 - Math.min(1, Math.abs(d - waveR) / 1.5);
        if (k > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = k * 0.5;
          const gs = size * 2.4;
          ctx.drawImage(glowSprite('#fff6e4'), -gs / 2, -gs / 2, gs, gs);
          ctx.restore();
        }
      }
      ctx.rotate(ang);
      const masks = s.board.masks(i, s.rots[i]);
      const bridge = masks.length > 1;
      masks.forEach((m, c) => drawChannel(ctx, m, size, bridge, bridge && c === 1, { light: lights[c], time: this.time, glow }));
      if (t.kind === 'source') drawMoonstone(ctx, size, t.light, Math.sin(this.time * 2 + i) * 0.5 + 0.5, this.options.colorblind);
      else if (t.kind === 'lotus') {
        ctx.rotate(-ang);
        drawLotus(ctx, size, t.light, this.bloom[i], lights[0], this.options.colorblind);
      } else if (!bridge) drawHub(ctx, size, lights[0]);
      ctx.restore();
      if (t.link >= 0) drawLinkBadge(ctx, x, y, size, t.link);
      if (this.spotlight >= 0 && i !== this.spotlight) {
        hexPath(ctx, x, y, size * 0.99);
        ctx.fillStyle = 'rgba(5, 9, 20, 0.5)';
        ctx.fill();
      }
      if (s.revealed.has(i) || i === this.spotlight) {
        hexPath(ctx, x, y, size * 0.9);
        ctx.lineWidth = 2;
        ctx.strokeStyle = `rgba(255,236,170,${0.5 + 0.3 * Math.sin(this.time * 4)})`;
        ctx.stroke();
      }
    }
    if (waveR > 12) this.wave = -1;
  }
}

