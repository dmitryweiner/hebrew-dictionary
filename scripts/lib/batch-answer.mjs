// A batch's answer in plain text (docs/data.md, "The batches") — no quotes,
// braces or escapes for the writer to get wrong or pay for:
//
//   @ספר
//   ru: книга
//   ru: том | книжн.
//   ex: קָרָאתִי סֵפֶר מְעַנְיֵן. = Я прочитал интересную книгу.
//   ex: יֵשׁ לָנוּ הַרְבֵּה סְפָרִים. = У нас много книг.
//   emoji: 📖
//   sg3ms: סִפְרוֹ
//   root: ספר
//   model: קֵטֶל
//
// What Wiktionary lacks of a word comes the same way: a noun's "gender:"
// (m, f, mf), "pl:", "cons:", "plcons:", an adjective's "fs:", "mp:", "fp:",
// the headword's "stress:" (its Cyrillic with the stress mark: ципо́р).
//
// A "ru:" line is a sense (words by commas, a note after " | "); "ex:" an
// example (Hebrew " = " Russian). parseAnswer gives the objects
// scripts/merge-batch.mjs checks, NFC, with only the fields the batch's
// input asks for when its needs are given (needsOf).
//
//   import { needsOf, parseAnswer } from './lib/batch-answer.mjs';
//   parseAnswer(text, needsOf(inputText)); // -> [{ id, senses, examples, emoji, … }]

/** The key forms and the headword's facts a batch writes where Wiktionary has none. */
export const FORM_FIELDS = ['gender', 'pl', 'cons', 'plcons', 'fs', 'mp', 'fp', 'stress'];
const FIELDS = new Set(['ru', 'ex', 'emoji', 'sg3ms', 'root', 'model', ...FORM_FIELDS]);
/** The answer's field for an input's need: senses come as "ru:", examples as "ex:", the rest by their own name. */
const NEED = { senses: 'senses', examples: 'examples' };

/**
 * id → the fields its input line asks for (after "need:").
 * @param {string} input a batch's input (scripts/batch-input.mjs)
 * @returns {Map<string, Set<string>>}
 */
export function needsOf(input) {
  const needs = new Map();
  for (const line of input.split('\n')) {
    const parts = line.split(' | ');
    const need = parts.at(-1)?.match(/^need: (.*)$/u)?.[1];
    if (parts[1] && need) needs.set(parts[1], new Set(need.split(', ').map((n) => NEED[n] ?? n)));
  }
  return needs;
}

/**
 * @param {string} text the answer
 * @param {Map<string, Set<string>>} [needs] keep only these fields per id
 */
export function parseAnswer(text, needs) {
  const words = [];
  let word = null;
  for (const [n, raw] of text.normalize('NFC').split('\n').entries()) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('@')) {
      word = { id: line.slice(1).trim() };
      words.push(word);
      continue;
    }
    const m = line.match(/^(\w+):\s?(.*)$/u);
    if (!m || !FIELDS.has(m[1])) throw new Error(`line ${n + 1}: not "field: value": ${line}`);
    if (!word) throw new Error(`line ${n + 1}: a field before any @word`);
    const [, field, value] = m;
    if (field === 'ru') {
      const [ru, note] = value.split(' | ');
      (word.senses ??= []).push({
        ru: ru
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean),
        ...(note?.trim() && { note: note.trim() }),
      });
    } else if (field === 'ex') {
      const at = value.indexOf(' = ');
      (word.examples ??= []).push(
        at < 0 ? { he: value.trim(), ru: '' } : { he: value.slice(0, at).trim(), ru: value.slice(at + 3).trim() },
      );
    } else word[field] = value.trim();
  }
  if (!needs) return words;
  return words.map((w) => {
    const keep = needs.get(w.id);
    return keep ? Object.fromEntries(Object.entries(w).filter(([k]) => k === 'id' || keep.has(k))) : w;
  });
}

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
const NO_FE0F = (e) => e.replaceAll('️', '');

/** Unicode's emoji-test.txt → every emoji it lists, qualified or not, and each without FE0F. */
export function emojiOfTest(text) {
  const known = new Set();
  for (const line of text.split('\n')) {
    const emoji = /;\s*[\w-]+\s*#\s*(\S+)\s+E\d/u.exec(line)?.[1];
    if (emoji) known.add(emoji).add(NO_FE0F(emoji));
  }
  return known;
}

/** The emoji of a picture field that Unicode's list lacks: a symbol (☭) is no emoji, no font or copy draws it as one. */
export function unknownEmoji(field, known) {
  return Array.from(graphemes.segment(field), (s) => s.segment)
    .filter((e) => e.trim())
    .filter((e) => !known.has(e) && !known.has(NO_FE0F(e)));
}

/**
 * The form slots the input asks that the answer leaves empty where Wiktionary
 * has a form without nikud (קוצרי): a question to the writer — the form with
 * nikud, or empty where speech has none.
 */
export function bareSlots(x, need, wk) {
  return FORM_FIELDS.filter((slot) => slot !== 'gender' && slot !== 'stress')
    .filter((slot) => need?.has(slot) && !x[slot])
    .filter((slot) => typeof wk?.[slot] === 'string' && wk[slot] !== '' && !vocalized(wk[slot]));
}

/**
 * A form whose sound can be read: its first letter has a mark, or a vowel
 * letter follows it (הוּא, אוֹתִי) — not Wiktionary's bare קוצרי or its
 * half-pointed אופַנּוֹעַן.
 */
export function vocalized(form) {
  return /^[\u05D0-\u05EA](?:[\u05B0-\u05C7]|\u05D5[\u05B9\u05BC])/u.test(form.normalize('NFD'));
}
