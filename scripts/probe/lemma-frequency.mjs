// Ranks Hebrew lemmas by how often their forms occur in the OpenSubtitles
// word list, and checks the ranking against Igor Markin's top 3000.
//
// A lemma is a spelling without nikud plus a coarse part of speech: noun,
// adj, verb, or func (everything else: prepositions, pronouns, adverbs…).
// Lemmas and their forms come from Hspell (wolig: nouns and adjectives, woo:
// verbs, milot/extrawords: function words; AGPL, scripts only) and from
// en.wiktionary's Hebrew entries extracted by kaikki.org (the page title and
// the plain spellings its forms link to). A subtitle token counts for the
// lemmas whose form it is; if it is none, the common prefixes (ו, ה, ב, ל, ש,
// מ, כ and their chains) are stripped. A token shared by several lemmas is
// split equally (--split unshared: in proportion to what each has from its
// unshared tokens, which starves a lemma whose every form is shared). A
// function word takes its own spelling whole. Proper nouns (Hspell's פרטי, Wiktionary's "name") are
// not lemmas: their tokens count for nothing.
//
//   node scripts/probe/lemma-frequency.mjs [--split equal|unshared] [--detail ספר]
//
// Inputs, in .cache/dl/ (scripts/fetch-sources.sh): he_full.txt,
// wolig-forms.txt, woo-forms.txt, milot.hif.txt, extrawords.hif.txt,
// kaikki-he.jsonl, markin-top3000.tsv.
// Writes .cache/lemma-ranking.tsv: rank, lemma key, count, per million,
// sources (h — Hspell, k — Wiktionary), Wiktionary parts of speech, the
// tokens that give the most. Prints the coverage, the overlap with Markin's
// list and the frequent tokens no lemma explains.
// Example: node scripts/probe/lemma-frequency.mjs --detail עובד

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const root = resolve(import.meta.dirname, '../..');
const dl = resolve(root, '.cache/dl');
const { values: args } = parseArgs({
  options: {
    top: { type: 'string', default: '10000' },
    detail: { type: 'string' },
    split: { type: 'string', default: 'equal' },
  },
});
const TOP = Number(args.top);

