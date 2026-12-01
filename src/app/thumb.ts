/** Illustrations des jardins : l'image si elle existe, sinon le décor peint au code. */
import { type SceneKey, paintBackdrop } from '../render/backdrop';

export const artUrl = (k: string) => `${import.meta.env.BASE_URL}art/${k}.webp`;
const thumbs = new Map<string, string>();
/** Vignette d'un jardin : l'illustration si elle existe, sinon le décor peint au code. */
export function thumb(k: string): string {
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
