import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDictionary, type Word } from './dictionary';
import {
  cardsPool,
  frequencyPool,
  gameSenses,
  gameWords,
  isGameId,
  isRude,
  promptNote,
  sharesTranslation,
  shownTranslations,
  translationOf,
} from './games';

const { words } = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));
const games = gameWords(words, false);
const byId = (id: string): Word => {
  const word = words.find((w) => w.id === id);
  if (!word) throw new Error(`no ${id}`);
  return word;
};

describe('the words of the games (decision 46)', () => {
  it('are every word but the prefixes and those whose first sense only explains', () => {
    expect(games.some((w) => w.pos === 'prefix')).toBe(false);
    expect(games.map((w) => w.id)).not.toContain('את');
    expect(games.map((w) => w.id)).toContain('את~2');
    expect(gameWords(words, true)).toHaveLength(words.filter((w) => w.pos !== 'prefix').length - 1);
  });

  it('leave the rude words out unless the setting lets them in (decision 55)', () => {
    const rude = words.filter(isRude).map((w) => w.id);
    // The first wave's; later waves bring more (מַמְזֵר).
    expect(rude).toEqual(expect.arrayContaining(['הזדיין', 'זונה', 'זיין', 'זין', 'חרא', 'מזוין', 'תחת']));
    expect(games.map((w) => w.id)).not.toContain('חרא');
    expect(games.map((w) => w.id)).toContain('כלב');
    expect(gameWords(words, true).map((w) => w.id)).toContain('חרא');
    expect(games).toHaveLength(gameWords(words, true).length - rude.length);
  });

  it('hide a rude sense of a word that is not rude, unless the setting lets it in', () => {
    const dog = words.find((w) => w.id === 'כלב');
    if (!dog) throw new Error('no כלב');
    expect(gameSenses(dog, false).map((s) => s.ru[0])).toEqual(['собака']);
    expect(gameSenses(dog, true)).toBe(dog.senses);
  });

  it('come most frequent first', () => {
    expect(games.every((w, i) => i === 0 || (games[i - 1]?.rank ?? 0) < w.rank)).toBe(true);
  });

  it('are built once per list', () => {
    expect(gameWords(words, false)).toBe(games);
  });
});

describe('translations', () => {
  it("are a word's first sense", () => {
    expect(translationOf(byId('את~2'))).toBe('ты');
    expect(translationOf(byId('יש'))).toBe('есть, имеется');
    expect(shownTranslations(byId('יש'))).toEqual(['есть', 'имеется']);
  });

  it('are shared by any sense, without the explanation in brackets, case and ё', () => {
    expect(sharesTranslation(byId('את~2'), byId('אתה'))).toBe(true);
    expect(sharesTranslation(byId('יש'), byId('אכל'))).toBe(true);
    expect(sharesTranslation(byId('הכיר'), byId('ידע'))).toBe(true);
    expect(sharesTranslation(byId('ספר'), byId('כתב'))).toBe(false);
  });

  it("tell a task's part of speech and the note of its sense, a note with Hebrew left out", () => {
    expect(promptNote(byId('את~2'))).toBe('мест. · к женщине');
    expect(promptNote(byId('ספר'))).toBe('сущ.');
    // "с отрицанием: אַף אֶחָד — никто" would show the answer.
    expect(promptNote(byId('אף'))).toBe('нареч.');
  });
});

describe('the pools (decision 47)', () => {
  it('by frequency: the words of the games without those the learner knows', () => {
    const pool = frequencyPool(games, new Set(['אני', 'זה']));
    expect(pool[0]?.id).toBe('לא');
    expect(pool.map((w) => w.id)).not.toContain('אני');
    expect(pool).toHaveLength(games.length - 2);
  });

  it('of the cards: the newest first, only words of the games', () => {
    expect(cardsPool(games, ['ספר', 'ה', 'כתב', 'nothing']).map((w) => w.id)).toEqual(['כתב', 'ספר']);
  });

  it('knows the games', () => {
    expect(isGameId('he-ru')).toBe(true);
    expect(isGameId('present-form')).toBe(false);
  });
});
