import { describe, expect, it } from 'vitest';
import { MODELS } from '../../src/models.ts';
import { canonical, fromWiktionary, modelsHead, strict } from './models.mjs';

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

  it("takes a root's final letters and a shin's dot as plain letters", () => {
    expect(strict('מִקְטָל', ['שׁ', 'פ', 'ט'], 'מִשְׁפָּט')).toBe(true);
    expect(strict('קֶטֶל', ['כ', 'ס', 'ף'], 'כֶּסֶף')).toBe(true);
  });

  it('checks a suffix by the end of the word', () => {
    expect(strict('־ִי', root('אנש'), 'אִישִׁי')).toBe(true);
    expect(strict('־וּת', root('אפשר'), 'אֶפְשָׁרוּת')).toBe(true);
    expect(strict('־ִי', root('גדל'), 'גָּדוֹל')).toBe(false);
  });
});

describe('fromWiktionary', () => {
  it("gives Wiktionary's model as the list writes it where the check confirms it", () => {
    expect(fromWiktionary('קָטֹל', ['ג', 'ד', 'ל'], 'גָּדוֹל')).toBe('קָטוֹל');
  });

  it('gives none where the check leaves it to a person or refutes it', () => {
    expect(fromWiktionary('קֶטֶל', ['ב', 'י', 'ת'], 'בַּיִת')).toBeUndefined();
    expect(fromWiktionary('קֵטֶל', ['כ', 'ל', 'ב'], 'כֶּלֶב')).toBeUndefined();
    expect(fromWiktionary(undefined, ['כ', 'ל', 'ב'], 'כֶּלֶב')).toBeUndefined();
  });
});

describe('modelsHead', () => {
  const words = [
    { rank: 9, lemma: { nikud: 'דֶּרֶךְ' }, model: 'קֶטֶל' },
    { rank: 3, lemma: { nikud: 'יֶלֶד' }, model: 'קֶטֶל' },
    { rank: 12, lemma: { nikud: 'כֶּלֶב' }, model: 'קֶטֶל' },
    { rank: 5, lemma: { nikud: 'אִישִׁי' }, model: '־ִי' },
    { rank: 1, lemma: { nikud: 'לֹא' } },
  ];

  it("lists every model with the dictionary's two most frequent words of it", () => {
    const head = modelsHead(words);
    expect(head).toMatch(/^# models: /u);
    expect(head).toContain('קֶטֶל (יֶלֶד, דֶּרֶךְ)');
    expect(head).toContain('־ִי (אִישִׁי)');
    for (const m of MODELS) expect(head).toContain(m.pattern);
  });

  it('is one line', () => {
    expect(modelsHead(words)).not.toContain('\n');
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
