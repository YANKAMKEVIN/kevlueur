import { describe, expect, it } from 'vitest';
import { DAILY_FROM, dailyPick, dailyUnlocked, dayLabel, freshDaily, liveStreak, markDaily, shiftDay, streakLine, weekOf } from '../src/game/daily';
import { CHAPTERS, buildDaily, levelId } from '../src/gen/levels';
import { chapterUnlocked } from '../src/game/progress';
import { Session } from '../src/game/session';
import { decode, encode, freshSave, validate } from '../src/save/save';
import { solve } from '../src/solver/solver';

const finish = (n: number) => {
  const s = freshSave();
  for (let i = 0; i < n; i++) s.completed[levelId(Math.floor(i / 12), i % 12)] = { taps: 1, seconds: 1, hints: 0 };
  return s;
};

describe('bassin du jour', () => {
  it(`n'apparaît qu'après ${DAILY_FROM} bassins : l'accueil reste à un seul bouton au début`, () => {
    expect(dailyUnlocked(finish(DAILY_FROM - 1))).toBe(false);
    expect(dailyUnlocked(finish(DAILY_FROM))).toBe(true);
  });

  it('la série grandit d’un jour à l’autre, une seule fois par jour, et repart à 1 après un jour manqué', () => {
    let s = markDaily(freshDaily(), '2026-12-07');
    s = markDaily(s, '2026-12-08');
    s = markDaily(s, '2026-12-09');
    expect(markDaily(s, '2026-12-09')).toBe(s);
    expect(s).toMatchObject({ last: '2026-12-09', streak: 3, best: 3 });
    expect(liveStreak(s, '2026-12-10')).toBe(3);
    expect(liveStreak(s, '2026-12-11')).toBe(0);
    const later = markDaily(s, '2026-12-11');
    expect(later).toMatchObject({ streak: 1, best: 3 });
    expect(streakLine(s)).toBe('Série de 3 jours · record · un autre bassin demain');
    expect(streakLine(later)).toBe('Première lueur de la série · un autre bassin demain');
  });

  it('les jours se comptent par le calendrier, fins de mois et d’année comprises', () => {
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    expect(dayLabel('2026-12-09')).toBe('mercredi 9 décembre');
  });

  it('la semaine va du lundi au dimanche et allume les jours apaisés', () => {
    const s = markDaily(markDaily(freshDaily(), '2026-12-07'), '2026-12-08');
    const w = weekOf(s, '2026-12-09');
    expect(w.map((d) => d.label).join('')).toBe('LMMJVSD');
    expect(w.map((d) => d.done)).toEqual([true, true, false, false, false, false, false]);
    expect(w.findIndex((d) => d.today)).toBe(2);
    expect(w.filter((d) => d.future)).toHaveLength(4);
  });

  it('un bassin neuf chaque jour, le même toute la journée, pris dans un jardin déjà ouvert et toujours soluble', () => {
    const save = finish(DAILY_FROM);
    const ids = new Set<string>();
    for (let k = 0; k < 10; k++) {
      const day = shiftDay('2026-12-01', k);
      const pick = dailyPick(save, day);
      expect(chapterUnlocked(save, pick.chapter)).toBe(true);
      expect(pick.level).toBeGreaterThanOrEqual(3);
      expect(pick.level).toBeLessThan(CHAPTERS[pick.chapter].levels.length);
      const p = buildDaily(day, pick.chapter, pick.level);
      expect(buildDaily(day, pick.chapter, pick.level).tiles.map((t) => t.kind)).toEqual(p.tiles.map((t) => t.kind));
      const session = new Session(p);
      expect(session.solved).toBe(false);
      expect(solve(session.board).rotations).not.toBeNull();
      ids.add(JSON.stringify(p.tiles.map((t) => t.kind)) + p.tiles.length + pick.level);
    }
    expect(ids.size).toBeGreaterThan(5);
  });

  it('la série passe la sauvegarde, et une ancienne sauvegarde sans série reste valide', () => {
    const save = freshSave();
    save.daily = markDaily(markDaily(freshDaily(), '2026-12-08'), '2026-12-09');
    save.progress['jour-2026-12-09'] = [1, 2, 0];
    const back = decode(encode(save));
    expect(back.daily).toEqual(save.daily);
    expect(back.progress['jour-2026-12-09']).toEqual([1, 2, 0]);
    const old = validate({ completed: {}, settings: {} });
    expect(old.daily).toEqual(freshDaily());
    expect(validate({ daily: { last: 'hier', streak: 9, days: ['2026-12-09', 3] } }).daily).toEqual({ last: null, streak: 0, best: 0, days: ['2026-12-09'] });
  });
});
