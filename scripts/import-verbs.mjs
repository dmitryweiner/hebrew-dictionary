// Imports the verbs of data/words.tsv from hebrew-verbs into data/verbs.json:
// binyan, root, the headword (the infinitive; the past 3ms for pual and
// hufal), the forms of every tense with nikud, plain spelling and Cyrillic,
// and the Russian translations, all checked there. Adds the imperative from
// Wiktionary's conjugation tables (kaikki.org extract), its plain spelling
// by rules (scripts/lib/nikud.mjs) checked against Hspell's imperatives, its
// transliteration by rules. A verb hebrew-verbs lacks (it left out the
// vulgar ones: זיין, הזדיין) is conjugated by its conjugator from a person's
// row in data/roots.tsv (id, letters, binyan: עירב ערב piel, whose Wiktionary
// page has no table; a fourth column, the conjugator's flags by commas:
// הנחה נחה hifil noAssim, where Wiktionary's table assimilates the נ), else
// from Wiktionary's table, read by hebrew-verbs' wiktionary-flags.mjs (binyan,
// root, flags; polel as piel: בּוֹדֵד). A verb none of them gives (a poal, a
// five-letter root other than a cluster's: סנכרן) is printed as missing, for
// a person to decide.
//
//   node scripts/import-verbs.mjs [--verbs ../hebrew-verbs]
//
// Reads data/words.tsv, ../hebrew-verbs/src/data/verbs.json and
// scripts/lib/conjugate.mjs and wiktionary-flags.mjs there, .cache/dl/kaikki-he.jsonl and
// woo-forms.txt. Writes data/verbs.json (one verb a line) and prints the
// imperatives whose plain spelling Hspell does not know and the conjugated
// verbs whose past 3ms is not the list's headword, for a person to look at.
// Example: node scripts/import-verbs.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { plene, translit } from './lib/nikud.mjs';

const root = resolve(import.meta.dirname, '..');
const { values: args } = parseArgs({ options: { verbs: { type: 'string', default: resolve(root, '../hebrew-verbs') } } });
const { conjugate } = await import(resolve(args.verbs, 'scripts/lib/conjugate.mjs'));
const { fromWiktionary } = await import(resolve(args.verbs, 'scripts/lib/wiktionary-flags.mjs'));

const IMPERATIVE = {
  '2ms': ['masculine', 'singular'],
  '2fs': ['feminine', 'singular'],
  '2mp': ['masculine', 'plural'],
  '2fp': ['feminine', 'plural'],
};
const NIKUD = /[֑-ׇ]/u;

const words = readFileSync(resolve(root, 'data/words.tsv'), 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((l) => l.split('\t'))
  .filter((c) => c[2] === 'verb')
  .map(([rank, id, , headword]) => ({ rank: Number(rank), id, headword, plain: id.replace(/~\d+$/u, '') }));
const known = new Map(JSON.parse(readFileSync(resolve(args.verbs, 'src/data/verbs.json'), 'utf8')).map((v) => [v.id, v]));

/**
 * Wiktionary's conjugation tables by plain past 3ms: [{ binyan, root, flags, forms }];
 * no binyan where the conjugator cannot take the table (a poal, a five-letter root).
 */
const tables = new Map();
for (const line of readFileSync(resolve(root, '.cache/dl/kaikki-he.jsonl'), 'utf8').split('\n')) {
  if (!line) continue;
  const e = JSON.parse(line);
  const conj = e.inflection_templates?.find((t) => t.name === 'he-conj');
  if (e.pos !== 'verb' || !conj) continue;
  if (!tables.has(e.word)) tables.set(e.word, []);
  let input = null;
  try {
    input = fromWiktionary(conj.args);
  } catch {
    // An unknown binyan (poal) or a five-letter root: the conjugator cannot take it.
  }
  tables.get(e.word).push({ binyan: input?.binyan, root: input?.root, flags: input?.flags ?? {}, forms: e.forms ?? [] });
}
const hspellImperatives = new Set();
for (const line of readFileSync(resolve(root, '.cache/dl/woo-forms.txt'), 'utf8').split('\n')) {
  const [form, tags = ''] = line.split(' ');
  if (tags.includes('ציווי')) hspellImperatives.add(form.replace(/\+$/u, ''));
}

/**
 * A person's binyan and root of a verb no source conjugates (data/roots.tsv: id,
 * letters, binyan, and the conjugator's flags by commas: הנחית נחת hifil noAssim).
 */
const ownTables = new Map(
  readFileSync(resolve(root, 'data/roots.tsv'), 'utf8')
    .split('\n')
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split('\t'))
    .filter((c) => c[2])
    .map(([id, letters, binyan, flags = '']) => [
      id,
      {
        binyan,
        root: letters,
        flags: Object.fromEntries(
          flags
            .split(',')
            .filter(Boolean)
            .map((f) => [f, true]),
        ),
        forms: [],
      },
    ]),
);

