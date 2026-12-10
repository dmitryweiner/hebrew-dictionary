import { describe, expect, it } from 'vitest';
import { MODELS } from '../../src/models.ts';
import { canonical, strict } from './models.mjs';

const root = (letters) => [...letters];

describe('strict', () => {
  it.each([
    ['מִשְׁפָּט', 'שפט', 'מִקְטָל'],
    ['כֶּלֶב', 'כלב', 'קֶטֶל'],
    ['בְּדִיקָה', 'בדק', 'קְטִילָה'],
    ['גָּדוֹל', 'גדל', 'קָטוֹל'],
    ['גָּדֹל', 'גדל', 'קָטוֹל'],
    ['סִכּוּם', 'סכמ', 'קִטּוּל'],
    ['בַּלָּשׁ', 'בלש', 'קַטָּל'],
  ])('confirms %s, root %s, in %s', (word, letters, pattern) => {
    expect(strict(pattern, root(letters), word)).toBe(true);
  });

  it.each([
    ['כֶּלֶב', 'כלב', 'קֵטֶל'],
    ['בַּלָּשׁ', 'בלש', 'קָטָל'],
    ['מִשְׁפָּט', 'שפט', 'מַקְטֵל'],
  ])('refutes %s, root %s, in %s', (word, letters, pattern) => {
    expect(strict(pattern, root(letters), word)).toBe(false);
  });

  it.each([
    ['מַעֲבָר', 'עבר', 'מִקְטָל', 'a guttural'],
    ['מַצָּב', 'נצב', 'מַקְטָל', 'a nun'],
    ['בַּיִת', 'בית', 'קֶטֶל', 'a yod'],
    ['מְסִבָּה', 'סבב', 'מְקִטָּה', 'a doubled letter'],
    ['תִּזְמֹרֶת', 'תזמר', 'תִּקְטֹלֶת', 'four letters'],
  ])('leaves %s to a person: %s', (word, letters, pattern) => {
    expect(strict(pattern, root(letters), word)).toBeNull();
  });

  it('checks a suffix by the end of the word', () => {
    expect(strict('־ִי', root('אנש'), 'אִישִׁי')).toBe(true);
    expect(strict('־וּת', root('אפשר'), 'אֶפְשָׁרוּת')).toBe(true);
    expect(strict('־ִי', root('גדל'), 'גָּדוֹל')).toBe(false);
  });
});

describe('canonical', () => {
  it("writes Wiktionary's pattern as the list does", () => {
    expect(canonical('קָטֹל')).toBe('קָטוֹל');
    expect(canonical('קָטוֹל')).toBe('קָטוֹל');
    expect(canonical('קֹטֵל')).toBe('קוֹטֵל');
    expect(canonical('מִקְטָל')).toBe('מִקְטָל');
  });

  it('takes a kubutz for a shuruk and needs no doubling: one model for a learner', () => {
    expect(canonical('קְטוּלָה')).toBe('קְטֻלָּה');
  });

  it('finds every model of the list as itself: no two are alike', () => {
    for (const m of MODELS) expect(canonical(m.pattern)).toBe(m.pattern);
  });

  it('knows no pattern outside the list', () => {
    expect(canonical('קְטַלְטוּלָה')).toBeUndefined();
    expect(canonical(undefined)).toBeUndefined();
  });
});
