// Checks a batch of senses, examples, pictures, roots, key forms and models
// (docs/data.md, "The batches") and merges it into data/: ru.tsv,
// examples.tsv, pictures.tsv, roots.tsv, forms.tsv, models.tsv — a word's
// earlier lines in a file are replaced where the batch writes it that
// field; its other lines stay (a person's model of data/models.tsv too). A
// line that fails a check is not merged; a doubt (a "his" form Hspell does
// not know, a model the strict check refutes) is merged and printed.
//
//   node scripts/merge-batch.mjs .cache/batches/batch-0001.answer.txt [--dry] [--words]
//
// The answer: plain text (*.answer.txt, scripts/lib/batch-answer.mjs) or
// JSON lines (*.jsonl); either way NFC and only the fields the batch's input
// (batch-0001.txt next to it) asks for are taken.
//
// --words also lists the examples' words whose nikud no source knows: not
// a vocalized form of Wiktionary (kaikki.org extract), data/verbs.json, the
// built dictionary or an example merged before, as it stands or after up
// to three prefixes (ו ה ב ל מ כ ש). An unknown word is a question, not an
// error (a rare form, a form with a pronoun ending) — the writer looks at it.
//
// Checks: the word is in data/words.tsv; one to three senses of one to three
// Russian words; exactly two examples with nikud and Cyrillic (כׇּל with its
// kamatz katan, not כָּל); up to three
// emoji of Unicode's list (not a symbol: ☭); a root's letters in the word in their order (a weak letter — י ו ה
// א נ — may be missing); a "his" form with nikud; a model of src/models.ts
// or "-", checked against the word by scripts/lib/models.mjs where it can;
// what Wiktionary lacks (into data/forms.tsv by slot): a gender m, f or mf,
// key forms with nikud (a doubt where Hspell does not know the spelling),
// the headword's Cyrillic with one stress mark (a doubt where its vowels are
// not the rules' count); a doubt where a form slot is left empty and
// Wiktionary has it without nikud (קוצרי).
// Example: node scripts/merge-batch.mjs .cache/batches/batch-0001.jsonl --dry

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { isModel } from '../src/models.ts';
import { FORM_FIELDS, bareSlots, emojiOfTest, needsOf, parseAnswer, unknownEmoji } from './lib/batch-answer.mjs';
import { strict } from './lib/models.mjs';
import { plene, translit } from './lib/nikud.mjs';

const root = resolve(import.meta.dirname, '..');
const { values: args, positionals } = parseArgs({
  options: { dry: { type: 'boolean', default: false }, words: { type: 'boolean', default: false } },
  allowPositionals: true,
});
const NIKUD = /[ְ-ּ]/u;
const HEBREW = /[א-ת]/u;
const CYRILLIC = /[а-яё]/iu;
const STRESS = '\u0301';
const vowelCount = (cyrillic) => (cyrillic.normalize('NFC').match(/[аеёэиоуыяю]/giu) ?? []).length;
const EMOJI = /\p{Extended_Pictographic}/gu;
const FINAL = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const base = (s) => [...s.replace(/[^א-ת]/gu, '')].map((c) => FINAL[c] ?? c).join('');

