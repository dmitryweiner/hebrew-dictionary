import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDictionary } from './dictionary';
import { gameWords } from './games';
import { FIRST_MEETING, MEETING, nextToMeet, toMeet } from './meeting';

const { words } = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));
const pool = gameWords(words, false);
const ids = (list: readonly { id: string }[]) => list.map((w) => w.id);
const at = (i: number) => {
  const word = pool[i];
  if (!word) throw new Error(`no word ${i}`);
  return word;
};

describe('nextToMeet (decision 48)', () => {
  it(`gives the ${FIRST_MEETING} most frequent words the first time`, () => {
    expect(ids(nextToMeet(pool, new Set()))).toEqual(ids(pool.slice(0, FIRST_MEETING)));
  });

  it(`then the next ${MEETING} not met yet, skipping the met ones`, () => {
    const met = new Set([...ids(pool.slice(0, 10)), at(12).id]);
    expect(ids(nextToMeet(pool, met))).toEqual(ids([at(10), at(11), at(13), at(14), at(15)]));
  });

  it('is empty when every word is met', () => {
    expect(nextToMeet(pool.slice(0, 3), new Set(ids(pool.slice(0, 3))))).toEqual([]);
  });
});

describe('toMeet', () => {
  it('gives the words not met yet, each once, in the order they come', () => {
    const [a, b, c] = [at(0), at(1), at(2)];
    expect(ids(toMeet([b, a, b, c, a], new Set([c.id])))).toEqual(ids([b, a]));
    expect(toMeet([a], new Set([a.id]))).toEqual([]);
  });
});