const NIKUD = /[֑-ׇ]/g;
const HEBREW = /^[א-ת][א-ת'"״׳-]*$/;
const PREFIXES = [
  'ו', 'ה', 'ב', 'ל', 'מ', 'כ', 'ש',
  'וה', 'וב', 'ול', 'ומ', 'וכ', 'וש',
  'שה', 'שב', 'של', 'שמ', 'שכ', 'כש', 'מה', 'בכ', 'לכ', 'מש',
  'וכש', 'ושה', 'ושב', 'ושל', 'ושמ', 'כשה', 'כשב', 'כשל', 'וכשה', 'לכש', 'מכ',
];

/** @type {Map<string, number>} */
const counts = new Map();
let total = 0;
for (const line of readFileSync(resolve(dl, 'he_full.txt'), 'utf8').split('\n')) {
  const [word, n] = line.trim().split(' ');
  if (!word || !n) continue;
  total += Number(n);
  if (HEBREW.test(word)) counts.set(word, Number(n));
}

/** lemma key → { sources: Set, kpos: Set, forms: Set } */
const lemmas = new Map();
/** plain form → Set of lemma keys */
const formIndex = new Map();
/** plain forms of proper nouns */
const names = new Set();

function lemma(key, source) {
  let l = lemmas.get(key);
  if (!l) lemmas.set(key, (l = { sources: new Set(), kpos: new Set(), forms: new Set() }));
  l.sources.add(source);
  return l;
}
function addForm(key, form) {
  if (!HEBREW.test(form)) return;
  lemmas.get(key).forms.add(form);
  let s = formIndex.get(form);
  if (!s) formIndex.set(form, (s = new Set()));
  s.add(key);
}

// Hspell: blocks separated by "-------", the first line is the lemma.
function readHspell(file, kindOf) {
  let key = null;
  for (const line of readFileSync(resolve(dl, file), 'utf8').split('\n')) {
    if (line.startsWith('#') || !line.trim()) continue;
    if (line.startsWith('---')) {
      key = null;
      continue;
    }
    const [raw, tags = ''] = line.split(' ');
    const form = raw.replace(/\+$/, '').replace(/^L/, 'ל');
    if (tags.includes('פרטי')) {
      names.add(form);
      continue;
    }
    if (key === null) {
      key = `${form}|${kindOf(tags)}`;
      lemma(key, 'h');
    }
    addForm(key, form);
  }
}
readHspell('wolig-forms.txt', (tags) => (tags.startsWith('ת') ? 'adj' : 'noun'));
readHspell('woo-forms.txt', () => 'verb');
for (const file of ['milot.hif.txt', 'extrawords.hif.txt']) {
  for (const line of readFileSync(resolve(dl, file), 'utf8').split('\n')) {
    if (line.startsWith('#') || line.startsWith('---') || !line.trim()) continue;
    const [form, tags = ''] = line.trim().split(/\s+/);
    if (tags.includes('פרטי')) continue;
    const kind = tags.startsWith('ע') ? 'noun' : tags.startsWith('ת') ? 'adj' : 'func';
    const key = `${form}|${kind}`;
    lemma(key, 'h');
    addForm(key, form);
  }
}

// Wiktionary via kaikki.org.
const KPOS = { noun: 'noun', adj: 'adj', verb: 'verb' };
/** [form, its lemmas' spellings, coarse part of speech] of the form pages */
const formForms = [];
const SKIP = new Set(['root', 'character', 'suffix', 'symbol', 'punct', 'proverb', 'phrase']);
for (const line of readFileSync(resolve(dl, 'kaikki-he.jsonl'), 'utf8').split('\n')) {
  if (!line) continue;
  const e = JSON.parse(line);
  const word = e.word.replace(NIKUD, '');
  if (e.pos === 'name') {
    names.add(word);
    continue;
  }
  if (SKIP.has(e.pos) || !HEBREW.test(word)) continue;
  // A page of a form (אנשים, הייתי) is a form of its lemma, not a lemma.
  const head = e.head_templates?.[0]?.name ?? '';
  const formOf = e.senses.flatMap((s) => s.form_of ?? []).map((f) => f.word.replace(NIKUD, ''));
  if (head.endsWith(' form') || (formOf.length && e.senses.every((s) => s.form_of))) {
    formForms.push([word, formOf, KPOS[e.pos] ?? 'func']);
    continue;
  }
  const key = `${word}|${KPOS[e.pos] ?? 'func'}`;
  const l = lemma(key, 'k');
  l.kpos.add(e.pos);
  addForm(key, word);
  for (const f of e.forms ?? []) {
    for (const [, target] of f.links ?? []) addForm(key, target.replace(/#.*/, ''));
    if (!NIKUD.test(f.form) && f.source && !f.tags?.includes('romanization')) addForm(key, f.form);
    NIKUD.lastIndex = 0;
  }
}
for (const [form, lemmaWords, kind] of formForms) {
  for (const w of lemmaWords) {
    const key = `${w}|${kind}`;
    if (lemmas.has(key)) addForm(key, form);
  }
}
// A lemma of a proper noun's spelling only from a name: drop the name.
for (const form of formIndex.keys()) names.delete(form);

/** token → [{ key, prefix }] analyses */
function analyse(token) {
  const whole = formIndex.get(token);
  if (whole) return [...whole].map((key) => ({ key, prefix: '' }));
  if (names.has(token)) return [];
  const out = [];
  for (const p of PREFIXES) {
    if (token.length <= p.length + 1 || !token.startsWith(p)) continue;
    const rest = token.slice(p.length);
    for (const key of formIndex.get(rest) ?? []) out.push({ key, prefix: p });
  }
  return out;
}

const analyses = new Map();
for (const token of counts.keys()) analyses.set(token, analyse(token));

// Pass 1: unshared mass per lemma. Pass 2: split shared tokens by it.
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
  // A function word takes its own spelling whole (את, אבל, על: a noun
  // homograph with a paradigm would otherwise take it); else --split decides.
  const func = a.some((x) => x.prefix === '') ? keys.filter((k) => k.endsWith('|func')) : [];
  const weights = keys.map((k) =>
    func.length ? (func.includes(k) ? 1 : 0) : args.split === 'unshared' ? (unshared.get(k) ?? 0) : 1,
  );
  const sum = weights.reduce((s, w) => s + w, 0);
  keys.forEach((k, i) => {
    const share = sum ? (n * weights[i]) / sum : n / keys.length;
    freq.set(k, (freq.get(k) ?? 0) + share);
    let c = contrib.get(k);
    if (!c) contrib.set(k, (c = []));
    c.push([token, share]);
  });
}

const ranked = [...freq].sort((a, b) => b[1] - a[1]);
const rankOf = new Map(ranked.map(([k], i) => [k, i + 1]));
const ipm = (n) => (n / total) * 1e6;

const out = ['rank\tkey\tcount\tipm\tsources\tkpos\ttop'];
ranked.forEach(([key, n], i) => {
  const l = lemmas.get(key);
  const top = contrib
    .get(key)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([t, s]) => `${t}:${Math.round(s)}`)
    .join(' ');
  out.push(
    [i + 1, key, Math.round(n), ipm(n).toFixed(2), [...l.sources].join(''), [...l.kpos].join(','), top].join('\t'),
  );
});
writeFileSync(resolve(root, '.cache/lemma-ranking.tsv'), out.join('\n') + '\n');

if (args.detail) {
  for (const [key, n] of ranked.filter(([k]) => k.startsWith(`${args.detail}|`))) {
    console.log(key, 'rank', rankOf.get(key), 'count', Math.round(n), [...lemmas.get(key).sources]);
    console.log('  ', contrib.get(key).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([t, s]) => `${t}:${Math.round(s)}`).join(' '));
  }
  process.exit(0);
}

