import { describe, expect, it } from 'vitest';
import { bareSlots, emojiOfTest, needsOf, parseAnswer, unknownEmoji } from './batch-answer.mjs';

const ANSWER = `@ספר
ru: книга
ru: том | книжн.
ex: קָרָאתִי סֵפֶר מְעַנְיֵן. = Я прочитал интересную книгу.
ex: יֵשׁ לָנוּ הַרְבֵּה סְפָרִים. = У нас много книг.
emoji: 📖
sg3ms: סִפְרוֹ
root: ספר
model: קֵטֶל

@לא
ru: не, нет
ex: אֲנִי לֹא יוֹדֵעַ. = Я не знаю.
ex: לֹא, תּוֹדָה. = Нет, спасибо.
emoji:
root: -
`;

describe('parseAnswer', () => {
  it('reads words, senses with notes, examples, emoji, sg3ms, root and model', () => {
    const [book, no] = parseAnswer(ANSWER);
    expect(book).toEqual({
      id: 'ספר',
      senses: [{ ru: ['книга'] }, { ru: ['том'], note: 'книжн.' }],
      examples: [
        { he: 'קָרָאתִי סֵפֶר מְעַנְיֵן.', ru: 'Я прочитал интересную книгу.' },
        { he: 'יֵשׁ לָנוּ הַרְבֵּה סְפָרִים.', ru: 'У нас много книг.' },
      ],
      emoji: '📖',
      sg3ms: 'סִפְרוֹ',
      root: 'ספר',
      model: 'קֵטֶל',
    });
    expect(no).toMatchObject({ id: 'לא', senses: [{ ru: ['не', 'нет'] }], emoji: '', root: '-' });
  });

  it('keeps only the fields the input asks for', () => {
    const needs = needsOf('7 | ספר | noun | סֵפֶר | need: examples, emoji\n8 | לא | adv | לֹא | need: senses');
    const [book, no] = parseAnswer(ANSWER, needs);
    expect(Object.keys(book)).toEqual(['id', 'examples', 'emoji']);
    expect(Object.keys(no)).toEqual(['id', 'senses']);
  });

  it('keeps a model where the input asks for one', () => {
    const needs = needsOf('7 | ספר | noun | סֵפֶר | need: examples, model');
    expect(parseAnswer(ANSWER, needs)[0]?.model).toBe('קֵטֶל');
  });

  it("reads the forms and the headword's stress Wiktionary lacks", () => {
    const text = `@קלטת
gender: f
pl: קַלָּטוֹת
cons: קַלֶּטֶת
plcons: קַלְּטוֹת
stress: кале́тет

@פראי
fs: פְּרָאִית
mp: פְּרָאִיִּים
fp: פְּרָאִיּוֹת
stress: праи́
`;
    const needs = needsOf('1 | קלטת | noun | קַלֶּטֶת | need: gender, pl, cons, plcons, stress\n2 | פראי | adj | פְּרָאִי | need: fs, mp');
    const [tape, wild] = parseAnswer(text, needs);
    expect(tape).toEqual({ id: 'קלטת', gender: 'f', pl: 'קַלָּטוֹת', cons: 'קַלֶּטֶת', plcons: 'קַלְּטוֹת', stress: 'кале́тет' });
    expect(wild).toEqual({ id: 'פראי', fs: 'פְּרָאִית', mp: 'פְּרָאִיִּים' });
  });

  it('normalizes the text to NFC', () => {
    const decomposed = '@ספר\nsg3ms: סִפְרוֹ'.normalize('NFD');
    expect(parseAnswer(decomposed)[0]?.sg3ms).toBe('סִפְרוֹ'.normalize('NFC'));
  });

  it('tells a line it cannot read', () => {
    expect(() => parseAnswer('@ספר\nru книга')).toThrow('line 2');
    expect(() => parseAnswer('ru: книга')).toThrow('before any @word');
  });
});

const EMOJI_TEST = `# subgroup: food-asian
1F363                                                  ; fully-qualified     # 🍣 E0.6 sushi
2764 FE0F                                              ; fully-qualified     # ❤️ E0.6 red heart
2764                                                   ; unqualified         # ❤ E0.6 red heart
1F9D1 200D 2695 FE0F                                   ; fully-qualified     # 🧑‍⚕️ E12.1 health worker
`;

describe('the emoji of a picture', () => {
  const known = emojiOfTest(EMOJI_TEST);

  it("knows Unicode's emoji, with or without FE0F", () => {
    expect(unknownEmoji('🍣 ❤️ 🧑‍⚕️', known)).toEqual([]);
    expect(unknownEmoji('❤', known)).toEqual([]);
    expect(unknownEmoji('', known)).toEqual([]);
  });

  it("tells a symbol that is no emoji (☭, a Soviet word's picture)", () => {
    expect(unknownEmoji('🍣☭', known)).toEqual(['☭']);
  });
});

describe('a form slot left empty', () => {
  const need = new Set(['senses', 'pl', 'plcons', 'mp']);

  it("is told where Wiktionary's form has no nikud (קוצרי): a writer may still mean no form", () => {
    expect(bareSlots({ id: 'קוצר', pl: '', plcons: '' }, need, { plcons: 'קוצרי', pl: 'קְצָרִים' })).toEqual(['plcons']);
    expect(bareSlots({ id: 'יציבות' }, need, { plcons: 'יציבויות' })).toEqual(['plcons']);
  });

  it("is told where Wiktionary's form lacks the first letter's vowel (אופַנּוֹעַן): no sound can be read from it", () => {
    expect(bareSlots({ id: 'אופנוען', pl: '' }, need, { pl: 'אופַנּוֹעַנִים' })).toEqual(['pl']);
    expect(bareSlots({ id: 'הוא', pl: '' }, need, { pl: 'אוֹתִים' })).toEqual([]);
  });

  it('is not told where the writer wrote it, the input did not ask it or Wiktionary has none', () => {
    expect(bareSlots({ id: 'קוצר', plcons: 'קׇצְרֵי' }, need, { plcons: 'קוצרי' })).toEqual([]);
    expect(bareSlots({ id: 'קוצר', cons: '' }, need, { cons: 'קוצר' })).toEqual([]);
    expect(bareSlots({ id: 'קוצר', mp: '' }, need, {})).toEqual([]);
  });
});
