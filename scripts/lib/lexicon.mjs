// The lemmas the ranking knows and their plain forms, from Hspell (wolig:
// nouns and adjectives, woo: verbs, milot/extrawords: function words; AGPL,
// scripts only) and from en.wiktionary's Hebrew entries extracted by
// kaikki.org (the page title and the plain spellings its forms link to; a
// page of a form — אנשים, הייתי — is a form of its lemma). Also the subtitle
// counts and Igor Markin's list, for the ranking scripts.
//
// A lemma key is a spelling without nikud plus a coarse part of speech:
// `noun`, `adj`, `verb` or `func` (everything else: prepositions, pronouns,
// adverbs…), e.g. 'ספר|noun'. Proper nouns (Hspell's פרטי, Wiktionary's
// "name") are not lemmas: their spellings are kept apart in `names`.
//
//   import { loadLexicon, analyse } from './lib/lexicon.mjs';
//   const lex = loadLexicon('.cache/dl');
//   analyse(lex, 'בבית'); // -> [{ key: 'בית|noun', prefix: 'ב' }, …]

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const NIKUD = /[֑-ׇ]/g;
export const HEBREW = /^[א-ת][א-ת'"״׳-]*$/;
export const PREFIXES = [
  'ו',
  'ה',
  'ב',
  'ל',
  'מ',
  'כ',
  'ש',
  'וה',
  'וב',
  'ול',
  'ומ',
  'וכ',
  'וש',
  'שה',
  'שב',
  'של',
  'שמ',
  'שכ',
  'כש',
  'מה',
  'בכ',
  'לכ',
  'מש',
  'וכש',
  'ושה',
  'ושב',
  'ושל',
  'ושמ',
  'כשה',
  'כשב',
  'כשל',
  'וכשה',
  'לכש',
  'מכ',
];
const KPOS = { noun: 'noun', adj: 'adj', verb: 'verb' };
const SKIP = new Set(['root', 'character', 'suffix', 'symbol', 'punct', 'proverb', 'phrase']);

/**
 * @typedef {{ sources: Set<string>, kpos: Set<string>, forms: Set<string> }} Lemma
 * @typedef {{ lemmas: Map<string, Lemma>, formIndex: Map<string, Set<string>>, names: Set<string> }} Lexicon
 * @param {string} dl the downloads folder (scripts/fetch-sources.sh)
 * @returns {Lexicon}
 */
export function loadLexicon(dl) {
  const lemmas = new Map();
  const formIndex = new Map();
  const names = new Set();
  const lemma = (key, source) => {
    let l = lemmas.get(key);
    if (!l) lemmas.set(key, (l = { sources: new Set(), kpos: new Set(), forms: new Set() }));
    l.sources.add(source);
    return l;
  };
  const addForm = (key, form) => {
    if (!HEBREW.test(form)) return;
    lemmas.get(key).forms.add(form);
    let s = formIndex.get(form);
    if (!s) formIndex.set(form, (s = new Set()));
    s.add(key);
  };

  // Hspell: blocks separated by "-------", the first line is the lemma.
  const readHspell = (file, kindOf) => {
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
  };
  readHspell('wolig-forms.txt', (tags) => (tags.startsWith('ת') ? 'adj' : 'noun'));
  readHspell('woo-forms.txt', () => 'verb');
  for (const file of ['milot.hif.txt', 'extrawords.hif.txt']) {
    for (const line of readFileSync(resolve(dl, file), 'utf8').split('\n')) {
      if (line.startsWith('#') || line.startsWith('---') || !line.trim()) continue;
      const [form, tags = ''] = line.trim().split(/\s+/);
      if (tags.includes('פרטי')) continue;
      const kind = tags.startsWith('ע') ? 'noun' : tags.startsWith('ת') ? 'adj' : 'func';
      lemma(`${form}|${kind}`, 'h');
      addForm(`${form}|${kind}`, form);
    }
  }

  /** [form, its lemmas' spellings, coarse part of speech] of the form pages */
  const formPages = [];
  for (const line of readFileSync(resolve(dl, 'kaikki-he.jsonl'), 'utf8').split('\n')) {
    if (!line) continue;
    const e = JSON.parse(line);
    const word = e.word.replace(NIKUD, '');
    if (e.pos === 'name') {
      names.add(word);
      continue;
    }
    if (SKIP.has(e.pos) || !HEBREW.test(word)) continue;
    const head = e.head_templates?.[0]?.name ?? '';
    const formOf = e.senses.flatMap((s) => s.form_of ?? []).map((f) => f.word.replace(NIKUD, ''));
    if (head.endsWith(' form') || (formOf.length && e.senses.every((s) => s.form_of))) {
      formPages.push([word, formOf, KPOS[e.pos] ?? 'func']);
      continue;
    }
    const key = `${word}|${KPOS[e.pos] ?? 'func'}`;
    lemma(key, 'k').kpos.add(e.pos);
    addForm(key, word);
    for (const f of e.forms ?? []) {
      for (const [, target] of f.links ?? []) addForm(key, target.replace(/#.*/, ''));
      if (f.source && !f.tags?.includes('romanization') && !/[֑-ׇ]/.test(f.form)) addForm(key, f.form);
    }
  }
  for (const [form, lemmaWords, kind] of formPages) {
    for (const w of lemmaWords) if (lemmas.has(`${w}|${kind}`)) addForm(`${w}|${kind}`, form);
  }
  // A spelling that is also a lemma's form is not only a name.
  for (const form of formIndex.keys()) names.delete(form);
  return { lemmas, formIndex, names };
}

/**
 * The lemmas a token can be a form of: as a whole, else after a prefix.
 * @param {Lexicon} lex
 * @param {string} token
 * @returns {{ key: string, prefix: string }[]}
 */
export function analyse(lex, token) {
  const whole = lex.formIndex.get(token);
  if (whole) return [...whole].map((key) => ({ key, prefix: '' }));
  if (lex.names.has(token)) return [];
  const out = [];
  for (const p of PREFIXES) {
    if (token.length <= p.length + 1 || !token.startsWith(p)) continue;
    for (const key of lex.formIndex.get(token.slice(p.length)) ?? []) out.push({ key, prefix: p });
  }
  return out;
}

/** FrequencyWords' counts of Hebrew tokens, and the total of all tokens. */
export function loadCounts(dl) {
  const counts = new Map();
  let total = 0;
  for (const line of readFileSync(resolve(dl, 'he_full.txt'), 'utf8').split('\n')) {
    const [word, n] = line.trim().split(' ');
    if (!word || !n) continue;
    total += Number(n);
    if (HEBREW.test(word)) counts.set(word, Number(n));
  }
  return { counts, total };
}

/** Markin's top 3000 without the prefixes: { n, word, key, pos }. */
export function loadMarkin(dl) {
  const MPOS = { 'сущ.': 'noun', 'глаг.': 'verb', 'прил.': 'adj' };
  return readFileSync(resolve(dl, 'markin-top3000.tsv'), 'utf8')
    .split('\n')
    .slice(1)
    .filter(Boolean)
    .map((l) => l.split('\t'))
    .filter((c) => c[2] !== 'приставка')
    .map((c) => ({ n: Number(c[0]), word: c[1], key: `${c[1]}|${MPOS[c[2]] ?? 'func'}`, pos: c[2] }));
}

/**
 * Prints how a ranking ([key, count] by count) meets Markin's list.
 * @param {[string, number][]} ranked
 * @param {ReturnType<typeof loadMarkin>} markin
 */
export function compareWithMarkin(ranked, markin) {
  const rankOf = new Map(ranked.map(([k], i) => [k, i + 1]));
  const firstOfWord = new Map();
  ranked.forEach(([k], i) => {
    const w = k.split('|')[0];
    if (!firstOfWord.has(w)) firstOfWord.set(w, i + 1);
  });
  // The best rank of the spelling: the two lists tag parts of speech their own
  // ways (יש, צריך are verbs for Markin, a function word and an adjective here).
  const ourRank = (m) => Math.min(rankOf.get(m.key) ?? Infinity, firstOfWord.get(m.word) ?? Infinity);
  for (const [upto, within] of [
    [1000, 3000],
    [1000, 10000],
    [3000, 3000],
    [3000, 10000],
  ]) {
    const part = markin.filter((m) => m.n <= upto);
    console.log(`Markin top ${upto}: ${part.filter((m) => ourRank(m) <= within).length}/${part.length} in our top ${within}`);
  }
  // Rank agreement on the words both lists have: Spearman's rho over Markin's top 3000.
  const both = markin.filter((m) => ourRank(m) < Infinity);
  const ours = both.map((m) => ourRank(m));
  const order = ours.toSorted((a, b) => a - b);
  const r2 = new Map(order.map((r, i) => [r, i + 1]));
  const n = both.length;
  const d2 = both.reduce((s, m, i) => s + (i + 1 - r2.get(ours[i])) ** 2, 0);
  console.log(`Spearman's rho on ${n} shared words: ${(1 - (6 * d2) / (n * (n * n - 1))).toFixed(3)}`);
  console.log(
    'Markin top 1000 not in our top 3000:',
    markin
      .filter((m) => m.n <= 1000 && ourRank(m) > 3000)
      .map((m) => `${m.n}.${m.word}(${m.pos})→${ourRank(m) === Infinity ? '—' : ourRank(m)}`)
      .join('  '),
  );
}
