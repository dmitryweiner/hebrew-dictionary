// Drafts and refreshes the word list data/words.tsv — the source of truth
// of which words the dictionary has, most frequent first — from the lemma
// ranking (scripts/lemma-ranking.mjs), Wiktionary and hebrew-verbs.
//
// A row: rank, id, part of speech, the citation form with nikud (a verb's
// past 3ms: כָּתַב; the app shows its infinitive, decision 20), the ranking
// keys it gathers, a note. Rows a person decided (note "by hand:" or
// "checked:") are kept as they are and claim their keys first: a row may
// take another key (מוכן takes הוכן|verb, whose participle it is), two rows
// may share one (the homographs אֵת and אַתְּ halve its count). data/not-words.tsv lists the ranking keys
// that are no words of their own: dropped (a name, a fragment, an artifact of
// the ranking) or merged into another key (its third column).
//
// Keys of one spelling are merged when the smaller ones come from Wiktionary
// or the model alone and bring less than a third of the biggest (יש: a
// function word and Wiktionary's noun). Parts of speech: noun, verb, adj
// from the key; a function word's from Wiktionary (adv, prep, pron, conj,
// intj, num, particle, prefix; det → pron), else "particle" with a "pos?"
// note. A key with several Wiktionary entries of its part of speech
// (סֵפֶר, סַפָּר) gets a "homographs:" note for the manual pass.
//
//   node scripts/word-list.mjs [--count 1000] [--pool 1400]
//
// Reads .cache/lemma-ranking.tsv, .cache/dl/kaikki-he.jsonl,
// ../hebrew-verbs/src/data/verbs.json (--verbs). Writes data/words.tsv and
// prints what needs a person: rows without nikud or part of speech, homographs.
// Example: node scripts/word-list.mjs --count 1000

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const root = resolve(import.meta.dirname, '..');
const { values: args } = parseArgs({
  options: {
    count: { type: 'string', default: '1000' },
    pool: { type: 'string', default: '1400' },
    verbs: { type: 'string', default: resolve(root, '../hebrew-verbs/src/data/verbs.json') },
  },
});
const COUNT = Number(args.count);
const NIKUD = /[֑-ׇ]/u;
const STRIP = /[֑-ׇ]/gu;
const FUNC_POS = {
  adv: 'adv',
  prep: 'prep',
  pron: 'pron',
  conj: 'conj',
  intj: 'intj',
  num: 'num',
  particle: 'particle',
  prefix: 'prefix',
  det: 'pron',
  article: 'prefix',
};
const KPOS = { noun: 'noun', adj: 'adj', verb: 'verb' };
const MANUAL = /^(by hand|checked):/u;

const tsv = (file) =>
  existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => l && !l.startsWith('#'))
        .map((l) => l.split('\t'))
    : [];

// The ranking: key → count, sources.
const ranking = tsv(resolve(root, '.cache/lemma-ranking.tsv'))
  .slice(1, Number(args.pool) + 1)
  .map(([, key, count, , sources]) => ({ key, count: Number(count), sources }));

// What is no word of its own: key → into (or '' for dropped).
const notWords = new Map(tsv(resolve(root, 'data/not-words.tsv')).map(([key, , into = '']) => [key, into]));

// Wiktionary's lemma entries by key.
const kaikki = new Map();
for (const line of readFileSync(resolve(root, '.cache/dl/kaikki-he.jsonl'), 'utf8').split('\n')) {
  if (!line) continue;
  const e = JSON.parse(line);
  const head = e.head_templates?.[0];
  if (!head || head.name.endsWith(' form') || e.senses.every((s) => s.form_of)) continue;
  const kind = KPOS[e.pos] ?? (FUNC_POS[e.pos] ? 'func' : null);
  if (!kind) continue;
  const key = `${e.word.replace(STRIP, '')}|${kind}`;
  if (!kaikki.has(key)) kaikki.set(key, []);
  kaikki.get(key).push(e);
}
const wv = (e) => {
  const a = e.head_templates?.[0]?.args ?? {};
  const canonical = (e.forms ?? []).find((f) => f.tags?.includes('canonical'))?.form;
  // The first of a list (לְ־, לִ־, לַ־…), without the maqaf of a prefix.
  const form = [a.wv, a.head, canonical].find((x) => x && NIKUD.test(x));
  return form ? form.split(/,\s*/u)[0].replace(/[־-]$/u, '') : '';
};