const words = new Map(
  readFileSync(resolve(root, 'data/words.tsv'), 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((l) => l.split('\t'))
    .map(([, id, pos, lemma]) => [id, { pos, lemma }]),
);
/** A word's known root for the model's check: roots.tsv wins over Wiktionary's, as in the build. */
const knownRoots = new Map(
  Object.entries(
    existsSync(resolve(root, 'data/wiktionary.json')) ? JSON.parse(readFileSync(resolve(root, 'data/wiktionary.json'), 'utf8')) : {},
  )
    .filter(([, wk]) => wk.root)
    .map(([id, wk]) => [id, wk.root.join('')]),
);
if (existsSync(resolve(root, 'data/roots.tsv')))
  for (const line of readFileSync(resolve(root, 'data/roots.tsv'), 'utf8').split('\n'))
    if (line && !line.startsWith('#')) knownRoots.set(...line.split('\t'));
const hspell = new Set();
for (const file of ['wolig-forms.txt']) {
  const path = resolve(root, '.cache/dl', file);
  if (existsSync(path)) for (const line of readFileSync(path, 'utf8').split('\n')) hspell.add(line.split(' ')[0]);
}

/**
 * Are the root's letters in the word in their order? A weak letter may be
 * missing, and the second of a doubled pair (דקק in דַּקָּה). Every place of a
 * letter is tried, not only the first: נתן in מַתָּנָה has its נ missing, not
 * at the word's end.
 */
function rootFits(letters, word) {
  const w = base(word);
  // Hebrew letters only, one code unit each: split('') is safe.
  const rootLetters = base(letters).split('');
  const fits = (i, at) => {
    if (i === rootLetters.length) return true;
    const l = rootLetters[i];
    for (let found = w.indexOf(l, at); found >= 0; found = w.indexOf(l, found + 1)) if (fits(i + 1, found + 1)) return true;
    const mayLack = 'יוהאנ'.includes(l) || l === rootLetters[i - 1];
    return mayLack && fits(i + 1, at);
  };
  return fits(0, 0);
}

const clean = (w) =>
  w
    .normalize('NFC')
    .replace(/[ֽ־־]/gu, '')
    .replace(/[^ְ-ׇא-ת]/gu, '');
const hebrewWords = (sentence) => (sentence.match(/[א-ת][ְ-ׇא-ת]*/gu) ?? []).map(clean);
const BEGADKEFAT = 'בגדכפת';
/** A word as it stands and after up to three one-letter prefixes, its first letter with and without a dagesh. */
function readings(word) {
  const out = [word];
  let rest = word.normalize('NFD');
  for (let k = 0; k < 3; k++) {
    if (!'ובהלכמש'.includes(rest[0])) break;
    rest = rest.replace(/^[א-ת][ְ-ׇ]*/u, '');
    if ((rest.match(/[א-ת]/gu) ?? []).length < 2) break;
    const plain = rest.replace(/^([א-ת])((?:[ְ-ׇ])*)/u, (_, l, m) => l + m.replace('ּ', ''));
    out.push(rest, plain);
    if (BEGADKEFAT.includes(plain[0])) out.push(plain[0] + 'ּ' + plain.slice(1));
  }
  return out.map((w) => w.normalize('NFC'));
}

/** כׇּל with a plain kamatz (כָּל), after any prefix: the one kamatz katan a writer misses most. */
const KOL = 'כָּל'.normalize('NFC');
const missesKamatzKatan = (sentence) => hebrewWords(sentence).some((w) => readings(w).includes(KOL));

const rows = { ru: [], examples: [], pictures: [], roots: [], forms: [], models: [] };
const errors = [];
const doubts = [];
const ids = new Set();
/** The answer's words: text (*.answer.txt) or JSON lines, NFC, only the fields its input asks for. */
function answerWords(file) {
  const input = file.replace(/\.answer\.txt$|\.jsonl$/u, '.txt');
  const needs = input !== file && existsSync(input) ? needsOf(readFileSync(input, 'utf8')) : undefined;
  const text = readFileSync(file, 'utf8');
  if (file.endsWith('.answer.txt')) return parseAnswer(text, needs);
  return text
    .split('\n')
    .filter((l) => l.trim())
    .map((l, n) => {
      try {
        const x = JSON.parse(l.normalize('NFC'));
        const keep = needs?.get(x.id);
        return keep ? Object.fromEntries(Object.entries(x).filter(([k]) => k === 'id' || keep.has(k))) : x;
      } catch {
        return { id: undefined, error: `line ${n + 1}: not JSON` };
      }
    });
}

/** What the input asks of each word, Wiktionary's entries, Unicode's emoji (fetch-emoji.mjs keeps the list). */
const inputFile = positionals[0].replace(/\.answer\.txt$|\.jsonl$/u, '.txt');
const needs = inputFile !== positionals[0] && existsSync(inputFile) ? needsOf(readFileSync(inputFile, 'utf8')) : new Map();
const wiktionary = existsSync(resolve(root, 'data/wiktionary.json'))
  ? JSON.parse(readFileSync(resolve(root, 'data/wiktionary.json'), 'utf8'))
  : {};
const EMOJI_TEST = resolve(root, '.cache/dl/emoji-test-15.1.txt');
const knownEmoji = existsSync(EMOJI_TEST) ? emojiOfTest(readFileSync(EMOJI_TEST, 'utf8')) : undefined;
if (!knownEmoji) console.log(`no ${EMOJI_TEST} (node scripts/fetch-emoji.mjs fetches it): the emoji are not checked`);

let answer;
try {
  answer = answerWords(positionals[0]);
} catch (error) {
  console.error(`${positionals[0]}: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
for (const [n, x] of answer.entries()) {
  if (x.error) {
    errors.push(x.error);
    continue;
  }
  const w = words.get(x.id);
  const fail = (why) => errors.push(`${x.id ?? `line ${n + 1}`}: ${why}`);
  if (!w) {
    fail('not in data/words.tsv');
    continue;
  }
  const before = errors.length;
  if (x.senses !== undefined) {
    if (!Array.isArray(x.senses) || x.senses.length < 1 || x.senses.length > 3) fail('one to three senses');
    else
      for (const s of x.senses)
        if (
          !Array.isArray(s.ru) ||
          s.ru.length < 1 ||
          s.ru.length > 3 ||
          !s.ru.every((r) => typeof r === 'string' && CYRILLIC.test(r) && !r.includes('\t'))
        )
          fail(`a sense of one to three Russian words: ${JSON.stringify(s)}`);
  }
  if (x.examples !== undefined) {
    if (!Array.isArray(x.examples) || x.examples.length !== 2) fail('exactly two examples');
    else
      for (const e of x.examples)
        if (!(typeof e.he === 'string' && HEBREW.test(e.he) && NIKUD.test(e.he) && typeof e.ru === 'string' && CYRILLIC.test(e.ru)))
          fail(`an example with nikud and its Russian: ${JSON.stringify(e)}`);
        else if (missesKamatzKatan(e.he)) fail(`כׇּל with a kamatz katan, not כָּל: ${e.he}`);
  }
  if (x.emoji !== undefined && (typeof x.emoji !== 'string' || (x.emoji.match(EMOJI) ?? []).length > 3)) fail('up to three emoji');
  else if (knownEmoji && typeof x.emoji === 'string' && unknownEmoji(x.emoji, knownEmoji).length)
    fail(`emoji of Unicode's list, not a symbol: ${unknownEmoji(x.emoji, knownEmoji).join(' ')}`);
  for (const slot of bareSlots(x, needs.get(x.id), wiktionary[x.id]))
    doubts.push(
      `${x.id}: ${slot} left empty; Wiktionary has it without nikud (${wiktionary[x.id][slot]}): write it with nikud, or keep it empty where speech has none`,
    );
  if (x.root !== undefined && x.root !== '-' && !(typeof x.root === 'string' && /^[א-ת]{2,4}$/u.test(x.root) && rootFits(x.root, w.lemma)))
    fail(`a root whose letters are in ${w.lemma}: ${x.root}`);
  if (x.sg3ms !== undefined && x.sg3ms !== '' && !(typeof x.sg3ms === 'string' && NIKUD.test(x.sg3ms))) fail('a "his" form with nikud');
  if (x.model !== undefined && x.model !== '-' && !isModel(x.model)) fail(`a model of the list at the input's head, or -: ${x.model}`);
  for (const slot of FORM_FIELDS) {
    const value = x[slot];
    if (value === undefined || value === '') continue;
    if (
      slot === 'gender'
        ? !/^(m|f|mf)$/u.test(value)
        : slot === 'stress'
          ? !CYRILLIC.test(value) || value.split(STRESS).length !== 2
          : !NIKUD.test(value)
    )
      fail(
        `${slot}: ${slot === 'gender' ? 'm, f or mf' : slot === 'stress' ? 'the Cyrillic with one stress mark' : 'a form with nikud'}: ${value}`,
      );
  }
  if (errors.length > before) continue;
  ids.add(x.id);
  x.senses?.forEach((s, k) => rows.ru.push([x.id, k + 1, s.ru.join(', '), s.note ?? '']));
  for (const e of x.examples ?? []) rows.examples.push([x.id, e.he.trim(), e.ru.trim()]);
  // Emoji written with spaces between them (🗺️ 🧭) are one picture.
  if (x.emoji !== undefined) rows.pictures.push([x.id, x.emoji.replace(/\s+/gu, '') || 'none']);
  if (x.root !== undefined) rows.roots.push([x.id, x.root]);
  if (x.model !== undefined) {
    rows.models.push([x.id, x.model]);
    const letters = x.root ?? knownRoots.get(x.id);
    if (x.model !== '-' && strict(x.model, letters && letters !== '-' ? [letters] : undefined, w.lemma) === false)
      doubts.push(`${x.id}: the root ${letters} in ${x.model} is not ${w.lemma}`);
  }
  for (const slot of ['sg3ms', ...FORM_FIELDS]) {
    const value = x[slot];
    if (!value) continue;
    rows.forms.push([x.id, slot, value]);
    if (slot === 'stress' && vowelCount(value) !== vowelCount(translit(w.lemma)))
      doubts.push(`${x.id}: the stress ${value} has other vowels than ${translit(w.lemma)}`);
    else if (!['gender', 'stress'].includes(slot) && hspell.size && !hspell.has(plene(value)))
      doubts.push(`${x.id}: Hspell does not know ${plene(value)} (${slot} ${value})`);
  }
}

/** Vocalized words the sources know, as NFC without meteg or a trailing maqaf. */
function knownWords(skip) {
  const known = new Set();
  const add = (w) => {
    if (typeof w === 'string' && NIKUD.test(w)) for (const part of w.split(/[\s,]+/u)) known.add(clean(part));
  };
  const kaikki = resolve(root, '.cache/dl/kaikki-he.jsonl');
  if (existsSync(kaikki))
    for (const line of readFileSync(kaikki, 'utf8').split('\n')) {
      if (!line) continue;
      const e = JSON.parse(line);
      add(e.head_templates?.[0]?.args?.wv);
      for (const f of e.forms ?? []) add(f.form);
    }
  const forms = (o) => (o && typeof o === 'object' ? ('nikud' in o ? add(o.nikud) : Object.values(o).forEach(forms)) : undefined);
  for (const file of ['data/verbs.json', 'src/data/dictionary.json']) {
    const path = resolve(root, file);
    if (existsSync(path)) forms(JSON.parse(readFileSync(path, 'utf8')));
  }
  const examples = resolve(root, 'data/examples.tsv');
  if (existsSync(examples))
    for (const line of readFileSync(examples, 'utf8').split('\n')) {
      const [id, he] = line.split('\t');
      // The batch's own earlier examples prove nothing about it.
      if (line && !line.startsWith('#') && !skip.has(id)) for (const w of hebrewWords(he ?? '')) known.add(w);
    }
  return known;
}
const HEADERS = {
  ru: '# id, sense number, Russian words (", "), note',
  examples: '# id, Hebrew with nikud, Russian',
  pictures: '# id, emoji (up to three) or none',
  roots: '# id, root letters or - (none); a verb no source conjugates: its binyan too',
  forms:
    "# id, slot, value: a key form with nikud (sg3ms, pl, cons, plcons, fs, mp, fp…), a noun's gender (m, f, mf), the headword's stress (its Cyrillic: ципо́р)",
  models:
    "# A person's models (plans/2026-12-10-models.md, decision 32): id, a pattern of src/models.ts or - for none, a note (a model the strict check refutes, kept on purpose).",
};
for (const [name, add] of Object.entries(rows)) {
  if (!add.length) continue;
  const file = resolve(root, `data/${name}.tsv`);
  // forms.tsv is replaced by (id, slot): a batch writes its slots, a person's
  // other slots of the word (אנושי mp) stay. The other files by id, only
  // the words the batch writes there: a word whose input did not ask for
  // the field (a person's model, a root of roots.tsv) keeps its line.
  const replaced = new Set(add.map((r) => (name === 'forms' ? [r[0], r[1]].map(String).join('\t') : String(r[0]))));
  const keyOf = (l) => (name === 'forms' ? l.split('\t').slice(0, 2).join('\t') : l.split('\t')[0]);
  const kept = existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => l && !l.startsWith('#') && !replaced.has(keyOf(l)))
    : [];
  const lines = [HEADERS[name], ...kept, ...add.map((r) => r.join('\t'))];
  if (!args.dry) writeFileSync(file, lines.join('\n') + '\n');
}
const unknown = [];
if (args.words) {
  const known = knownWords(ids);
  for (const [id, he] of rows.examples.map((r) => r.map(String))) {
    const strange = hebrewWords(he).filter((w) => !readings(w).some((r) => known.has(r)));
    if (strange.length) unknown.push(`${id}: ${strange.join(' ')}   (${he})`);
  }
}
console.log(`${args.dry ? 'would merge' : 'merged'} ${ids.size} words; rejected: ${errors.length}; doubts: ${doubts.length}`);
if (errors.length) console.log(errors.join('\n'));
if (doubts.length) console.log(doubts.join('\n'));
if (args.words) console.log(`words no source knows (${unknown.length} examples):\n${unknown.join('\n')}`);
