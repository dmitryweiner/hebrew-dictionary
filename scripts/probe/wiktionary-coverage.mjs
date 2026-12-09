// How much of the ranked lemmas en.wiktionary covers (kaikki.org extract),
// by frequency band and part of speech: an entry, its nikud, gender, plural,
// construct, possessive table, conjugation table, root, pattern, Latin
// transliteration, English glosses.
//
//   node scripts/probe/wiktionary-coverage.mjs [--top 10000] [--missing noun --band 3]
//     [--ranking .cache/lemma-ranking.tsv] [--verbs ../hebrew-verbs/src/data/verbs.json]
//
// Reads the ranking (scripts/lemma-ranking.mjs; the dictionaries-only one is
// .cache/lemma-ranking-dict.tsv) and .cache/dl/kaikki-he.jsonl. Prints a
// table per part of speech and how many verbs hebrew-verbs has; --missing
// lists the lemmas of a part of speech and band (1 = ranks 1–1000, 2 = up to
// 3000, 3 = up to --top) that have no entry. Writes .cache/wiktionary-lemmas.json:
// the matched entries (key → entries) for the next probes.
// Example: node scripts/probe/wiktionary-coverage.mjs --missing adj --band 2

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const root = resolve(import.meta.dirname, '../..');
const { values: args } = parseArgs({
  options: {
    top: { type: 'string', default: '10000' },
    missing: { type: 'string' },
    band: { type: 'string', default: '3' },
    ranking: { type: 'string', default: resolve(root, '.cache/lemma-ranking.tsv') },
    verbs: { type: 'string', default: resolve(root, '../hebrew-verbs/src/data/verbs.json') },
  },
});
const TOP = Number(args.top);
const BANDS = [
  [1, 1000],
  [1001, 3000],
  [3001, TOP],
];
const NIKUD = /[֑-ׇ]/;
const KPOS = { noun: 'noun', adj: 'adj', verb: 'verb' };
const SKIP = new Set(['name', 'root', 'character', 'suffix', 'symbol', 'punct', 'proverb', 'phrase']);

const ranking = readFileSync(args.ranking, 'utf8')
  .split('\n')
  .slice(1, TOP + 1)
  .filter(Boolean)
  .map((l) => {
    const [rank, key] = l.split('\t');
    return { rank: Number(rank), key };
  });

/** key → kaikki lemma entries (not "form of" entries) */
const entries = new Map();
for (const line of readFileSync(resolve(root, '.cache/dl/kaikki-he.jsonl'), 'utf8').split('\n')) {
  if (!line) continue;
  const e = JSON.parse(line);
  if (SKIP.has(e.pos)) continue;
  const head = e.head_templates?.[0]?.name ?? '';
  const formOf = head.endsWith(' form') || e.senses.every((s) => s.form_of || s.tags?.includes('form-of'));
  if (formOf) continue;
  const key = `${e.word.replace(/[֑-ׇ]/g, '')}|${KPOS[e.pos] ?? 'func'}`;
  let list = entries.get(key);
  if (!list) entries.set(key, (list = []));
  list.push(e);
}

const has = (e, tag) => (e.forms ?? []).some((f) => f.tags?.includes(tag));
const args0 = (e) => e.head_templates?.[0]?.args ?? {};
const CHECKS = {
  entry: () => true,
  nikud: (e) => NIKUD.test(args0(e).wv ?? '') || (e.forms ?? []).some((f) => f.tags?.includes('canonical') && NIKUD.test(f.form)),
  tr: (e) => Boolean(args0(e).tr) || has(e, 'romanization'),
  gloss: (e) => e.senses.some((s) => s.glosses?.length),
  root: (e) =>
    (e.etymology_templates ?? []).some((t) => /^he-root(box|-link)?$/.test(t.name)) ||
    (e.inflection_templates ?? []).some((t) => t.name === 'he-conj'),
  pattern: (e) => Boolean(args0(e).pat) || has(e, 'class'),
  gender: (e) => Boolean(args0(e).g),
  plural: (e) => (e.forms ?? []).some((f) => f.tags?.includes('plural') && !f.tags.includes('possessed-form')),
  construct: (e) => has(e, 'construct'),
  possessive: (e) => (e.forms ?? []).filter((f) => f.tags?.includes('possessed-form')).length >= 10,
  feminine: (e) => has(e, 'feminine'),
  conjugation: (e) => (e.inflection_templates ?? []).some((t) => t.name.startsWith('he-conj')),
  inflected: (e) => (e.forms ?? []).filter((f) => f.source === 'inflection').length >= 5,
};
const BY_POS = {
  noun: ['entry', 'nikud', 'tr', 'gloss', 'root', 'pattern', 'gender', 'plural', 'construct', 'possessive'],
  adj: ['entry', 'nikud', 'tr', 'gloss', 'root', 'pattern', 'feminine', 'plural'],
  verb: ['entry', 'nikud', 'tr', 'gloss', 'root', 'conjugation'],
  func: ['entry', 'nikud', 'tr', 'gloss', 'inflected'],
};

const matched = {};
const table = {};
const missing = [];
for (const { rank, key } of ranking) {
  const pos = key.split('|')[1];
  const band = BANDS.findIndex(([a, b]) => rank >= a && rank <= b);
  const list = entries.get(key) ?? [];
  if (list.length) matched[key] = list;
  else if (args.missing === pos && band + 1 === Number(args.band)) missing.push(`${rank}.${key.split('|')[0]}`);
  const t = (table[pos] ??= BANDS.map(() => ({ total: 0 })));
  t[band].total++;
  for (const check of BY_POS[pos]) {
    if (list.some((e) => CHECKS[check](e))) t[band][check] = (t[band][check] ?? 0) + 1;
  }
}
writeFileSync(resolve(root, '.cache/wiktionary-lemmas.json'), JSON.stringify(matched));

if (args.missing) {
  console.log(missing.join(' '));
  process.exit(0);
}
const bandName = BANDS.map(([a, b]) => `${a}–${b}`);
for (const [pos, checks] of Object.entries(BY_POS)) {
  console.log(`\n${pos}`);
  console.log(['band', 'lemmas', ...checks].join('\t'));
  table[pos].forEach((row, i) => {
    const pct = (c) => `${Math.round((100 * (row[c] ?? 0)) / row.total)}%`;
    console.log([bandName[i], row.total, ...checks.map(pct)].join('\t'));
  });
}
const homographs = Object.values(matched).filter((l) => l.length > 1).length;
console.log(`\nmatched keys: ${Object.keys(matched).length}, with several entries (homographs): ${homographs}`);

// The verbs hebrew-verbs already has whole (forms, translations, pictures).
const done = new Set(JSON.parse(readFileSync(args.verbs, 'utf8')).map((v) => v.id));
BANDS.forEach(([a, b], i) => {
  const verbs = ranking.filter(({ rank, key }) => rank >= a && rank <= b && key.endsWith('|verb'));
  const have = verbs.filter(({ key }) => done.has(key.split('|')[0])).length;
  console.log(`verbs ${bandName[i]}: ${have}/${verbs.length} in hebrew-verbs`);
});
const ours = new Set(ranking.map(({ key }) => key));
console.log(`hebrew-verbs' ${done.size} verbs in our top ${TOP}: ${[...done].filter((id) => ours.has(`${id}|verb`)).length}`);
