import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDictionary } from './dictionary';
import { describeHits, search, searchIndex, type Found } from './search';

const { words } = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));
const index = searchIndex(words);
const ids = (found: Found[]) => found.map((f) => f.word.id);
const first = (query: string) => {
  const [found] = search(index, query);
  if (!found) throw new Error(`nothing for ${query}`);
  return found;
};
/** The dictionary's words of a root by frequency. */
const ofRoot = (root: string) =>
  words
    .filter((w) => w.root?.join('') === root)
    .toSorted((a, b) => a.rank - b.rank)
    .map((w) => w.id);
const hitLabels = (found: Found) => describeHits(found.hits).map(({ form, label }) => `${form.nikud} · ${label}`);

describe('search in Hebrew', () => {
  it('finds a word by its headword, without nikud', () => {
    expect(first('ספר').word.id).toBe('ספר');
    expect(first('סֵפֶר').word.id).toBe('ספר');
    expect(first('ספר').hits).toEqual([]);
  });

  it('finds a word by any form and tells which', () => {
    const books = first('ספרים');
    expect(books.word.id).toBe('ספר');
    expect(hitLabels(books)).toEqual(['סְפָרִים · мн. ч.']);
    const ate = first('אכלתי');
    expect(ate.word.id).toBe('אכל');
    expect(hitLabels(ate)).toEqual(['אָכַלְתִּי · прош., я']);
  });

  it("finds a verb by its dictionary form, the past's он", () => {
    const wrote = search(index, 'כתב').find((f) => f.word.id === 'כתב');
    if (!wrote) throw new Error('no כתב');
    expect(hitLabels(wrote)).toEqual(['כָּתַב · прош., он']);
  });

  it('reads final letters as regular ones', () => {
    expect(first('שלומ').word.id).toBe('שלום');
  });

  it('separates the prefixes ו, ש/כש, מ ל ב כ and ה after an exact match', () => {
    const home = first('בבית');
    expect(home.word.id).toBe('בית');
    expect(home.prefix).toBe('ב');
    expect(first('ומהבית')).toMatchObject({ prefix: 'ומה', word: { id: 'בית' } });
    expect(first('כשהוא')).toMatchObject({ prefix: 'כש', word: { id: 'הוא' } });
    expect(first('והספרים')).toMatchObject({ prefix: 'וה', word: { id: 'ספר' } });
    const number = search(index, 'מספר');
    expect(number[0]).toMatchObject({ prefix: '', word: { id: 'מספר' } });
    expect(number.find((f) => f.word.id === 'ספר')?.prefix).toBe('מ');
  });

  it('then the words of the root, then the forms that start with the query, by frequency', () => {
    // The noun כְּתָב, whose headword it is, before the verb's past כָּתַב; then the root's מִכְתָּב.
    const found = search(index, 'כתב');
    expect(ids(found).slice(0, 3)).toEqual(['כתב~2', 'כתב', 'מכתב']);
    // No word is ספו itself (ספ is: סַף), so all of them are forms that start with it.
    const start = search(index, 'ספו');
    expect(start.length).toBeGreaterThan(3);
    const ranks = start.map((f) => f.word.rank);
    expect(ranks).toEqual(ranks.toSorted((a, b) => a - b));
    expect(new Set(ids(start)).size).toBe(start.length);
  });

  it('finds only the words of a root spelled with separators, by frequency', () => {
    // The words of a root grow with each wave: those of the first are there, in order.
    expect(ids(search(index, 'ס־פ־ר'))).toEqual(ofRoot('ספר'));
    expect(ofRoot('ספר')).toEqual(expect.arrayContaining(['סיפר', 'ספר', 'מספר', 'סיפור']));
    expect(ids(search(index, 'כ.ת.ב'))).toEqual(ofRoot('כתב'));
    expect(ofRoot('כתב')).toEqual(expect.arrayContaining(['כתב', 'מכתב']));
  });

  it('finds nothing for letters no form has', () => {
    expect(search(index, 'קקקק')).toEqual([]);
  });
});

describe('search in Russian', () => {
  it('finds a translation by the start of its words, without case and ё', () => {
    expect(first('книга').word.id).toBe('ספר');
    expect(first('КНИГ').word.id).toBe('ספר');
    expect(ids(search(index, 'ещё'))).toEqual(ids(search(index, 'еще')));
  });

  it('puts a whole translation before its start, and that before a word inside', () => {
    const found = search(index, 'дом');
    expect(found[0]?.word.id).toBe('בית');
  });
});

describe('search by transliteration', () => {
  it("finds a word by its headword's Cyrillic, without stress, case and ё", () => {
    expect(first('шалом').word.id).toBe('שלום');
    expect(first('ШАЛО́М').word.id).toBe('שלום');
    expect(first('шалом').hits).toEqual([]);
  });

  it('reads х for ה (written h), and ь, й, a hyphen and a doubled letter as nothing', () => {
    expect(first('ху').word.id).toBe('הוא');
    expect(first('баит').word.id).toBe('בית');
    expect(first('лихьот').word.id).toBe('היה');
  });

  it('finds a word by any form and tells which', () => {
    const books = first('сфарим');
    expect(books.word.id).toBe('ספר');
    expect(hitLabels(books)).toEqual(['סְפָרִים · мн. ч.']);
  });

  it('puts a translation that is the query first, then a headword that sounds so, then the starts of both', () => {
    // «ад» is a Russian word (גֵּיהִנּוֹם, תֹּפֶת) and the sound of עַד: every word
    // translated so comes first, עַד right after them.
    const hell = search(index, 'ад');
    const sound = ids(hell).indexOf('עד');
    expect(sound).toBeGreaterThan(0);
    expect(hell.slice(0, sound).every((h) => h.word.senses.some((s) => s.ru.includes('ад')))).toBe(true);
    // No translation is «тов»: טוֹב first, then the words whose translation starts so (товарищ…).
    const good = search(index, 'тов');
    expect(good[0]?.word.id).toBe('טוב');
    expect(good.length).toBeGreaterThan(1);
  });

  it('finds the forms that start with the query after the translations', () => {
    const found = ids(search(index, 'шало'));
    expect(found).toContain('שלום');
  });

  it('finds nothing for an empty query', () => {
    expect(search(index, '  ')).toEqual([]);
  });
});
