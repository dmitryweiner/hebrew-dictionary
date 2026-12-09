// Ranks Hebrew lemmas by the OpenSubtitles counts of their forms using the
// dictionaries alone, without context (scripts/lib/lexicon.mjs) — the
// baseline that scripts/lemma-ranking.mjs (DictaBERT's analyses) is compared
// with. A token counts for the lemmas whose form it is, after a prefix if it
// is none as a whole. A token shared by several lemmas is split equally
// (--split unshared: in proportion to what each has from its unshared
// tokens, which starves a lemma whose every form is shared); a function word
// takes its own spelling whole (את, אבל, על have noun homographs).
//
//   node scripts/probe/lemma-frequency.mjs [--split equal|unshared] [--detail ספר]
//
// Inputs: .cache/dl/ (scripts/fetch-sources.sh). Writes
// .cache/lemma-ranking-dict.tsv (rank, key, count, per million, sources: h —
// Hspell, k — Wiktionary, the tokens that give the most). Prints the
// coverage, the comparison with Markin's list, the frequent tokens no lemma
// explains. Example: node scripts/probe/lemma-frequency.mjs --detail עובד

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { analyse, compareWithMarkin, loadCounts, loadLexicon, loadMarkin } from '../lib/lexicon.mjs';

const root = resolve(import.meta.dirname, '../..');
const dl = resolve(root, '.cache/dl');
const { values: args } = parseArgs({
  options: { detail: { type: 'string' }, split: { type: 'string', default: 'equal' } },
});

const { counts, total } = loadCounts(dl);
const lex = loadLexicon(dl);
const analyses = new Map([...counts.keys()].map((t) => [t, analyse(lex, t)]));

const unshared = new Map();
for (const [token, a] of analyses) {
  const keys = new Set(a.map((x) => x.key));
  if (keys.size === 1) {
    const [key] = keys;
    unshared.set(key, (unshared.get(key) ?? 0) + counts.get(token));
  }
}
const freq = new Map();
const contrib = new Map();
let explained = 0;
const unexplained = [];
for (const [token, a] of analyses) {
  const n = counts.get(token);
  const keys = [...new Set(a.map((x) => x.key))];
  if (!keys.length) {
    unexplained.push([token, n]);
    continue;
  }
  explained += n;
  const func = a.some((x) => x.prefix === '') ? keys.filter((k) => k.endsWith('|func')) : [];
  const weights = keys.map((k) => (func.length ? (func.includes(k) ? 1 : 0) : args.split === 'unshared' ? (unshared.get(k) ?? 0) : 1));
  const sum = weights.reduce((s, w) => s + w, 0);
  keys.forEach((k, i) => {
    const share = sum ? (n * weights[i]) / sum : n / keys.length;
    freq.set(k, (freq.get(k) ?? 0) + share);
    if (!contrib.has(k)) contrib.set(k, []);
    contrib.get(k).push([token, share]);
  });
}

const ranked = [...freq].toSorted((a, b) => b[1] - a[1]);
const top = (k) =>
  contrib
    .get(k)
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([t, s]) => `${t}:${Math.round(s)}`)
    .join(' ');
const out = ['rank\tkey\tcount\tipm\tsources\ttop'];
ranked.forEach(([key, n], i) => {
  const ipm = ((n / total) * 1e6).toFixed(2);
  out.push([i + 1, key, Math.round(n), ipm, [...lex.lemmas.get(key).sources].join(''), top(key)].join('\t'));
});
writeFileSync(resolve(root, '.cache/lemma-ranking-dict.tsv'), out.join('\n') + '\n');

if (args.detail) {
  ranked.forEach(([key, n], i) => {
    if (key.startsWith(`${args.detail}|`)) console.log(key, 'rank', i + 1, 'count', Math.round(n), '\n  ', top(key));
  });
  process.exit(0);
}
const pct = (x) => `${(100 * x).toFixed(1)} %`;
console.log(`tokens: ${total}, explained by some lemma: ${pct(explained / total)}; lemmas: ${ranked.length}`);
for (const k of [1000, 3000, 10000]) {
  const cover = ranked.slice(0, k).reduce((s, [, n]) => s + n, 0);
  console.log(`top ${k}: ${pct(cover / total)} of tokens, last ${((ranked[k - 1][1] / total) * 1e6).toFixed(2)} ipm`);
}
compareWithMarkin(ranked, loadMarkin(dl));

console.log(
  'frequent tokens no lemma explains:',
  unexplained
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, 60)
    .map(([t]) => t)
    .join(' '),
);
