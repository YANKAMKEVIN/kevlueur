/** Bassin du jour côté application : date du jour, carte de l'accueil, ouverture et victoire. */
import { CHAPTERS, buildDaily } from '../gen/levels';
import { dailyPick, dailyUnlocked, dayKey, dayLabel, doneToday, liveStreak, markDaily, streakLine, weekOf } from '../game/daily';
import { Session } from '../game/session';
import type { DailyView } from '../ui/screens';
import type { App } from './app';

const params = new URLSearchParams(location.search);

/** Aujourd'hui (le parcours automatisé peut fixer la date avec ?bot&jour=AAAA-MM-JJ). */
export function today(): string {
  const forced = params.get('jour');
  return params.has('bot') && forced && /^\d{4}-\d{2}-\d{2}$/.test(forced) ? forced : dayKey(new Date());
}

export function dailyView(app: App): DailyView | undefined {
  const save = app.save;
  if (!dailyUnlocked(save)) return undefined;
  const day = today();
  const pick = dailyPick(save, day);
  return {
    label: dayLabel(day),
    garden: CHAPTERS[pick.chapter].name,
    streak: liveStreak(save.daily, day),
    done: doneToday(save.daily, day),
    week: weekOf(save.daily, day),
  };
}

export function openDaily(app: App) {
  const day = today();
  const { chapter, level } = dailyPick(app.save, day);
  const id = `jour-${day}`;
  // Les bassins du jour d'avant ne se reprennent plus : on n'en garde pas la trace.
  for (const k of Object.keys(app.save.progress)) if (k.startsWith('jour-') && k !== id) delete app.save.progress[k];
  app.current = { kind: 'daily', day, chapter };
  app.startSession(new Session(buildDaily(day, chapter, level), app.save.progress[id]), 'Bassin du jour', dayLabel(day));
}

/** Le bassin du jour est apaisé : la série grandit et la semaine s'allume. */
export function winDaily(app: App, day: string) {
  app.save.daily = markDaily(app.save.daily, day);
  return { line: streakLine(app.save.daily), week: weekOf(app.save.daily, day) };
}
