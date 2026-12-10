import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('src/data/dictionary.json', () => {
  it('is what data/ builds (rerun scripts/build-dictionary.mjs after a change of data/)', () => {
    const script = resolve(import.meta.dirname, 'build-dictionary.mjs');
    expect(() => execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' })).not.toThrow();
  });
});

describe('data/verbs.json', () => {
  const verbs = JSON.parse(readFileSync(resolve(import.meta.dirname, '../data/verbs.json'), 'utf8'));

  it("gives every verb a root of plain letters (Wiktionary's שׁוב has a dot)", () => {
    expect(verbs.filter((v) => !v.root.every((l) => /^[א-ת]$/u.test(l))).map((v) => v.id)).toEqual([]);
  });

  it('gives every verb its infinitive, but pual, hufal, יָכוֹל and נִהְיָה, which have none in use', () => {
    const without = verbs
      .filter((v) => !v.infinitive && !['pual', 'hufal'].includes(v.binyan) && !['יכול', 'נהיה'].includes(v.id))
      .map((v) => v.id);
    expect(without).toEqual([]);
  });
});
