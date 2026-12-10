import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDictionary, type Word } from './dictionary';
import { gameWords } from './games';
import { gameProgress, HARDEST, learnedIn } from './progress';
import { emptyGameStats, type GameStats, type WordStat } from './stats';

const { words: all } = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));
const pool = gameWords(all, false);
const NOW = Date.UTC(2026, 11, 10);
const stat = (correct: number, wrong: number, streak = 0): WordStat => ({ shown: correct + wrong, correct, wrong, streak, lastSeen: NOW });
const ids = (list: readonly { word: Word }[]) => list.map((x) => x.word.id);
const id = (i: number) => pool[i]?.id ?? '';

describe('gameProgress (decision 53)', () => {
  it('of a game never played: its words, the first 20 open, nothing learned or answered', () => {
    expect(gameProgress(pool, emptyGameStats(), pool)).toEqual({
      total: pool.length,
      open: 20,
      learned: 0,
      answers: 0,
      correct: 0,
      hardest: [],
    });
    expect(gameProgress(pool.slice(0, 5), emptyGameStats(), pool)).toMatchObject({ total: 5, open: 5 });
  });

  it('counts the learned of the open words, every answer and the right ones', () => {
    const game: GameStats = {
      open: 30,
      words: { [id(0)]: stat(3, 0, 3), [id(1)]: stat(4, 1, 3), [id(2)]: stat(1, 2), [id(3)]: stat(2, 0, 2) },
    };
    expect(gameProgress(pool, game, pool)).toMatchObject({ open: 30, learned: 2, answers: 13, correct: 10 });
  });

  it('names the words answered wrong, the highest share of mistakes first, then more mistakes, then more frequent', () => {
    const game: GameStats = {
      open: 20,
      words: {
        [id(0)]: stat(5, 0, 5), // no mistakes: never hard
        [id(1)]: stat(5, 1, 5), // 2/8
        [id(2)]: stat(0, 1), // 2/3
        [id(3)]: stat(1, 3), // 4/6
        [id(4)]: stat(0, 1), // 2/3, less frequent than id(2)
        [id(5)]: stat(2, 2, 1), // 3/6
      },
    };
    expect(ids(gameProgress(pool, game, pool).hardest)).toEqual([id(3), id(2), id(4), id(5), id(1)]);
    expect(gameProgress(pool, game, pool).hardest[0]?.stat).toEqual(stat(1, 3));
  });

  it(`lists at most ${HARDEST} hardest words of the games, a card outside the pool too`, () => {
    const game: GameStats = {
      open: 20,
      words: { אאא: stat(0, 5), [id(500)]: stat(0, 9), ...Object.fromEntries(pool.slice(0, 8).map((w) => [w.id, stat(0, 1)])) },
    };
    expect(ids(gameProgress(pool.slice(0, 100), game, pool).hardest)).toEqual([id(500), ...pool.slice(0, HARDEST - 1).map((w) => w.id)]);
  });
});

describe('learnedIn', () => {
  it('counts the games a word is learned in (decision 51)', () => {
    const learned: GameStats = { open: 20, words: { [id(0)]: stat(3, 0, 3), [id(1)]: stat(3, 1, 2) } };
    expect(learnedIn(id(0), { 'he-ru': learned, write: learned })).toBe(2);
    expect(learnedIn(id(1), { 'he-ru': learned })).toBe(0);
    expect(learnedIn(id(0), {})).toBe(0);
  });
});
