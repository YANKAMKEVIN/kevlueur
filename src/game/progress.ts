/** Règles d'ouverture des jardins et des bassins. */
import { CHAPTERS, levelId } from '../gen/levels';
import type { SaveData } from '../save/save';

/** Bassins à terminer dans un jardin pour ouvrir le suivant. */
export const TO_UNLOCK_NEXT = 9;
/** Bassins (tous jardins confondus) pour ouvrir le jardin infini. */
export const TO_UNLOCK_INFINITE = 12;
/** Bassins ouverts d'avance dans un jardin (on n'est jamais bloqué sur un seul). */
const LOOKAHEAD = 2;

export const doneIn = (save: SaveData, chapter: number): number =>
  CHAPTERS[chapter].levels.filter((_, l) => save.completed[levelId(chapter, l)]).length;

export const totalDone = (save: SaveData): number => Object.keys(save.completed).length;

export function chapterUnlocked(save: SaveData, chapter: number): boolean {
  if (chapter <= 0) return true;
  return doneIn(save, chapter - 1) >= TO_UNLOCK_NEXT || chapterUnlocked(save, chapter - 1) && doneIn(save, chapter) > 0;
}

export function levelUnlocked(save: SaveData, chapter: number, level: number): boolean {
  if (!chapterUnlocked(save, chapter)) return false;
  // On peut jouer jusqu'à LOOKAHEAD bassins au-delà du dernier terminé.
  let firstOpen = 0;
  while (firstOpen < CHAPTERS[chapter].levels.length && save.completed[levelId(chapter, firstOpen)]) firstOpen++;
  const done = doneIn(save, chapter);
  return level < Math.max(firstOpen, done) + LOOKAHEAD + 1 || Boolean(save.completed[levelId(chapter, level)]);
}

export const infiniteUnlocked = (save: SaveData): boolean => totalDone(save) >= TO_UNLOCK_INFINITE;

/** Le prochain bassin à proposer après `id` (ou null en fin de jeu). */
export function nextLevel(save: SaveData, chapter: number, level: number): { chapter: number; level: number } | null {
  for (let c = chapter; c < CHAPTERS.length; c++) {
    for (let l = c === chapter ? level + 1 : 0; l < CHAPTERS[c].levels.length; l++) {
      if (!save.completed[levelId(c, l)] && levelUnlocked(save, c, l)) return { chapter: c, level: l };
    }
  }
  for (let c = 0; c < CHAPTERS.length; c++) {
    for (let l = 0; l < CHAPTERS[c].levels.length; l++) {
      if (!save.completed[levelId(c, l)] && levelUnlocked(save, c, l)) return { chapter: c, level: l };
    }
  }
  return null;
}