const verbs = new Map(existsSync(args.verbs) ? JSON.parse(readFileSync(args.verbs, 'utf8')).map((v) => [v.id, v]) : []);

// A person's rows claim their keys first (מוכן takes הוכן|verb, whose
// participle it is); a row's count is its keys' — a key two rows share, a
// homograph split (אֵת and אַתְּ), is halved between them.
const countOf = new Map(ranking.map((r) => [r.key, r.count]));
const manualRows = tsv(resolve(root, 'data/words.tsv'))
  .slice(1)
  .filter((c) => MANUAL.test(c[5] ?? ''));
const claims = new Map();
for (const c of manualRows) for (const k of c[4].split(',')) claims.set(k, (claims.get(k) ?? 0) + 1);
/** @type {{ count: number, line?: string[], key?: string, keys?: string[], sources?: string }[]} */
const rows = manualRows.map((line) => ({
  line,
  count: line[4].split(',').reduce((sum, k) => sum + (countOf.get(k) ?? 0) / claims.get(k), 0),
}));
const claimedBy = new Map();
for (const row of rows) for (const k of row.line[4].split(',')) if (!claimedBy.has(k)) claimedBy.set(k, row);

// The rest: dropped keys go, merged ones add their count to their target.
const byKey = new Map(ranking.filter((r) => !claims.has(r.key)).map((r) => [r.key, { ...r, keys: [r.key] }]));
for (const [key, into] of notWords) {
  const row = byKey.get(key);
  if (!row) continue;
  byKey.delete(key);
  const target = byKey.get(into) ?? claimedBy.get(into);
  if (!target) continue;
  target.count += row.count;
  if (target.keys) target.keys.push(key);
}
// Small Wiktionary-only or model-only keys of a spelling join its biggest key.
const bySpelling = new Map();
for (const row of byKey.values()) {
  const word = row.key.split('|')[0];
  if (!bySpelling.has(word)) bySpelling.set(word, []);
  bySpelling.get(word).push(row);
}
for (const group of bySpelling.values()) {
  if (group.length < 2) continue;
  const [big, ...rest] = group.toSorted((a, b) => b.count - a.count);
  for (const row of rest) {
    if (/^[kd]+$/u.test(row.sources) && row.count < big.count / 3) {
      big.count += row.count;
      big.keys.push(...row.keys);
      byKey.delete(row.key);
    }
  }
}
rows.push(...byKey.values());

const ids = new Set(manualRows.map((c) => c[1]));
const out = [];
const todo = [];
for (const row of rows.toSorted((a, b) => b.count - a.count)) {
  if (out.length >= COUNT) break;
  if (row.line) {
    out.push([String(out.length + 1), ...row.line.slice(1)]);
    continue;
  }
  const [word, kind] = row.key.split('|');
  const entries = kaikki.get(row.key) ?? [];
  const notes = [];
  let pos = kind;
  if (kind === 'func') {
    pos = entries.map((e) => FUNC_POS[e.pos]).find(Boolean) ?? 'particle';
    if (!entries.length) notes.push('pos?');
  }
  let lemma = '';
  if (kind === 'verb' && verbs.has(word)) lemma = verbs.get(word).past['3ms'].nikud;
  else lemma = entries.map(wv).find(Boolean) ?? '';
  if (!lemma) notes.push('nikud?');
  // A verb of hebrew-verbs is the one its id names; its other binyanim of one
  // spelling (יִדֵּעַ, יֻדַּע next to יָדַע) are rare words of their own.
  const variants = [...new Set(entries.map(wv).filter(Boolean))];
  if (variants.length > 1 && !(kind === 'verb' && verbs.has(word))) notes.push(`homographs: ${variants.join(' ')}`);
  let id = word;
  for (let n = 2; ids.has(id); n++) id = `${word}~${n}`;
  ids.add(id);
  const line = [String(out.length + 1), id, pos, lemma, row.keys.join(','), notes.join('; ')];
  out.push(line);
  if (notes.length) todo.push(`${line[0]}.${id} ${notes.join('; ')}`);
}

writeFileSync(resolve(root, 'data/words.tsv'), ['rank\tid\tpos\tlemma\tkeys\tnote', ...out.map((l) => l.join('\t'))].join('\n') + '\n');
console.log(`data/words.tsv: ${out.length} words (${manualRows.length} kept by hand); to look at: ${todo.length}`);
console.log(todo.join('\n'));
