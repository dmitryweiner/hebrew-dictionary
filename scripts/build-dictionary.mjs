// Builds the app's data src/data/dictionary.json (the Word type of
// src/dictionary.ts) from data/ alone: the word list, the verbs, the
// Wiktionary extract, the hand tables, the Russian senses and the examples.
//
// A headword: a verb's infinitive (decision 20; the past 3ms for pual and
// hufal) with its past 3ms as `dict`; any other word's citation form, its
// plain spelling the list's id. Transliteration by rules
// (scripts/lib/nikud.mjs), the headword's stress from a batch's stressed
// Cyrillic of data/forms.tsv, else Wiktionary's transcription, an
// infinitive's on its last syllable (a segolate one's — לָלֶכֶת — on the one
// before). Forms: a verb's from data/verbs.json; a noun's gender, plural,
// dual and constructs from data/forms.tsv, else Wiktionary, its possessives
// from Wiktionary's table, else built (scripts/lib/nouns.mjs) only from a
// 3ms hint of data/forms.tsv; an adjective's from data/forms.tsv, else
// Wiktionary; a preposition's or particle's table with pronoun endings from
// Wiktionary.
// A picture (decision 37): the emoji of data/pictures.tsv, none for `none`.
// A model (decision 32): a person's of data/models.tsv, else Wiktionary's
// where scripts/lib/models.mjs confirms it strictly; a verb's is its binyan.
// Only words with a sense are written (until wave 1 has its senses: the
// verbs, from hebrew-verbs). Roots are plain letters. The result passes the
// app's parseDictionary (src/dictionary.ts) before it is written.
//
//   node scripts/build-dictionary.mjs [--check] [--models]
//
// --check: exits 1 when src/data/dictionary.json is not what data/ builds.
// --models: lists the models a person decides in data/models.tsv —
// Wiktionary's the check did not confirm, the nouns and adjectives without
// one (a batch's input asks those, scripts/batch-input.mjs), a person's the
// check refutes and no note explains.
// Prints what words still lack: senses, examples, forms, a root, a model.
// Example: node scripts/build-dictionary.mjs

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { parseDictionary } from '../src/dictionary.ts';
import { canonical, fromWiktionary, strict } from './lib/models.mjs';
import { plene, stressFrom, translit } from './lib/nikud.mjs';
import { vocalized } from './lib/batch-answer.mjs';
import { possessives } from './lib/nouns.mjs';

const root = resolve(import.meta.dirname, '..');
const data = (file) => resolve(root, 'data', file);
const { values: args } = parseArgs({
  options: { check: { type: 'boolean', default: false }, models: { type: 'boolean', default: false } },
});
const OUT = resolve(root, 'src/data/dictionary.json');

const tsv = (file) =>
  existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => l && !l.startsWith('#'))
        .map((l) => l.split('\t'))
    : [];
const json = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);

const words = tsv(data('words.tsv'))
  .slice(1)
  .map(([rank, id, pos, lemma]) => ({ rank: Number(rank), id, pos, lemma }));
const verbs = new Map(json(data('verbs.json'), []).map((v) => [v.id, v]));
const wiktionary = json(data('wiktionary.json'), {});
/** id → key forms by slot (data/forms.tsv: id, slot, value): sg3ms for the possessives; pl, cons, fs, mp…, gender, stress over Wiktionary's */
const hints = new Map();
for (const [id, slot, value] of tsv(data('forms.tsv'))) hints.set(id, { ...hints.get(id), [slot]: value });
/** id → senses (data/ru.tsv: id, sense number, Russian words separated by ", ", note) */
const senses = new Map();
for (const [id, , ru, note] of tsv(data('ru.tsv'))) {
  if (!senses.has(id)) senses.set(id, []);
  senses.get(id).push({ ru: ru.split(/,\s*/u).slice(0, 3), ...(note && { note }) });
}
/** id → root letters, or '-' for none (data/roots.tsv: the roots Wiktionary does not give) */
const roots = new Map(tsv(data('roots.tsv')).map(([id, letters]) => [id, letters]));
/** id → a person's model: a pattern of src/models.ts or '-' for none, a note on one the check refutes (data/models.tsv) */
const models = new Map(tsv(data('models.tsv')).map(([id, model, note]) => [id, { model: model.normalize('NFC'), note }]));
/** id → emoji, up to three (data/pictures.tsv: id, emoji or none) */
const pictures = new Map(tsv(data('pictures.tsv')).flatMap(([id, emoji]) => (emoji && emoji !== 'none' ? [[id, emoji]] : [])));
/** id → examples (data/examples.tsv: id, Hebrew with nikud, Russian) */
const examples = new Map();
for (const [id, he, ru] of tsv(data('examples.tsv'))) {
  if (!examples.has(id)) examples.set(id, []);
  examples.get(id).push({ he, ru });
}