const pct = (x) => `${(100 * x).toFixed(1)} %`;
console.log(`tokens: ${total}, explained by some lemma: ${pct(explained / total)}`);
console.log(`lemmas with any count: ${ranked.length}`);
for (const k of [1000, 3000, 5000, 10000, 12000, 15000]) {
  if (k > ranked.length) break;
  const cover = ranked.slice(0, k).reduce((s, [, n]) => s + n, 0);
  const tail = ranked[k - 1];
  const kinds = {};
  for (const [key] of ranked.slice(0, k)) {
    const kind = key.split('|')[1];
    kinds[kind] = (kinds[kind] ?? 0) + 1;
  }
  const src = { h: 0, k: 0, hk: 0 };
  for (const [key] of ranked.slice(0, k)) src[[...lemmas.get(key).sources].sort().join('')]++;
  console.log(
    `top ${k}: ${pct(cover / total)} of tokens, last ${ipm(tail[1]).toFixed(2)} ipm;`,
    JSON.stringify(kinds),
    `Hspell only ${src.h}, Wiktionary only ${src.k}, both ${src.hk}`,
  );
}

// Markin's list: lemma + part of speech.
const MPOS = { 'сущ.': 'noun', 'глаг.': 'verb', 'прил.': 'adj' };
const markin = readFileSync(resolve(dl, 'markin-top3000.tsv'), 'utf8')
  .split('\n')
  .slice(1)
  .filter(Boolean)
  .map((l) => l.split('\t'))
  .filter((c) => c[2] !== 'приставка')
  .map((c) => ({ n: Number(c[0]), word: c[1], key: `${c[1]}|${MPOS[c[2]] ?? 'func'}`, pos: c[2], ru: c[3] }));
function ourRank(m) {
  const exact = rankOf.get(m.key);
  if (exact) return { rank: exact, how: 'exact' };
  // Same spelling, another part of speech (Markin's "func" vs our noun…).
  const any = ranked.findIndex(([k]) => k.startsWith(`${m.word}|`));
  return any >= 0 ? { rank: any + 1, how: 'other-pos' } : { rank: Infinity, how: 'missing' };
}
for (const [upto, within] of [
  [1000, 3000],
  [1000, 10000],
  [3000, 3000],
  [3000, 10000],
]) {
  const part = markin.filter((m) => m.n <= upto);
  const hit = part.filter((m) => ourRank(m).rank <= within).length;
  console.log(`Markin top ${upto}: ${hit}/${part.length} in our top ${within}`);
}
const how = { exact: 0, 'other-pos': 0, missing: 0 };
for (const m of markin) how[ourRank(m).how]++;
console.log('Markin lemmas found by key:', JSON.stringify(how));
console.log(
  'Markin top 1000 not in our top 3000:',
  markin
    .filter((m) => m.n <= 1000 && ourRank(m).rank > 3000)
    .map((m) => `${m.n}.${m.word}(${m.pos}) → ${ourRank(m).how === 'missing' ? '—' : ourRank(m).rank}`)
    .join('  '),
);
const markinKeys = new Set(markin.map((m) => m.key));
console.log(
  'our top 300 not in Markin 3000:',
  ranked
    .slice(0, 300)
    .filter(([k]) => !markinKeys.has(k))
    .map(([k]) => k)
    .join('  '),
);
unexplained.sort((a, b) => b[1] - a[1]);
console.log('frequent tokens no lemma explains:', unexplained.slice(0, 80).map(([t]) => t).join(' '));
