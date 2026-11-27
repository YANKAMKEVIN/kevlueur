/**
 * Décor vivant : fond peint (ou dégradé de nuit), lucioles, ronds dans
 * l'eau et pétales. Le fond est pré-rendu à chaque redimensionnement.
 */
import { lightHex } from '../core/color';
import { type SceneKey, paintBackdrop } from './backdrop';

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  hue: string;
}

interface Ripple {
  x: number;
  y: number;
  age: number;
  life: number;
  max: number;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  age: number;
  color: string;
}

const glowCache = new Map<string, HTMLCanvasElement>();

/** Halo radial pré-rendu, teinté (dessiné en mode additif). */
export function glowSprite(color: string): HTMLCanvasElement {
  const hit = glowCache.get(color);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, color);
  grad.addColorStop(0.25, color + 'aa');
  grad.addColorStop(1, color + '00');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glowCache.set(color, c);
  return c;
}

export class Ambience {
  private bg: HTMLCanvasElement = document.createElement('canvas');
  private image: HTMLImageElement | null = null;
  private tint = '#b9a4ff';
  private key: SceneKey = 'titre';
  /** Voile plus léger sur les menus, plus dense pendant le jeu. */
  veil = 0.5;
  private flies: Firefly[] = [];
  private ripples: Ripple[] = [];
  private petals: Petal[] = [];
  private w = 1;
  private h = 1;
  private dpr = 1;
  quality = 1;
  reducedMotion = false;

  setScene(image: HTMLImageElement | null, tint: string, key: SceneKey, veil: number) {
    if (image === this.image && key === this.key && veil === this.veil) return;
    this.image = image;
    this.tint = tint;
    this.key = key;
    this.veil = veil;
    this.renderBackground();
  }

  resize(w: number, h: number, dpr: number) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.renderBackground();
    const n = Math.round((w * h) / 26000);
    this.flies = Array.from({ length: Math.min(36, Math.max(10, n)) }, () => this.newFly());
  }

  private newFly(): Firefly {
    const hues = ['#fff3c4', '#d8ffcf', '#ffe1b0', this.tint];
    return {
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 6,
      phase: Math.random() * Math.PI * 2,
      hue: hues[Math.floor(Math.random() * hues.length)],
    };
  }

  private renderBackground() {
    const { w, h, dpr } = this;
    this.bg.width = Math.max(1, Math.round(w * dpr));
    this.bg.height = Math.max(1, Math.round(h * dpr));
    const g = this.bg.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const base = g.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#0a1122');
    base.addColorStop(0.55, '#0d1d33');
    base.addColorStop(1, '#07101d');
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const img = this.image;
    if (img && img.naturalWidth) {
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const iw = img.naturalWidth * k;
      const ih = img.naturalHeight * k;
      g.globalAlpha = 0.9;
      g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
      g.globalAlpha = 1;
    } else {
      paintBackdrop(g, w, h, this.key);
    }
    // Voile sombre au centre pour la lisibilité du jardin, vignette sur les bords.
    const veil = g.createRadialGradient(w / 2, h * 0.52, Math.min(w, h) * 0.1, w / 2, h * 0.52, Math.max(w, h) * 0.75);
    const v = this.veil;
    veil.addColorStop(0, `rgba(6,10,22,${0.2 + v * 0.5})`);
    veil.addColorStop(0.6, `rgba(6,10,22,${0.1 + v * 0.45})`);
    veil.addColorStop(1, `rgba(3,5,12,${0.45 + v * 0.4})`);
    g.fillStyle = veil;
    g.fillRect(0, 0, w, h);
  }

  ripple(x: number, y: number, max = 40) {
    if (this.ripples.length > 18) this.ripples.shift();
    this.ripples.push({ x, y, age: 0, life: 1.6, max });
  }

  scatterPetals(x: number, y: number, light: number, count = 10) {
    const color = lightHex(light);
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const v = 20 + Math.random() * 50;
      this.petals.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, rot: a, vr: (Math.random() - 0.5) * 4, age: 0, color });
    }
    if (this.petals.length > 160) this.petals.splice(0, this.petals.length - 160);
  }

  update(dt: number) {
    const slow = this.reducedMotion ? 0.3 : 1;
    for (const f of this.flies) {
      f.phase += dt * (0.8 + this.quality * 0.4);
      f.vx += (Math.random() - 0.5) * 6 * dt;
      f.vy += (Math.random() - 0.5) * 6 * dt;
      f.vx = Math.max(-12, Math.min(12, f.vx));
      f.vy = Math.max(-9, Math.min(9, f.vy));
      f.x = (f.x + f.vx * dt * slow + this.w) % this.w;
      f.y = (f.y + f.vy * dt * slow + this.h) % this.h;
    }
    for (const r of this.ripples) r.age += dt;
    this.ripples = this.ripples.filter((r) => r.age < r.life);
    if (!this.reducedMotion && Math.random() < dt * 0.35) this.ripple(Math.random() * this.w, Math.random() * this.h, 30 + Math.random() * 40);
    for (const p of this.petals) {
      p.age += dt;
      p.vx *= 1 - dt * 0.8;
      p.vy = p.vy * (1 - dt * 0.8) + 12 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.petals = this.petals.filter((p) => p.age < 4);
  }

  drawBack(ctx: CanvasRenderingContext2D) {
    ctx.drawImage(this.bg, 0, 0, this.w, this.h);
    ctx.lineWidth = 1.2;
    for (const r of this.ripples) {
      const k = r.age / r.life;
      ctx.strokeStyle = `rgba(200,220,255,${0.22 * (1 - k)})`;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.max * k, r.max * k * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawFront(ctx: CanvasRenderingContext2D, time: number) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const count = Math.ceil(this.flies.length * (0.4 + this.quality * 0.6));
    for (let k = 0; k < count; k++) {
      const f = this.flies[k];
      const a = 0.35 + 0.35 * Math.sin(f.phase + time * 0.7);
      ctx.globalAlpha = Math.max(0, a);
      const s = 14;
      ctx.drawImage(glowSprite(f.hue), f.x - s / 2, f.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    for (const p of this.petals) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p.age / 4);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
