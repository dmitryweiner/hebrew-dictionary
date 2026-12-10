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
// (סֵפֶר, סַפָּר) gets a "homographs:" note for the manual pass. One word
// spelled two ways (Wiktionary's שיכנע, hebrew-verbs' שכנע) is one row: keys
// of one part of speech with the same headword join the key of hebrew-verbs,
// else the biggest.
//
// --todo <rank> prints, instead of the rows to look at, every row from that
// rank on in one short line for the manual pass of a new wave: its notes, a
// verb hebrew-verbs lacks ("verb?": often a participle or another verb's
// form), the ranking's sources and the tokens that give it the most.
//
// --decide <file> first writes a person's decisions of that pass into
// data/words.tsv (rows "by hand:") and data/not-words.tsv, a line each, the
// row named by its id in the current data/words.tsv, the note after " | ":
//
//   מטר -> fix מֶטֶר | a metre                       the headword
//   לשעבר -> pos adv לְשֶׁעָבַר | former              the part of speech and headword
//   עורב -> row מעורב adj מְעֹרָב | involved          another word takes the row's keys
//   מראה -> split מַרְאָה מַרְאֶה | a mirror          two homographs share the keys
//   לפחד -> not פיחד|verb | its participles          the keys merge into a key (or drop)
//   עדן|noun -> notkey | Eden, a name                one ranking key merges or drops
//
// The pool is the ranking's top keys the list is drawn from; a wave takes
// more than it needs (merges move counts), --pool 0 takes all.
//
//   node scripts/word-list.mjs [--count 1000] [--pool 1400] [--todo 1001] [--decide decisions.txt]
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
    todo: { type: 'string' },
    decide: { type: 'string' },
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

if (args.decide) decide(args.decide);

/** Writes a person's decisions (--decide) into data/words.tsv and data/not-words.tsv. */
function decide(file) {
  const wordsFile = resolve(root, 'data/words.tsv');
  const notFile = resolve(root, 'data/not-words.tsv');
  const [head, ...lines] = tsv(wordsFile);
  const byId = new Map(lines.map((c) => [c[1], c]));
  const ids = new Set(byId.keys());
  const notLines = [];
  const errors = [];
  for (const raw of readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [, target, verb, rest = '', note = ''] = line.match(/^(\S+) -> (\S+) ?([^|]*?)\s*(?:\|\s*(.*))?$/u) ?? [];
    const words = rest.split(/\s+/u).filter(Boolean);
    if (verb === 'notkey') {
      notLines.push([target, note, words[0] ?? '']);
      continue;
    }
    const row = byId.get(target);
    if (!row) {
      errors.push(`no row ${target}: ${line}`);
      continue;
    }
    const [, id, pos, , keys] = row;
    const by = `by hand: ${note}`;
    if (verb === 'fix') byId.set(id, ['0', id, pos, words[0], keys, by]);
    else if (verb === 'pos') byId.set(id, ['0', id, words[0], words[1], keys, by]);
    else if (verb === 'row') {
      byId.delete(id);
      if (ids.has(words[0]) && words[0] !== id) errors.push(`id ${words[0]} taken: ${line}`);
      byId.set(words[0], ['0', words[0], words[1], words[2], keys, by]);
    } else if (verb === 'split') {
      let other = `${id.replace(/~\d+$/u, '')}~2`;
      for (let n = 3; ids.has(other); n++) other = `${id.replace(/~\d+$/u, '')}~${n}`;
      ids.add(other);
      byId.set(id, ['0', id, pos, words[0], keys, by]);
      byId.set(other, ['0', other, pos, words[1], keys, `by hand: split from ${words[0]}`]);
    } else if (verb === 'not') {
      byId.delete(id);
      for (const key of keys.split(',')) notLines.push([key, note, words[0] ?? '']);
    } else errors.push(`unknown decision: ${line}`);
  }
  if (errors.length) throw new Error(errors.join('\n'));
  writeFileSync(wordsFile, [head, ...byId.values()].map((c) => c.join('\t')).join('\n') + '\n');
  const old = readFileSync(notFile, 'utf8').trimEnd();
  writeFileSync(notFile, [old, ...notLines.map((c) => c.join('\t'))].join('\n') + '\n');
  console.log(`--decide: ${byId.size} rows, ${notLines.length} keys in data/not-words.tsv`);
}

// The ranking: key → count, sources.
const ranking = tsv(resolve(root, '.cache/lemma-ranking.tsv'))
  .slice(1, (Number(args.pool) || Infinity) + 1)
  .map(([, key, count, , sources, top]) => ({ key, count: Number(count), sources, top }));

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
// One word spelled two ways (Wiktionary's שיכנע, hebrew-verbs' שכנע: both
// שִׁכְנֵעַ): keys of one part of speech with one and the same headword join
// the key of hebrew-verbs, else the biggest.
const POINTS = /[֑-ֽ֯]/gu;
const headwords = (key) => {
  const [word, kind] = key.split('|');
  if (kind === 'verb' && verbs.has(word)) return [verbs.get(word).past['3ms'].nikud];
  return [
    ...new Set(
      (kaikki.get(key) ?? [])
        .map(wv)
        .filter(Boolean)
        .map((f) => f.normalize('NFC').replace(POINTS, '')),
    ),
  ];
};
const byHeadword = new Map();
for (const row of byKey.values()) {
  const heads = headwords(row.key);
  if (heads.length !== 1) continue;
  const head = `${heads[0].normalize('NFC').replace(POINTS, '')}|${row.key.split('|')[1]}`;
  if (!byHeadword.has(head)) byHeadword.set(head, []);
  byHeadword.get(head).push(row);
}
for (const group of byHeadword.values()) {
  if (group.length < 2) continue;
  const ofVerbs = (row) => verbs.has(row.key.split('|')[0]) && row.key.endsWith('|verb');
  const [big, ...rest] = group.toSorted((a, b) => Number(ofVerbs(b)) - Number(ofVerbs(a)) || b.count - a.count);
  for (const row of rest) {
    big.count += row.count;
    big.keys.push(...row.keys);
    byKey.delete(row.key);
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
if (args.todo) {
  const byRankingKey = new Map(ranking.map((r) => [r.key, r]));
  for (const [rank, id, pos, lemma, keys, note] of out.slice(Number(args.todo) - 1)) {
    const first = byRankingKey.get(keys.split(',')[0]);
    const top = (first?.top ?? '').split(' ').slice(0, 3).join(' ');
    const verb = pos === 'verb' && !verbs.has(id.replace(/~\d+$/u, '')) ? 'verb? ' : '';
    console.log(
      `${rank} ${id} ${pos} ${lemma} ${verb}${note ? `[${note}] ` : ''}${first?.sources ?? ''}: ${top}${keys.includes(',') ? ` +${keys.split(',').length - 1}` : ''}`,
    );
  }
} else console.log(todo.join('\n'));
