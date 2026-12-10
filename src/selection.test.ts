import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDictionary } from './dictionary';
import { gameWords } from './games';
import { advance, answer, MAX_NEW, openWords, pickRound, ROUND_LENGTH, seededRandom, shuffle } from './selection';
import { emptyGameStats, type GameStats, type WordStat } from './stats';

const { words } = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));
const NOW = Date.UTC(2026, 11, 10);
const DAY = 24 * 60 * 60 * 1000;
const pool = gameWords(words, false).slice(0, 100);
const ids = (list: readonly { id: string }[]) => list.map((w) => w.id);
const known = (streak: number, wrong = 0): WordStat => ({ shown: streak + wrong, correct: streak, wrong, streak, lastSeen: NOW - DAY });
/** Stats where the first `count` words of the pool have the given stat. */
const withStats = (count: number, stat: WordStat, open = 20): GameStats => ({
  open,
  words: Object.fromEntries(pool.slice(0, count).map((w) => [w.id, stat])),
});

describe('random helpers', () => {
  it('repeat with the same seed and shuffle without losing items', () => {
    const a = seededRandom(7);
    const b = seededRandom(7);
    expect([a(), a()]).toEqual([b(), b()]);
    const items = [1, 2, 3, 4, 5, 6];
    expect(shuffle(items, seededRandom(1)).toSorted((x, y) => x - y)).toEqual(items);
  });
});

describe('openWords', () => {
  it('are the first words of the pool', () => {
    expect(ids(openWords(pool, emptyGameStats()))).toEqual(ids(pool.slice(0, 20)));
    expect(openWords(pool.slice(0, 5), emptyGameStats())).toHaveLength(5);
  });
});

describe('advance', () => {
  it('opens 10 more words when 80 % of the open ones are learned', () => {
    expect(advance(pool, withStats(15, known(3))).open).toBe(20);
    expect(advance(pool, withStats(16, known(3))).open).toBe(30);
  });

  it('does not count a word learned before a mistake', () => {
    expect(advance(pool, withStats(16, { ...known(3), streak: 0 })).open).toBe(20);
  });

  it('opens as many steps as are due, up to the whole pool', () => {
    expect(advance(pool, withStats(39, known(3))).open).toBe(50);
    expect(advance(pool, withStats(40, known(3))).open).toBe(60);
    expect(advance(pool.slice(0, 25), withStats(25, known(3))).open).toBe(25);
  });
});

describe('answer', () => {
  it('records the answer and opens new words when due', () => {
    const game = withStats(15, known(3));
    const next = answer(pool, game, pool[15]?.id ?? '', true, NOW);
    expect(next.words[pool[15]?.id ?? '']?.correct).toBe(1);
    expect(next.open).toBe(20);
    const learned = withStats(16, known(2));
    const after = pool.slice(0, 16).reduce((g, w) => answer(pool, g, w.id, true, NOW), learned);
    expect(after.open).toBe(30);
  });
});

const open = (game: GameStats) => openWords(pool, game);

describe('pickRound', () => {
  it('starts with the ten most frequent words, each once', () => {
    for (const seed of [1, 2, 3]) {
      const round = pickRound(open(emptyGameStats()), emptyGameStats(), NOW, seededRandom(seed));
      expect(ids(round).toSorted()).toEqual(ids(pool.slice(0, ROUND_LENGTH)).toSorted());
    }
  });

  it('fills the round with new words while fewer seen ones than its tasks are open', () => {
    const game = withStats(4, known(1));
    const round = pickRound(open(game), game, NOW, seededRandom(4));
    expect(ids(round).toSorted()).toEqual(ids(pool.slice(0, ROUND_LENGTH)).toSorted());
  });

  it('takes at most three new words, the first of them, the rest from the seen ones', () => {
    const game = withStats(12, known(1));
    const round = pickRound(open(game), game, NOW, seededRandom(5));
    expect(new Set(ids(round)).size).toBe(ROUND_LENGTH);
    const fresh = ids(round).filter((id) => !game.words[id]);
    expect(fresh.toSorted()).toEqual(ids(pool.slice(12, 12 + MAX_NEW)).toSorted());
  });

  it('takes only open words', () => {
    const game = withStats(20, known(1));
    const allowed = new Set(ids(pool.slice(0, 20)));
    for (const seed of [1, 2, 3]) expect(pickRound(open(game), game, NOW, seededRandom(seed)).every((w) => allowed.has(w.id))).toBe(true);
  });

  it('brings words with mistakes back more often', () => {
    const game: GameStats = {
      open: 20,
      words: Object.fromEntries(pool.slice(0, 20).map((w, i) => [w.id, i < 10 ? known(1, 4) : known(5)])),
    };
    const hard = new Set(ids(pool.slice(0, 10)));
    let often = 0;
    let rarely = 0;
    for (let seed = 1; seed <= 50; seed++)
      for (const w of pickRound(open(game), game, NOW, seededRandom(seed))) {
        if (hard.has(w.id)) often++;
        else rarely++;
      }
    expect(often).toBeGreaterThan(rarely);
  });

  it('is as long as the open words when fewer are open than its tasks, without repeats (decision 47)', () => {
    const cards = pool.slice(30, 34);
    for (const seed of [1, 2, 3]) {
      const round = pickRound(cards, emptyGameStats(), NOW, seededRandom(seed));
      expect(ids(round).toSorted()).toEqual(ids(cards).toSorted());
    }
  });

  it('gives an empty round without open words', () => {
    expect(pickRound([], emptyGameStats(), NOW, seededRandom(1))).toEqual([]);
  });
});
