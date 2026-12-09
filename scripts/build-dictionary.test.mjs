import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('src/data/dictionary.json', () => {
  it('is what data/ builds (rerun scripts/build-dictionary.mjs after a change of data/)', () => {
    const script = resolve(import.meta.dirname, 'build-dictionary.mjs');
    expect(() => execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' })).not.toThrow();
  });
});
