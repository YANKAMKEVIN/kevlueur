/**
 * Le bassin du jour : un bassin neuf chaque jour, le même pour toute la
 * journée, et une série qui compte les jours d'affilée (grille top 10,
 * point 10). Rien ici ne touche au navigateur : la date arrive en texte.
 */
import { hashSeed } from '../core/rng';
import { CHAPTERS } from '../gen/levels';
import { chapterUnlocked, totalDone } from './progress';
import type { SaveData } from '../save/save';

/** Bassins à finir avant que le bassin du jour n'apparaisse (l'accueil reste à un bouton au début). */
export const DAILY_FROM = 3;
/** Jours gardés en mémoire pour la semaine affichée. */
const KEEP_DAYS = 14;

export interface DailyState {
  /** Dernier jour apaisé (AAAA-MM-JJ), ou null. */
  last: string | null;
  streak: number;
  best: number;
  /** Jours apaisés récents, du plus ancien au plus récent. */
  days: string[];
}

export const freshDaily = (): DailyState => ({ last: null, streak: 0, best: 0, days: [] });

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const pad = (n: number) => String(n).padStart(2, '0');

/** Jour local d'une date, en AAAA-MM-JJ. */
export const dayKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const toDate = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

/** Le jour `n` jours après (ou avant) `key`. */
export const shiftDay = (key: string, n: number): string => {
  const d = toDate(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};

export const dailyUnlocked = (save: SaveData): boolean => totalDone(save) >= DAILY_FROM;

export const doneToday = (s: DailyState, today: string): boolean => s.last === today;

/** Série encore vivante aujourd'hui : elle tient si le dernier bassin du jour date d'hier ou d'aujourd'hui. */
export function liveStreak(s: DailyState, today: string): number {
  if (!s.last) return 0;
  return s.last === today || s.last === shiftDay(today, -1) ? s.streak : 0;
}

/** Le bassin du jour est apaisé : la série grandit (une fois par jour), sinon repart à 1. */
export function markDaily(s: DailyState, today: string): DailyState {
  if (s.last === today) return s;
  const streak = s.last === shiftDay(today, -1) ? s.streak + 1 : 1;
  const days = [...s.days.filter((d) => d !== today), today].slice(-KEEP_DAYS);
  return { last: today, streak, best: Math.max(s.best, streak), days };
}

export interface WeekDay {
  readonly key: string;
  /** Initiale du jour (L, M, M, J, V, S, D). */
  readonly label: string;
  readonly done: boolean;
  readonly today: boolean;
  readonly future: boolean;
}

const LABELS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** La semaine en cours, du lundi au dimanche. */
export function weekOf(s: DailyState, today: string): WeekDay[] {
  const dow = (toDate(today).getDay() + 6) % 7;
  const monday = shiftDay(today, -dow);
  return LABELS.map((label, i) => {
    const key = shiftDay(monday, i);
    return { key, label, done: s.days.includes(key), today: key === today, future: i > dow };
  });
}

export interface DailyPick {
  readonly chapter: number;
  readonly level: number;
}

/**
 * Le bassin du jour reprend la recette d'un bassin de milieu de jardin
 * (4 à 12), dans un jardin déjà ouvert : on n'y croise que des règles connues.
 */
export function dailyPick(save: SaveData, day: string): DailyPick {
  const open = CHAPTERS.map((_, i) => i).filter((i) => chapterUnlocked(save, i));
  const h = hashSeed(`kevlueur:jour:${day}`);
  const chapter = open[h % open.length];
  const level = 3 + ((h >>> 8) % (CHAPTERS[chapter].levels.length - 3));
  return { chapter, level };
}

/** « mercredi 9 décembre » */
export function dayLabel(day: string): string {
  const d = toDate(day);
  const jours = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  return `${jours[d.getDay()]} ${d.getDate()} ${mois[d.getMonth()]}`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** La phrase de la feuille de réussite, qui annonce aussi le rendez-vous de demain. */
export function streakLine(s: DailyState): string {
  if (s.streak <= 1) return 'Première lueur de la série · un autre bassin demain';
  const record = s.streak === s.best && s.streak > 2 ? ' · record' : '';
  return `Série de ${plural(s.streak, 'jour', 'jours')}${record} · un autre bassin demain`;
}
