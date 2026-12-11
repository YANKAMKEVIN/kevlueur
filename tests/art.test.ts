import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/gen/levels';

describe('illustrations peintes', () => {
  it('le titre et chaque jardin ont leur illustration, légère pour le téléphone', () => {
    for (const k of ['titre', ...CHAPTERS.map((c) => c.art)]) {
      const file = `public/art/${k}.webp`;
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeLessThan(250_000);
    }
  });
});
