import { describe, expect, it } from 'vitest';
import { LIGHTS } from '../src/core/color';
import { type Deficiency, contrast, deltaE, hex, simulate } from './support/vision';

const DEFICIENCIES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];
const lights = [1, 2, 3, 4, 5, 6, 7].map((l) => LIGHTS[l]);

describe('palette des lumières', () => {
  it('reste lisible pour les daltoniens : ΔE ≥ 10 entre deux lumières, dans chaque simulation', () => {
    for (const d of DEFICIENCIES) {
      for (let i = 0; i < lights.length; i++) {
        for (let j = i + 1; j < lights.length; j++) {
          const e = deltaE(simulate(hex(lights[i].hex), d), simulate(hex(lights[j].hex), d));
          expect(e, `${lights[i].name} / ${lights[j].name} en ${d}`).toBeGreaterThanOrEqual(10);
        }
      }
    }
  });
  it('distingue nettement les lumières en vision ordinaire (ΔE ≥ 30)', () => {
    for (let i = 0; i < lights.length; i++) {
      for (let j = i + 1; j < lights.length; j++) {
        expect(deltaE(hex(lights[i].hex), hex(lights[j].hex)), `${lights[i].name} / ${lights[j].name}`).toBeGreaterThanOrEqual(30);
      }
    }
  });
  it('chaque lumière porte aussi un signe qui lui est propre (jamais la couleur seule)', () => {
    const glyphs = lights.map((l) => l.glyph);
    for (const g of glyphs) expect(g.length).toBeGreaterThan(0);
    expect(new Set(glyphs).size).toBe(lights.length);
  });
  it('chaque lumière ressort sur l’eau de nuit (contraste ≥ 4,5:1)', () => {
    for (const l of lights) expect(contrast(hex(l.hex), hex('#0a1122')), l.name).toBeGreaterThanOrEqual(4.5);
  });
});

describe('outils de couleur', () => {
  it('calcule le contraste WCAG', () => {
    expect(contrast(hex('#000000'), hex('#ffffff'))).toBeCloseTo(21, 1);
    expect(contrast(hex('#777777'), hex('#ffffff'))).toBeCloseTo(4.48, 1);
  });
  it('laisse le gris inchangé dans chaque simulation', () => {
    for (const d of DEFICIENCIES) for (const v of simulate([128, 128, 128], d)) expect(Math.abs(v - 128)).toBeLessThanOrEqual(2);
  });
});
