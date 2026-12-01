import { describe, expect, it } from 'vitest';
import { WIN_TITLES, nextReward, performanceLine, winTitle } from '../src/game/praise';
import { TO_UNLOCK_INFINITE, TO_UNLOCK_NEXT } from '../src/game/progress';
import { CHAPTERS, allLevelIds, levelId } from '../src/gen/levels';
import { freshSave } from '../src/save/save';

const rec = { taps: 1, seconds: 1, hints: 0 };
const feat = { taps: 20, par: 12, hints: 1, seconds: 80, lotus: 3 };

describe('carte « bassin apaisé »', () => {
  it('huit titres différents, et tous servent sur les 60 bassins', () => {
    expect(WIN_TITLES.length).toBe(8);
    expect(new Set(WIN_TITLES).size).toBe(8);
    const seen = new Set(allLevelIds().map((id) => winTitle(id, 12, false)));
    expect(seen.size).toBe(8);
  });
  it('même bassin et mêmes gestes : même titre ; jardin terminé : titre du jardin', () => {
    expect(winTitle('aube-4', 9, false)).toBe(winTitle('aube-4', 9, false));
    expect(WIN_TITLES).toContain(winTitle('aube-4', 9, false));
    expect(winTitle('aube-12', 9, true)).toBe('Jardin apaisé');
  });
  it('la phrase nomme la réussite la plus remarquable', () => {
    expect(performanceLine({ ...feat, taps: 1, par: 1, hints: 0 })).toBe('Un seul geste, et tout s’éclaire.');
    expect(performanceLine({ ...feat, taps: 12, hints: 0 })).toBe('Pas un geste de trop.');
    expect(performanceLine({ ...feat, hints: 0, seconds: 12.4 })).toBe('Apaisé en 12 secondes, sans indice.');
    expect(performanceLine({ ...feat, hints: 0, seconds: 0.2 })).toBe('Apaisé en 1 seconde, sans indice.');
    expect(performanceLine({ ...feat, hints: 0 })).toBe('3 lotus éclos sans aucun indice.');
    expect(performanceLine(feat)).toBe('3 lotus éclos en 20 gestes.');
    expect(performanceLine({ ...feat, lotus: 1, taps: 1, par: 0 })).toBe('1 lotus éclos en 1 geste.');
  });
  it('la récompense annoncée : jardin suivant, puis jardin infini, puis le chemin parcouru', () => {
    const s = freshSave();
    s.completed[levelId(0, 0)] = rec;
    expect(nextReward(s, 0)).toBe(`Encore ${TO_UNLOCK_NEXT - 1} bassins pour ouvrir « ${CHAPTERS[1].name} »`);
    for (let l = 0; l < TO_UNLOCK_NEXT - 1; l++) s.completed[levelId(0, l)] = rec;
    expect(nextReward(s, 0)).toBe(`Encore 1 bassin pour ouvrir « ${CHAPTERS[1].name} »`);
    for (let l = 0; l < TO_UNLOCK_NEXT; l++) s.completed[levelId(0, l)] = rec;
    expect(nextReward(s, 0)).toBe(`Jardin infini dans ${TO_UNLOCK_INFINITE - TO_UNLOCK_NEXT} bassins`);
    for (let l = 0; l < 12; l++) s.completed[levelId(0, l)] = rec;
    expect(nextReward(s, 0)).toBe(`« ${CHAPTERS[1].name} » vous ouvre ses portes`);
    s.completed[levelId(1, 0)] = rec;
    expect(nextReward(s, 0)).toBe('13 / 60 bassins apaisés');
    expect(nextReward(s, 1)).toBe(`Encore ${TO_UNLOCK_NEXT - 1} bassins pour ouvrir « ${CHAPTERS[2].name} »`);
    delete s.completed[levelId(0, 11)];
    expect(nextReward(s, 0)).toBe('11 / 12 bassins apaisés dans ce jardin');
  });
  it('dernier jardin et jardin infini', () => {
    const s = freshSave();
    for (const id of allLevelIds()) s.completed[id] = rec;
    expect(nextReward(s, CHAPTERS.length - 1)).toBe('Les cinq jardins sont apaisés');
    s.infinite.solved = 1;
    expect(nextReward(s, null)).toBe('1 bassin apaisé au jardin infini');
    s.infinite.solved = 7;
    expect(nextReward(s, null)).toBe('7 bassins apaisés au jardin infini');
  });
});
