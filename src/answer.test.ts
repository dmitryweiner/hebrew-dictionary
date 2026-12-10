import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDictionary, type Word } from './dictionary';
import { checkWritten } from './answer';

const { words: all } = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));
const word = (id: string): Word => {
  const found = all.find((w) => w.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
};
const speak = [word('אמר'), word('דיבר'), word('הגיד')];

describe('checkWritten (decision 49)', () => {
  it('takes the plene spelling, with or without nikud', () => {
    expect(checkWritten('לאכול', [word('אכל')])).toEqual({ correct: true, word: word('אכל'), finalLetters: false });
    expect(checkWritten('לֶאֱכוֹל', [word('אכל')]).correct).toBe(true);
  });

  it('takes the defective spelling too', () => {
    expect(checkWritten('לאכל', [word('אכל')]).correct).toBe(true);
  });

  it('takes any word with the translation and says which one it was', () => {
    expect(checkWritten('להגיד', speak)).toMatchObject({ correct: true, word: word('הגיד') });
    expect(checkWritten('לדבר', speak)).toMatchObject({ correct: true, word: word('דיבר') });
  });

  it('takes a regular letter for a final one, with a remark', () => {
    expect(checkWritten('יומ', [word('יום')])).toEqual({ correct: true, word: word('יום'), finalLetters: true });
    expect(checkWritten('יום', [word('יום')])).toMatchObject({ finalLetters: false });
  });

  it('ignores spaces and direction marks around the word', () => {
    expect(checkWritten(' ‏לאכול ', [word('אכל')]).correct).toBe(true);
  });

  it('refuses another word, an empty answer, a word with extra letters', () => {
    expect(checkWritten('לשתות', [word('אכל')])).toEqual({ correct: false });
    expect(checkWritten('', [word('אכל')])).toEqual({ correct: false });
    expect(checkWritten('לאכולx', [word('אכל')])).toEqual({ correct: false });
    expect(checkWritten('אכל', [word('אכל')])).toEqual({ correct: false });
  });
});
