import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDictionary, type Word } from './dictionary';
import { gameWords } from './games';
import { current, mistakes, newRound, record, retryRound } from './round';
import { openWords, ROUND_LENGTH, seededRandom } from './selection';
import { emptyGameStats } from './stats';

const { words: all } = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));
const words = gameWords(all, false);
const NOW = Date.UTC(2026, 11, 10);
const open = openWords(words, emptyGameStats());
const ids = (round: { questions: { word: Word }[] }) => round.questions.map((q) => q.word.id);

describe('a round', () => {
  it('has ten tasks of its game in the spelling it starts with; the first is about the ten most frequent words', () => {
    const round = newRound('ru-he', open, emptyGameStats(), words, 'plain', NOW, seededRandom(1));
    expect(round.questions).toHaveLength(ROUND_LENGTH);
    expect(round.questions.every((q) => q.game === 'ru-he')).toBe(true);
    expect(round).toMatchObject({ game: 'ru-he', spelling: 'plain', results: [] });
    expect(new Set(ids(round))).toEqual(new Set(words.slice(0, ROUND_LENGTH).map((w) => w.id)));
  });

  it('goes task by task and keeps whether each answer was right', () => {
    let round = newRound('write', open, emptyGameStats(), words, 'nikud', NOW, seededRandom(2));
    expect(current(round)).toBe(round.questions[0]);
    round = record(round, true);
    round = record(round, false);
    expect(round.results).toEqual([true, false]);
    expect(current(round)).toBe(round.questions[2]);
    for (let i = 2; i < ROUND_LENGTH; i++) round = record(round, true);
    expect(current(round)).toBeUndefined();
    expect(() => record(round, true)).toThrow('the round is over');
  });

  it('repeats the mistakes: each word answered wrong once, in the order met', () => {
    let round = newRound('he-ru', open, emptyGameStats(), words, 'nikud', NOW, seededRandom(3));
    const answers = [true, false, true, false, false, true, true, false, true, true];
    for (const correct of answers) round = record(round, correct);
    const wrong = [...new Set(ids(round).filter((_, i) => !answers[i]))];
    expect(mistakes(round).map((w) => w.id)).toEqual(wrong);

    const retry = retryRound(round, words, seededRandom(4));
    expect(ids(retry)).toEqual(wrong);
    expect(retry).toMatchObject({ game: 'he-ru', spelling: 'nikud', results: [] });
  });
});
