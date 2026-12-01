import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
const sources = files(root).filter((f) => f.endsWith('.ts'));

describe('architecture', () => {
  it('aucun fichier TypeScript ne dépasse 400 lignes (pas de fichier-dieu)', () => {
    const big = sources.map((f) => ({ f: f.slice(root.length), n: readFileSync(f, 'utf8').split('\n').length })).filter((x) => x.n > 400);
    expect(big).toEqual([]);
  });
  it('le modèle, le générateur, le solveur et la partie ne touchent jamais au navigateur', () => {
    for (const f of sources.filter((x) => /\/(core|gen|solver|game)\//.test(x))) {
      const code = readFileSync(f, 'utf8');
      expect(code, f).not.toMatch(/\b(document|window|localStorage|navigator)\./);
      expect(code, f).not.toMatch(/from '\.\.\/(ui|render|app)\//);
    }
  });
});