const form = (nikud, plain = plene(nikud)) => ({ nikud, plain, translit: translit(nikud) });
const odd = [];
/** Conjugated verbs whose past 3ms is not the list's headword: a flag the table lacks (noAssim, strong, a sin). */
const differ = [];

/** The imperative of a Wiktionary table: nikud forms, the plain one where the table gives it. */
function imperative(table, id) {
  const out = {};
  for (const [slot, tags] of Object.entries(IMPERATIVE)) {
    const fits = table.forms.filter(
      (f) => f.tags?.includes('imperative') && !f.tags.includes('negative') && tags.every((t) => f.tags.includes(t)),
    );
    const nikud = fits.find((f) => NIKUD.test(f.form))?.form;
    if (!nikud) continue;
    // From the nikud, not the table's plain one: that may be another form (דְּחַף, but דחוף).
    const plain = plene(nikud);
    if (!hspellImperatives.has(plain)) odd.push(`${id} ${slot}: ${nikud} → ${plain}`);
    out[slot] = form(nikud, plain);
  }
  return Object.keys(out).length ? out : undefined;
}

const withImperative = (table, id) => {
  const imp = table && imperative(table, id);
  return imp ? { imperative: imp } : {};
};

/** A verb hebrew-verbs lacks, from its conjugator. */
function conjugated(table) {
  const c = conjugate({ binyan: table.binyan, root: table.root, flags: table.flags });
  const pick = (prefix) =>
    Object.fromEntries(
      Object.entries(c)
        .filter(([k]) => k.startsWith(`${prefix}.`))
        .map(([k, f]) => [k.slice(prefix.length + 1), { nikud: f.defective, plain: f.plain, translit: f.translit }]),
    );
  const i = c['infinitive.inf'];
  const inf = i && { nikud: i.defective, plain: i.plain, translit: i.translit };
  return { infinitive: inf, present: pick('present'), past: pick('past'), future: pick('future') };
}

const out = [];
const missing = [];
for (const w of words) {
  const v = known.get(w.plain);
  const table = (tables.get(w.plain) ?? []).find((t) => (v ? t.binyan === v.binyan : t.binyan !== undefined));
  // A person's row wins over Wiktionary's table: it corrects one (הנחה: noAssim).
  const source = v ? undefined : (ownTables.get(w.id) ?? table);
  if (v) {
    out.push({
      id: w.id,
      binyan: v.binyan,
      root: v.root,
      lemma: v.lemma,
      ...(v.infinitive && { infinitive: v.infinitive }),
      ...(v.present && { present: v.present }),
      past: v.past,
      future: v.future,
      ...(v.futureLiterary && { futureLiterary: v.futureLiterary }),
      ...withImperative(table, w.id),
      ru: v.ru,
    });
  } else if (source) {
    const forms = conjugated(source);
    const past = forms.past['3ms']?.nikud;
    if (w.headword && past && past.normalize('NFC') !== w.headword.normalize('NFC')) differ.push(`${w.id} ${w.headword} → ${past}`);
    out.push({
      id: w.id,
      binyan: source.binyan,
      root: [...source.root.replace(/[^א-ת]/gu, '')],
      lemma: forms.infinitive ?? forms.past['3ms'],
      ...forms,
      ...withImperative(table, w.id),
    });
  } else missing.push(w.id);
}

writeFileSync(resolve(root, 'data/verbs.json'), `[\n${out.map((v) => JSON.stringify(v)).join(',\n')}\n]\n`);
console.log(
  `data/verbs.json: ${out.length} verbs; with an imperative ${out.filter((v) => v.imperative).length}; missing: ${missing.join(' ') || 'none'}`,
);
if (differ.length) console.log(`conjugated past 3ms other than the list's headword (${differ.length}):\n${differ.join('\n')}`);
if (odd.length) console.log(`imperatives Hspell does not know (${odd.length}):\n${odd.join('\n')}`);
