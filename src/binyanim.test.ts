import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BINYAN_EXAMPLES, BINYAN_FORMS, BINYAN_KIND, MENORAH, PAIR } from './binyanim';
import { BINYANIM, parseDictionary, type Form } from './dictionary';
import { formsOf } from './forms';
import { texts } from './texts';

const { words } = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));

describe('the menorah', () => {
  it('has each binyan on one branch, hitpael in the middle', () => {
    expect(MENORAH.toSorted()).toEqual(BINYANIM.toSorted());
    expect(MENORAH[3]).toBe('hitpael');
    expect(BINYAN_KIND.hitpael).toBe('reflexive');
  });

  it('mirrors each active binyan by its passive on one arc', () => {
    for (let i = 0; i < 3; i++) {
      const [passive, active] = [MENORAH[i], MENORAH[6 - i]];
      expect(passive && BINYAN_KIND[passive]).toBe('passive');
      expect(active && BINYAN_KIND[active]).toBe('active');
      expect(passive && PAIR[passive]).toBe(active);
      expect(active && PAIR[active]).toBe(passive);
    }
    expect(PAIR.hitpael).toBeUndefined();
  });
});

describe('a binyan', () => {
  it('has its model forms, an infinitive but in pual and hufal', () => {
    for (const binyan of BINYANIM) {
      const forms = BINYAN_FORMS[binyan];
      expect(Object.keys(forms.present)).toEqual(['ms', 'fs', 'mp', 'fp']);
      expect(Object.keys(forms.past)).toEqual(['3ms', '3fs', '1s', '3p']);
      expect(Object.keys(forms.future)).toEqual(['1s', '3ms', '2fs', '3mp']);
      expect(forms.infinitive === undefined).toBe(binyan === 'pual' || binyan === 'hufal');
    }
    expect(BINYAN_FORMS.piel.past['3ms'].nikud).toBe('פִּעֵל');
  });

  it('has three to five examples, each one spelled and translated as the dictionary has it', () => {
    for (const binyan of BINYANIM) {
      const examples = BINYAN_EXAMPLES[binyan];
      expect(examples.length).toBeGreaterThanOrEqual(3);
      expect(examples.length).toBeLessThanOrEqual(5);
      expect(new Set(examples.map((e) => e.id)).size).toBe(examples.length);
      const pairs = examples.flatMap((example) => {
        const word = words.find((w) => w.id === example.id);
        return word ? [{ example, word }] : [];
      });
      expect(pairs.map(({ word }) => ({ id: word.id, binyan: word.binyan, lemma: word.lemma, ru: word.senses[0]?.ru.join(', ') }))).toEqual(
        pairs.map(({ example: { id, lemma, ru } }) => ({ id, binyan, lemma, ru })),
      );
    }
  });

  it('takes its examples from the dictionary where it has five verbs of the binyan (decision 42)', () => {
    for (const binyan of BINYANIM) {
      if (words.filter((w) => w.binyan === binyan).length < 5) continue;
      const missing = BINYAN_EXAMPLES[binyan].filter(({ id }) => !words.some((w) => w.id === id));
      expect({ binyan, missing }).toEqual({ binyan, missing: [] });
    }
  });
});

/** Both spellings of each form. */
const spellings = (list: (Form | undefined)[]): string[] => list.flatMap((f) => (f ? [f.nikud, f.plain] : []));
const letters = (word: string) => word.replace(/[^א-ת]/gu, '').length;

/**
 * The cards' words the first thousand does not have yet (decision 44), each
 * checked against hebrew-verbs, the source of the dictionary's verbs; a
 * wave that brings one in fails the test below until it leaves this list.
 */
const LATER = new Set([
  'סֵרֵב',
  'בֻּצַּע',
  'בוצע',
  'מְבֻצָּע',
  'יְבֻצַּע',
  'הֻזְמַן',
  'הוזמן',
  'מֻזְמָן',
  'יֻזְמַן',
  'הִתְלַבֵּשׁ',
  'הִזְדַּקֵּן',
]);

describe('the texts of the cards', () => {
  const known = new Set([
    ...words.flatMap((w) => spellings([w.lemma, w.dict, ...formsOf(w).map((p) => p.form)])),
    ...Object.values(BINYAN_FORMS).flatMap((f) =>
      spellings([f.infinitive, ...Object.values(f.present), ...Object.values(f.past), ...Object.values(f.future)]),
    ),
  ]);

  it('spell every Hebrew word as the data does, a prefix, a letter or a root aside', () => {
    const found = Object.values(texts.menorah.binyanim)
      .flatMap(({ meaning, features }) => [meaning, features].flat())
      .flatMap((text) => text.match(/[֑-״]+/gu) ?? []);
    const other = found.filter((w) => !w.endsWith('־') && letters(w) > 1 && !/^(.[ׁׂ]?־)+.$/u.test(w));
    expect(other.length).toBeGreaterThan(40);
    expect(other.filter((w) => !known.has(w) && !LATER.has(w))).toEqual([]);
  });

  it('list as later only the words the dictionary does not have yet', () => {
    expect([...LATER].filter((w) => known.has(w))).toEqual([]);
  });
});