const PREFIX_TRANSLIT = { ה: 'hа-', ב: 'бе-', ל: 'ле-', מ: 'ми-', כ: 'ке-', ו: 'ве-', ש: 'ше-' };
const form = (nikud) => ({ nikud, plain: plene(nikud), translit: translit(nikud) });
/**
 * The Academy writes "my …s" and "your (f.) …s" with a double yod, which
 * tells them from "my …" (ספריי, ספרייך — ספרי); the nikud alone does not.
 */
function pluralPossessives(table) {
  if (!table) return table;
  const fix = (slot, from, to) => {
    const f = table[slot];
    if (f && f.plain.endsWith(from) && !f.plain.endsWith(to)) table[slot] = { ...f, plain: f.plain.slice(0, -from.length) + to };
  };
  fix('1s', 'י', 'יי');
  fix('2fs', 'יך', 'ייך');
  return table;
}
const formTable = (table) => (table ? Object.fromEntries(Object.entries(table).map(([slot, nikud]) => [slot, form(nikud)])) : undefined);
const STRESS = '́';

/** The infinitive's stress: the last vowel, the one before in a segolate (לָלֶכֶת, לָדַעַת). */
function stressInfinitive(f) {
  const vowels = [...f.translit.matchAll(/[аеэиоуяю]/gu)];
  if (vowels.length < 2) return f;
  // Its last two vowels are segols or patahs before a final ת: לָלֶכֶת, לָשֶׁבֶת, לָדַעַת
  // (only the vowels are compared: a shin's dot may stand between a letter and its vowel).
  const vowelMarks = f.nikud.replace(/[^ְ-ֻ]/gu, '');
  const segolate = /(ֶֶ|ַַ)$/u.test(vowelMarks) && f.nikud.endsWith('ת');
  // A furtive patah is no syllable of its own: לִשְׁמֹעַ — лишмо́а.
  const furtive = /[חע]ַ$/u.test(f.nikud.normalize('NFC')) && vowels.length >= 2;
  const at = vowels[vowels.length - (segolate || furtive ? 2 : 1)].index + 1;
  return { ...f, translit: f.translit.slice(0, at) + STRESS + f.translit.slice(at) };
}
const FINAL = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
/** A root as plain letters: no shin's dot (Wiktionary writes שׁ־נ־ה), no final forms (מ־שׁ־ך). */
/** Wiktionary's table only where every form's sound can be read (not דיוֹנוּנִי, its first letter bare). */
const readable = (table) => (table && Object.values(table).every((f) => vocalized(f)) ? table : undefined);
const rootLetters = (letters) => (letters ? [...letters.join('').replace(/[^\u05D0-\u05EA]/gu, '')].map((l) => FINAL[l] ?? l) : undefined);
const gender = (g) =>
  !g ? undefined : g.startsWith('m') && g.includes('f') ? 'mf' : g.startsWith('m') ? 'm' : g.startsWith('f') ? 'f' : undefined;
const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

