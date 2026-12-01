/**
 * Les mots de la carte « bassin apaisé » : un titre qui varie, une phrase
 * qui nomme la réussite, et la prochaine récompense annoncée en dernier.
 */
import { CHAPTERS } from '../gen/levels';
import type { SaveData } from '../save/save';
import { TO_UNLOCK_INFINITE, TO_UNLOCK_NEXT, chapterUnlocked, doneIn, infiniteUnlocked, totalDone } from './progress';

export const WIN_TITLES: readonly string[] = [
  'Bassin apaisé',
  'La nuit s’éclaire',
  'Tout en douceur',
  'Lueur retrouvée',
  'L’eau s’est tue',
  'Bien guidé',
  'Le lotus vous remercie',
  'Un chemin de lune',
];

/** Le titre change d'un bassin à l'autre, jamais au hasard (même bassin, même titre). */
export function winTitle(id: string, taps: number, chapterDone: boolean): string {
  if (chapterDone) return 'Jardin apaisé';
  let h = taps;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return WIN_TITLES[h % WIN_TITLES.length];
}

export interface Feat {
  readonly taps: number;
  /** Appuis d'une résolution sans geste de trop. */
  readonly par: number;
  readonly hints: number;
  readonly seconds: number;
  readonly lotus: number;
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Une seule phrase : la réussite la plus remarquable du bassin. */
export function performanceLine(f: Feat): string {
  if (f.hints === 0 && f.taps <= f.par) return f.taps === 1 ? 'Un seul geste, et tout s’éclaire.' : 'Pas un geste de trop.';
  if (f.hints === 0 && f.seconds < 30) return `Apaisé en ${plural(Math.max(1, Math.round(f.seconds)), 'seconde', 'secondes')}, sans indice.`;
  if (f.hints === 0) return `${plural(f.lotus, 'lotus éclos', 'lotus éclos')} sans aucun indice.`;
  return `${plural(f.lotus, 'lotus éclos', 'lotus éclos')} en ${plural(f.taps, 'geste', 'gestes')}.`;
}

/** Ce qui vient ensuite : le prochain jardin, le jardin infini, ou le chemin parcouru. */
export function nextReward(save: SaveData, chapter: number | null): string {
  if (chapter === null) return `${plural(save.infinite.solved, 'bassin apaisé', 'bassins apaisés')} au jardin infini`;
  const next = CHAPTERS[chapter + 1];
  if (next && !chapterUnlocked(save, chapter + 1)) {
    const left = TO_UNLOCK_NEXT - doneIn(save, chapter);
    return `Encore ${plural(left, 'bassin', 'bassins')} pour ouvrir « ${next.name} »`;
  }
  if (!infiniteUnlocked(save)) return `Jardin infini dans ${plural(TO_UNLOCK_INFINITE - totalDone(save), 'bassin', 'bassins')}`;
  if (next && doneIn(save, chapter + 1) === 0) return `« ${next.name} » vous ouvre ses portes`;
  const here = CHAPTERS[chapter];
  const done = doneIn(save, chapter);
  if (done < here.levels.length) return `${done} / ${here.levels.length} bassins apaisés dans ce jardin`;
  return totalDone(save) >= 60 ? 'Les cinq jardins sont apaisés' : `${totalDone(save)} / 60 bassins apaisés`;
}
