import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDictionary, type Word } from './dictionary';
import type { Spelling } from './dom';
import { gameWords, means, sharesTranslation, shownTranslations, translationOf } from './games';
import { BAND, makeQuestion, OPTION_COUNT, type Question } from './questions';
import { seededRandom } from './selection';

const { words: all } = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));
const words = gameWords(all, false);
const SPELLINGS: Spelling[] = ['nikud', 'plain'];
const ids = (list: readonly Word[]) => list.map((w) => w.id);
const word = (id: string): Word => {
  const found = words.find((w) => w.id === id);
  if (!found) throw new Error(`no ${id}`);
  return found;
};
type Choice = Extract<Question, { game: 'he-ru' | 'ru-he' }>;
const choice = (q: Question): Choice => {
  if (q.game === 'write') throw new Error('a write task');
  return q;
};

/** What makes an option right, as a person would check it from what is shown. */
const rightOptions = (q: Choice, spelling: Spelling) =>
  q.options.map((o) => sharesTranslation(o, q.word) || o.lemma[spelling] === q.word.lemma[spelling]);
/** The text of each option as it is shown. */
const shown = (q: Choice, spelling: Spelling) => q.options.map((o) => (q.game === 'he-ru' ? translationOf(o) : o.lemma[spelling]));

describe('makeQuestion on the whole data (decision 49)', () => {
  it('has four options, exactly one right, the answer, and no two shown alike', () => {
    const bad: string[] = [];
    let seed = 1;
    for (const game of ['he-ru', 'ru-he'] as const)
      for (const spelling of SPELLINGS)
        for (const w of words) {
          const q = choice(makeQuestion(game, w, words, spelling, seededRandom(seed++)));
          const right = rightOptions(q, spelling);
          const texts = shown(q, spelling);
          if (
            q.options.length !== OPTION_COUNT ||
            right.filter(Boolean).length !== 1 ||
            !right[q.answer] ||
            new Set(texts).size !== texts.length
          )
            bad.push(`${game} ${spelling} ${w.id}: ${texts.join(' | ')}`);
        }
    expect(bad).toEqual([]);
  });
});

describe('he-ru and ru-he', () => {
  it('ask about the word with distractors of its part of speech', () => {
    const asked = word('ספר');
    for (const game of ['he-ru', 'ru-he'] as const) {
      const q = choice(makeQuestion(game, asked, words, 'nikud', seededRandom(3)));
      expect(q.game).toBe(game);
      expect(q.word).toBe(asked);
      expect(q.options[q.answer]).toBe(asked);
      expect(q.options.every((o) => o.pos === 'noun')).toBe(true);
    }
  });

  it(`take the distractors from the ${BAND} nearest in frequency`, () => {
    const asked = word('ספר');
    const nouns = words.filter((w) => w.pos === 'noun' && w !== asked);
    const nearest = new Set(
      ids(nouns.toSorted((a, b) => Math.abs(a.rank - asked.rank) - Math.abs(b.rank - asked.rank)).slice(0, BAND + 2)),
    );
    const offered = Array.from({ length: 10 }, (_, seed) => choice(makeQuestion('he-ru', asked, words, 'nikud', seededRandom(seed + 1))))
      .flatMap((q) => q.options)
      .filter((o) => o !== asked);
    expect(offered.filter((o) => !nearest.has(o.id))).toEqual([]);
  });

  it('take another part of speech when its own has too few words apart', () => {
    const lonely: Word = { ...word('ספר'), id: 'x', pos: 'num', senses: [{ ru: ['икс'] }] };
    const list = [lonely, ...words.filter((w) => w.pos !== 'num')];
    const q = choice(makeQuestion('ru-he', lonely, list, 'nikud', seededRandom(1)));
    expect(q.options).toHaveLength(OPTION_COUNT);
  });

  it('never offer a word that shares a translation: no говорить among the options for сказать', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const q = choice(makeQuestion('ru-he', word('אמר'), words, 'plain', seededRandom(seed)));
      expect(ids(q.options)).not.toContain('הגיד');
      expect(ids(q.options)).not.toContain('דיבר');
    }
  });

  it('vary the distractors from seed to seed', () => {
    const sets = new Set<string>();
    for (let seed = 1; seed <= 10; seed++)
      sets.add(
        ids(choice(makeQuestion('he-ru', word('ספר'), words, 'nikud', seededRandom(seed))).options)
          .toSorted()
          .join(),
      );
    expect(sets.size).toBeGreaterThan(5);
  });
});

describe('write', () => {
  it('accepts every word that means a translation shown, the asked one first', () => {
    const q = makeQuestion('write', word('את~2'), words, 'nikud', seededRandom(1));
    if (q.game !== 'write') throw new Error(q.game);
    expect(ids(q.accepted)).toEqual(['את~2', 'אתה']);
    const good = makeQuestion('write', word('טוב'), words, 'nikud', seededRandom(1));
    if (good.game !== 'write') throw new Error(good.game);
    // хороший is shown; хорошо is another sense of טוב, not shown, so בסדר does not count.
    expect(shownTranslations(word('טוב'))).toEqual(['хороший']);
    expect(good.accepted.every((w) => means(w, ['хороший']))).toBe(true);
    expect(ids(good.accepted)).not.toContain('בסדר');
  });
});
