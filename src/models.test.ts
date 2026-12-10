import { describe, expect, it } from 'vitest';
import { BINYANIM } from './dictionary';
import { MODELS, isModel } from './models';
import { texts } from './texts';

const patterns = MODELS.map((m) => m.pattern);

describe('MODELS', () => {
  it('are written once each, in NFC', () => {
    expect(new Set(patterns).size).toBe(patterns.length);
    for (const p of patterns) expect(p).toBe(p.normalize('NFC'));
  });

  it("are patterns on ק־ט־ל (a hollow root's without ט)", () => {
    for (const m of MODELS.filter((x) => x.kind !== 'suffix')) expect(m.pattern).toMatch(/ק.*ל/u);
  });

  it('are suffixes after a maqaf', () => {
    for (const m of MODELS.filter((x) => x.kind === 'suffix')) expect(m.pattern).toMatch(/^־/u);
  });

  it("know a participle's binyan", () => {
    for (const m of MODELS.filter((x) => x.kind === 'participle')) expect(BINYANIM).toContain(m.binyan);
  });

  it('carry a stressed transliteration and a meaning each', () => {
    for (const m of MODELS) {
      expect(m.translit).toMatch(/́/u);
      expect(texts.models.meanings[m.pattern]).toBeTruthy();
    }
    expect(Object.keys(texts.models.meanings).filter((p) => !isModel(p))).toEqual([]);
  });

  it('are told from any other text', () => {
    expect(isModel('מִקְטָל')).toBe(true);
    expect(isModel('מִקְטוּלִית')).toBe(false);
    expect(isModel(1)).toBe(false);
  });
});
