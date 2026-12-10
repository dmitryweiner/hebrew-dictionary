import { describe, expect, it } from 'vitest';
import { stressFrom, translit } from './nikud.mjs';

describe('stressFrom', () => {
  it("puts Wiktionary's stress on the Cyrillic of the rules", () => {
    expect(stressFrom('kélev', 'келев')).toBe('ке́лев');
    expect(stressFrom('davár', 'давар')).toBe('дава́р');
  });

  it("puts a writer's Cyrillic stress there too, counted from the end", () => {
    expect(stressFrom('кале́тет', translit('קַלֶּטֶת'))).toBe('кале́тет');
    expect(stressFrom('праи́', 'праи')).toBe('праи́');
    expect(stressFrom('ципо́р', 'ципор')).toBe('ципо́р');
  });

  it('leaves the Cyrillic as it is without a stress or with a phrase', () => {
    expect(stressFrom('келев', 'келев')).toBe('келев');
    expect(stressFrom('бе-сэ́дер', 'бесэдер')).toBe('бесэдер');
  });
});
