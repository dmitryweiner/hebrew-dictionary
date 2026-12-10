import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseDictionary } from './dictionary';
import { emojiFile, emojiParts, NEW_EMOJI, parseTwemoji } from './emoji';

describe('an emoji picture', () => {
  it('is split into its emoji, a sequence kept whole', () => {
    expect(emojiParts('🧠💭')).toEqual(['🧠', '💭']);
    expect(emojiParts('🔍🧑‍⚕️')).toEqual(['🔍', '🧑‍⚕️']);
  });

  it("names an emoji's copy by its code points, without the variation selector", () => {
    expect(emojiFile('🪟')).toBe('1fa9f.svg');
    expect(emojiFile('🧑‍⚕️')).toBe('1f9d1-200d-2695.svg');
  });

  it('takes only a record of SVG texts for copies', () => {
    expect(parseTwemoji({ '1fa9f.svg': '<svg/>' })).toEqual({ '1fa9f.svg': '<svg/>' });
    expect(() => parseTwemoji(['<svg/>'])).toThrow('not a record');
    expect(() => parseTwemoji({ '1fa9f.svg': 'oops' })).toThrow('1fa9f.svg');
  });
});

const read = (path: string) => readFileSync(resolve(import.meta.dirname, path), 'utf8');

describe("the copies of the dictionary's new emoji (decision 59)", () => {
  const dictionary = parseDictionary(JSON.parse(read('data/dictionary.json')));
  const used = new Set(dictionary.words.flatMap((w) => (w.emoji ? emojiParts(w.emoji) : [])));
  /** data/emoji.tsv: an emoji and the Emoji version it came with. */
  const versions = new Map(
    read('../data/emoji.tsv')
      .split('\n')
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => {
        const [emoji = '', version = ''] = line.split('\t');
        return [emoji, Number(version)];
      }),
  );
  const copies = parseTwemoji(JSON.parse(read('../public/twemoji.json')));

  it('know the Emoji version of every emoji of the dictionary (node scripts/fetch-emoji.mjs)', () => {
    expect([...used].filter((e) => !versions.has(e))).toEqual([]);
  });

  it('are those of Emoji 12.0 and later, and only of the emoji the dictionary uses', () => {
    const wanted = [...used].filter((e) => (versions.get(e) ?? 0) >= NEW_EMOJI).map(emojiFile);
    expect(Object.keys(copies).toSorted()).toEqual(wanted.toSorted());
    expect(wanted.length).toBeGreaterThan(0);
  });
});
