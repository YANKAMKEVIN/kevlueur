import { describe, expect, it } from 'vitest';
import { Session } from '../src/game/session';
import { buildLevel } from '../src/gen/levels';
import { CYCLE, EXTINCTION, HAUTEUR_MIN, VITRINE_ID, delaiVitrine, phaseVitrine, planVitrine, zoneVitrine } from '../src/render/vitrine';

describe('vitrine de l’accueil', () => {
  it('le bassin de vitrine est résolu dans sa position de solution, sans sceau ni jumelles', () => {
    const p = buildLevel(VITRINE_ID);
    const s = new Session(p, p.solution);
    expect(s.solved).toBe(true);
    expect(s.evaluation.bloomed).toBe(p.tiles.filter((t) => t.kind === 'lotus').length);
    expect(p.tiles.some((t) => t.locked || t.link >= 0)).toBe(false);
    // plusieurs couleurs de lumière, sinon la vitrine montre moins bien le jeu
    expect(new Set(p.tiles.filter((t) => t.kind === 'source').map((t) => t.light)).size).toBeGreaterThan(1);
  });

  it('chaque cycle s’allume, puis s’éteint, puis recommence', () => {
    expect(phaseVitrine(0)).toEqual({ cycle: 0, phase: 'allume' });
    expect(phaseVitrine(EXTINCTION - 0.01).phase).toBe('allume');
    expect(phaseVitrine(EXTINCTION + 0.01)).toEqual({ cycle: 0, phase: 'eteint' });
    expect(phaseVitrine(CYCLE + 0.1)).toEqual({ cycle: 1, phase: 'allume' });
    expect(phaseVitrine(-3)).toEqual({ cycle: 0, phase: 'allume' });
  });

  it('la lumière coule lentement depuis les pierres de lune, et d’un coup en mouvement réduit', () => {
    expect(delaiVitrine(0)).toBe(0);
    expect(delaiVitrine(2)).toBeCloseTo(0.32);
    expect(delaiVitrine(3)).toBeGreaterThan(delaiVitrine(2));
    expect(delaiVitrine(40)).toBe(1.6);
    expect(delaiVitrine(4, true)).toBe(0);
    // tout est allumé bien avant l'extinction
    expect(delaiVitrine(40) + 0.5).toBeLessThan(EXTINCTION);
  });

  it('la vitrine tient entre le sous-titre et les boutons, ou ne s’affiche pas', () => {
    expect(zoneVitrine(300, 700, 900)).toEqual({ top: 310, bottom: 210 });
    expect(zoneVitrine(300, 300 + HAUTEUR_MIN + 19, 900)).toBeNull();
    expect(zoneVitrine(300, 300 + HAUTEUR_MIN + 20, 900)).not.toBeNull();
  });
});

describe('plan de la vitrine', () => {
  const kinds = ['source', 'pipe', 'lotus', 'stone', 'lotus'] as const;
  const dist = [0, 1, 2, 2, 4];

  it('à l’allumage, la lumière repart des pierres de lune et chaque lotus fleurit après son allumage', () => {
    const p = planVitrine([...kinds], dist, 10, 'allume', []);
    expect(p.litAt[0]).toBe(10);
    expect(p.litAt[4]).toBeGreaterThan(p.litAt[2]);
    expect(p.fermer).toEqual([2, 4]);
    expect(p.eclosions.map((e) => e.tile)).toEqual([2, 4]);
    expect(p.eclosions[0].at).toBeGreaterThan(p.litAt[2]);
    expect(p.sources).toEqual([0]);
  });

  it('à l’extinction, seules les pierres de lune restent allumées', () => {
    const p = planVitrine([...kinds], dist, 16, 'eteint', [10, 11, 12, 12, 13]);
    expect(p.litAt).toEqual([10, 1e9, 1e9, 1e9, 1e9]);
    expect(p.eclosions).toEqual([]);
  });

  it('en mouvement réduit : tout s’allume d’un coup, sans pétales', () => {
    const p = planVitrine([...kinds], dist, 3, 'allume', [], true);
    expect(new Set(p.litAt)).toEqual(new Set([3]));
    expect(p.eclosions).toEqual([]);
    expect(p.sources).toEqual([]);
  });
});
