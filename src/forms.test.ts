import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDictionary, type Word } from './dictionary';
import { formsOf, placeLabel } from './forms';

const { words } = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));
const word = (id: string): Word => {
  const found = words.find((w) => w.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
};
const places = (id: string) => formsOf(word(id)).map(({ place }) => [place.table, place.slot].filter(Boolean).join('.'));

describe('formsOf', () => {
  it("lists a verb's forms in the card's order: infinitive, present, past, future, literary future, imperative", () => {
    const list = places('כתב');
    expect(list.slice(0, 6)).toEqual(['infinitive', 'present.ms', 'present.fs', 'present.mp', 'present.fp', 'past.1s']);
    expect(list.slice(5, 14)).toEqual(['1s', '2ms', '2fs', '3ms', '3fs', '1p', '2mp', '2fp', '3p'].map((s) => `past.${s}`));
    expect(list.filter((p) => p.startsWith('future.'))).toHaveLength(10);
    expect(list.slice(-6)).toEqual([
      'futureLiterary.2fp',
      'futureLiterary.3fp',
      'imperative.2ms',
      'imperative.2fs',
      'imperative.2mp',
      'imperative.2fp',
    ]);
    expect(formsOf(word('כתב'))[0]?.form.nikud).toBe('לִכְתֹּב');
  });

  it("lists a noun's numbers and constructs, then its possessives", () => {
    const list = places('ספר');
    expect(list.slice(0, 4)).toEqual(['pl', 'cons', 'plcons', 'possSg.1s']);
    expect(list.slice(3, 13)).toEqual(['1s', '2ms', '2fs', '3ms', '3fs', '1p', '2mp', '2fp', '3mp', '3fp'].map((s) => `possSg.${s}`));
    expect(list.filter((p) => p.startsWith('possPl.'))).toHaveLength(10);
  });

  it("lists an adjective's forms and a preposition's persons in order", () => {
    expect(places('גדול')).toEqual(['fs', 'mp', 'fp']);
    expect(places('ב').slice(0, 4)).toEqual(['persons.1s', 'persons.2ms', 'persons.2fs', 'persons.3ms']);
  });

  it('gives nothing for a word without forms', () => {
    expect(formsOf(word('לא'))).toEqual([]);
  });
});

describe('placeLabel', () => {
  it('names a tense and its person', () => {
    expect(placeLabel([{ table: 'past', slot: '1s' }])).toBe('прош., я');
    expect(placeLabel([{ table: 'present', slot: 'fp' }])).toBe('наст., ж. р. мн. ч.');
    expect(placeLabel([{ table: 'infinitive' }])).toBe('инфинитив');
  });

  it('joins the persons one form serves', () => {
    expect(
      placeLabel([
        { table: 'future', slot: '2ms' },
        { table: 'future', slot: '3fs' },
      ]),
    ).toBe('буд., ты (м.), она');
  });

  it('names numbers, constructs and possessives', () => {
    expect(placeLabel([{ table: 'pl' }])).toBe('мн. ч.');
    expect(placeLabel([{ table: 'plcons' }])).toBe('смихут мн. ч.');
    expect(placeLabel([{ table: 'possSg', slot: '1s' }])).toBe('мой');
    expect(placeLabel([{ table: 'possPl', slot: '2fs' }])).toBe('твои (ж.)');
    expect(placeLabel([{ table: 'persons', slot: '3fp' }])).toBe('они (ж.)');
  });

  it('joins different places with a semicolon', () => {
    expect(placeLabel([{ table: 'possSg', slot: '1s' }, { table: 'plcons' }])).toBe('мой; смихут мн. ч.');
  });
});