const lacking = { senses: [], examples: [], possessives: [], root: [], model: [] };
/** What --models lists for a person: Wiktionary's models not confirmed, words without one, a person's refuted. */
const toDecide = { wiktionary: [], none: [], refuted: [] };
const built = [];
for (const w of words) {
  const wk = wiktionary[w.id] ?? {};
  // A key form of data/forms.tsv wins over Wiktionary's (אֱנוֹשִׁיִּים, not its אֱנוֹשִׁים).
  // A person's or a batch's slot, else Wiktionary's; Wiktionary's form only with
  // nikud its sound is read from: a bare one (קוצרי) or a half-pointed one (אופַנּוֹעַן)
  // has none, and a writer may leave the slot empty.
  const keyForm = (slot) =>
    hints.get(w.id)?.[slot] ?? (['gender', 'stress'].includes(slot) || vocalized(wk[slot] ?? '') ? wk[slot] : undefined);
  const plain = w.id.replace(/~\d+$/u, '');
  const entry = { id: w.id, rank: w.rank, pos: w.pos };
  if (w.pos === 'verb') {
    const v = verbs.get(w.id);
    if (!v) continue;
    entry.lemma = v.infinitive ? stressInfinitive(v.lemma) : stressInfinitive(v.past['3ms']);
    if (v.infinitive)
      entry.dict = { ...v.past['3ms'], translit: wk.tr ? stressFrom(wk.tr, v.past['3ms'].translit) : v.past['3ms'].translit };
    entry.root = rootLetters(v.root);
    entry.binyan = v.binyan;
    entry.forms = compact({
      kind: 'verb',
      infinitive: v.infinitive,
      present: v.present,
      past: v.past,
      future: v.future,
      futureLiterary: v.futureLiterary,
      imperative: v.imperative,
    });
  } else {
    const rules = translit(w.lemma);
    entry.lemma = {
      nikud: w.lemma,
      plain,
      translit:
        w.pos === 'prefix'
          ? (PREFIX_TRANSLIT[plain] ?? rules)
          : keyForm('stress')
            ? stressFrom(keyForm('stress'), rules)
            : wk.tr
              ? stressFrom(wk.tr, rules)
              : rules,
    };
    entry.gender = w.pos === 'noun' ? gender(keyForm('gender')) : undefined;
    const own = roots.get(w.id);
    // A root of data/roots.tsv wins: Wiktionary errs at times (גַּב under ג־נ־ב).
    entry.root = rootLetters(own ? (own === '-' ? undefined : [...own]) : wk.root);
    if (own === '-') entry.noRoot = true;
    const { model: person, note } = models.get(w.id) ?? {};
    const confirmed = fromWiktionary(wk.pattern, entry.root, w.lemma);
    if (person && person !== '-') {
      entry.model = person;
      if (!note && strict(person, entry.root, w.lemma) === false) toDecide.refuted.push(`${w.id}\t${w.lemma}\t${person}`);
    } else if (!person && confirmed) entry.model = confirmed;
    else if (!person && wk.pattern)
      toDecide.wiktionary.push(
        `${w.id}\t${w.lemma}\t${entry.root?.join('') ?? ''}\t${canonical(wk.pattern) ?? `${wk.pattern} (not in the list)`}`,
      );
    else if (!person && ['noun', 'adj'].includes(w.pos)) toDecide.none.push(`${w.id}\t${w.lemma}\t${entry.root?.join('') ?? '-'}`);
    if (!entry.model && !person && ['noun', 'adj'].includes(w.pos)) lacking.model.push(w.id);
    if (w.pos === 'noun') {
      const hint = hints.get(w.id)?.sg3ms;
      // On the plural, not the dual (שָׁעוֹת, not שְׁעָתַיִם): a paired body part (יָדַיִם) has Wiktionary's table anyway.
      const pl = keyForm('pl') ?? wk.dual;
      const plcons = hints.get(w.id)?.plcons ?? (wk.plcons && /[\u05B0-\u05BC]/u.test(wk.plcons) ? wk.plcons : undefined);
      const generated = hint ? possessives({ sg: w.lemma, sg3ms: hint, cons: keyForm('cons'), pl, plcons }) : {};
      const forms = compact({
        kind: 'noun',
        pl: keyForm('pl') && form(keyForm('pl')),
        dual: keyForm('dual') && form(keyForm('dual')),
        cons: keyForm('cons') && form(keyForm('cons')),
        plcons: keyForm('plcons') && form(keyForm('plcons')),
        possSg: formTable(readable(wk.possSg) ?? generated.sg),
        possPl: pluralPossessives(formTable(readable(wk.possPl) ?? generated.pl)),
      });
      if (!forms.possSg) lacking.possessives.push(w.id);
      if (Object.keys(forms).length > 1) entry.forms = forms;
    }
    if (w.pos === 'adj' && (keyForm('fs') || keyForm('mp') || keyForm('fp')))
      entry.forms = compact({
        kind: 'adj',
        fs: keyForm('fs') && form(keyForm('fs')),
        mp: keyForm('mp') && form(keyForm('mp')),
        fp: keyForm('fp') && form(keyForm('fp')),
      });
    if (readable(wk.table)) entry.forms = { kind: 'table', persons: formTable(wk.table) };
  }
  const fromVerbs = verbs.get(w.id)?.ru;
  const own = senses.get(w.id) ?? (fromVerbs ? [{ ru: fromVerbs.slice(0, 3) }] : undefined);
  if (['noun', 'adj', 'verb'].includes(w.pos) && !entry.root && !entry.noRoot) lacking.root.push(w.id);
  delete entry.noRoot;
  if (!examples.get(w.id)?.length) lacking.examples.push(w.id);
  if (!own) {
    lacking.senses.push(w.id);
    continue;
  }
  built.push(compact({ ...entry, emoji: pictures.get(w.id), senses: own, examples: examples.get(w.id) ?? [] }));
}

const body = built.map((w) => JSON.stringify(w)).join(',\n');
const version = createHash('sha256').update(body).digest('hex').slice(0, 12);
const text = `{"version":"${version}","words":[\n${body}\n]}\n`;
// The app's own check: a file it would refuse is never written.
parseDictionary(JSON.parse(text));
if (args.check) {
  const current = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
  if (current !== text) {
    console.error('src/data/dictionary.json is stale: run node scripts/build-dictionary.mjs');
    process.exit(1);
  }
} else writeFileSync(OUT, text);
console.log(`src/data/dictionary.json: ${built.length} of ${words.length} words (version ${version})`);
for (const [what, ids] of Object.entries(lacking)) console.log(`without ${what}: ${ids.length}`);
if (args.models)
  for (const [what, lines] of Object.entries(toDecide)) {
    console.log(`\nmodels to decide — ${what}: ${lines.length}`);
    for (const line of lines) console.log(line);
  }
