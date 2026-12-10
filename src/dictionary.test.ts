import { describe, expect, it } from 'vitest';
import { parseDictionary } from './dictionary';

const f = (nikud: string, plain: string, translit: string) => ({ nikud, plain, translit });
const NOUN = {
  id: 'ספר',
  rank: 1,
  pos: 'noun',
  lemma: f('סֵפֶר', 'ספר', 'се́фер'),
  gender: 'm',
  root: ['ס', 'פ', 'ר'],
  forms: {
    kind: 'noun',
    pl: f('סְפָרִים', 'ספרים', 'сфарим'),
    cons: f('סֵפֶר', 'ספר', 'сефер'),
    possSg: { '1s': f('סִפְרִי', 'ספרי', 'сифри') },
  },
  senses: [{ ru: ['книга'] }, { ru: ['том'], note: 'книжн.' }],
  examples: [{ he: 'קָרָאתִי סֵפֶר.', ru: 'Я прочитал книгу.' }],
};
const VERB = {
  id: 'כתב',
  rank: 2,
  pos: 'verb',
  lemma: f('לִכְתֹּב', 'לכתוב', 'лихто́в'),
  dict: f('כָּתַב', 'כתב', 'катав'),
  root: ['כ', 'ת', 'ב'],
  binyan: 'paal',
  forms: { kind: 'verb', past: { '3ms': f('כָּתַב', 'כתב', 'катав') }, imperative: { '2ms': f('כְּתֹב', 'כתוב', 'ктов') } },
  senses: [{ ru: ['писать'] }],
  examples: [],
};
const dict = (...words: unknown[]) => ({ version: 'x', words });

describe('parseDictionary', () => {
  it('reads a noun and a verb with their forms, senses and examples', () => {
    const d = parseDictionary(dict(NOUN, VERB));
    expect(d.words.map((w) => w.id)).toEqual(['ספר', 'כתב']);
    expect(d.words[0]?.forms).toMatchObject({ kind: 'noun', pl: { plain: 'ספרים' } });
    expect(d.words[0]?.senses[1]).toEqual({ ru: ['том'], note: 'книжн.' });
    expect(d.words[1]?.binyan).toBe('paal');
    expect(d.words[1]?.dict?.nikud).toBe('כָּתַב');
  });

  it("reads a word's model, a pattern of the list", () => {
    expect(parseDictionary(dict({ ...NOUN, model: 'קֵטֶל' })).words[0]?.model).toBe('קֵטֶל');
  });

  it("reads a word's picture, up to three emoji", () => {
    expect(parseDictionary(dict({ ...NOUN, emoji: '📖' })).words[0]?.emoji).toBe('📖');
  });

  it('reads a word with no forms, root or examples', () => {
    const word = { id: 'לא', rank: 3, pos: 'adv', lemma: f('לֹא', 'לא', 'ло'), senses: [{ ru: ['не', 'нет'] }], examples: [] };
    expect(parseDictionary(dict(word)).words[0]?.forms).toBeUndefined();
  });

  it.each([
    ['no senses', { ...NOUN, senses: [] }, 'no senses'],
    ['an empty sense', { ...NOUN, senses: [{ ru: [] }] }, 'an empty sense'],
    ['an example without its translation', { ...NOUN, examples: [{ he: 'שָׁלוֹם' }] }, 'not an example'],
    ['a root of words', { ...NOUN, root: ['סע', 'פ'] }, 'bad root'],
    ['an unknown binyan', { ...VERB, binyan: 'qal' }, 'bad binyan'],
    ['an unknown gender', { ...NOUN, gender: 'n' }, 'bad gender'],
    ['a model not in the list', { ...NOUN, model: 'מִקְטוּלִית' }, 'bad model'],
    ['an empty picture', { ...NOUN, emoji: '' }, 'bad emoji'],
    ['an unknown kind of forms', { ...NOUN, forms: { kind: 'other' } }, 'unknown forms'],
    ['a form without its plain spelling', { ...NOUN, forms: { kind: 'noun', pl: { nikud: 'סְפָרִים', translit: 'x' } } }, 'not a form'],
    ['a bad form in a table', { ...NOUN, forms: { kind: 'noun', possSg: { '1s': 'סִפְרִי' } } }, 'not a form'],
  ])('rejects %s', (_, word, message) => {
    expect(() => parseDictionary(dict(word))).toThrow(message);
  });

  it('rejects two words with one id', () => {
    expect(() => parseDictionary(dict(NOUN, NOUN))).toThrow('duplicate');
  });
});
