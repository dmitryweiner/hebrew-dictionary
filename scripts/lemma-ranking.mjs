// Ranks Hebrew lemmas by frequency in subtitles: the full OpenSubtitles
// counts (FrequencyWords) spread over lemmas in the proportions DictaBERT
// gave each word form in context (scripts/lemmatize-sample.py) — Markin's
// method, on subtitles only.
//
// DictaBERT's lemma is a hint, not the key: it lemmatizes a present-tense
// verb to the participle (יודעת → יודע), the dictionary to the past 3ms
// (ידע). So a form's analysis — its prefix, lemma and part of speech — is
// resolved to the dictionary's lemmas (scripts/lib/lexicon.mjs, with the
// verbs of hebrew-verbs) of that part of speech whose form the word is
// without its prefix; DictaBERT's lemma picks among them when there are
// several (not among verbs: its participle רוצה spells the rare pual רוּצָה
// too), else each gets a share by the weight of its own unshared forms; where the parts of speech
// disagree (יש is a VERB for the model), the dictionaries' lemma of that
// spelling wins. A lemma no dictionary knows
// (אוקיי) is kept with source "d". Proper nouns go nowhere. The prefixes
// the model splits off (ו, ה, ב, ל, מ, כ, ש) count as words of their own. A form the
// sample never had, or had fewer than three times, falls back (wholly or in
// part) to the dictionaries alone, as in scripts/probe/lemma-frequency.mjs.
//
//   node scripts/lemma-ranking.mjs [--detail ידע] [--new 100] [--verbs ../hebrew-verbs/src/data/verbs.json]
//
// Inputs: .cache/dl/ (scripts/fetch-sources.sh), .cache/dicta/part-*.tsv.
// Writes .cache/lemma-ranking.tsv: rank, key, count, per million, sources
// (h — Hspell, k — Wiktionary, d — DictaBERT only), the tokens that give the
// most. Prints the coverage, the comparison with Markin's list and, with
// --new, the most frequent lemmas only DictaBERT knows.
// Example: node scripts/lemma-ranking.mjs --detail עבד

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { HEBREW, analyse, compareWithMarkin, loadCounts, loadLexicon, loadMarkin } from './lib/lexicon.mjs';

const root = resolve(import.meta.dirname, '..');
const dl = resolve(root, '.cache/dl');
const { values: args } = parseArgs({
  options: {
    detail: { type: 'string' },
    new: { type: 'string', default: '0' },
    verbs: { type: 'string', default: resolve(root, '../hebrew-verbs/src/data/verbs.json') },
  },
});

// Universal Dependencies tags → coarse parts of speech; null — not a lemma.
const COARSE = {
  NOUN: 'noun',
  VERB: 'verb',
  AUX: 'verb',
  ADJ: 'adj',
  PROPN: null,
  X: null,
  PUNCT: null,
  SYM: null,
};
const coarse = (pos) => (pos in COARSE ? COARSE[pos] : 'func');
const CONFIDENT = 3; // sample occurrences from which the model alone decides

const { counts, total } = loadCounts(dl);
const lex = loadLexicon(dl, { verbs: args.verbs });

// A lemma's weight when a form could be several: what its own forms, shared
// with no other lemma, bring (+1). רוצה is רָצָה's present and the past of the
// rare pual רוּצָה: רָצָה has רציתי, רצינו… of its own, the pual almost nothing.
const own = new Map();
for (const [token, n] of counts) {
  const keys = new Set(analyse(lex, token).map((x) => x.key));
  if (keys.size === 1) {
    const [key] = keys;
    own.set(key, (own.get(key) ?? 0) + n);
  }
}
const weight = (key) => (own.get(key) ?? 0) + 1;

/** form → Map(key → sample count); key '' — a proper noun or junk */
const model = new Map();
/** form → Map(prefix letter → sample count): ו, ה, ב… are words of the dictionary too */
const prefixes = new Map();
const PREFIX_LETTERS = new Set(['ו', 'ה', 'ב', 'ל', 'מ', 'כ', 'ש']);
const dictaOnly = new Set();
function resolveKey(form, prefix, modelLemma, pos) {
  const kind = coarse(pos);
  if (!kind) return [''];
  const lemma = modelLemma === '[BLANK]' ? '' : modelLemma;
  const ofKind = (keys) => [...(keys ?? [])].filter((k) => k.endsWith(`|${kind}`));
  const base = prefix && form.startsWith(prefix) ? form.slice(prefix.length) : form;
  // A form the model split a prefix off is not taken whole again (שיש is ש + יש, not שָׂשׂ).
  let cands = ofKind(lex.formIndex.get(base));
  if (!cands.length && !prefix) cands = ofKind(lex.formIndex.get(form));
  const hinted = `${lemma}|${kind}`;
  // A verb's lemma from the model is its participle in the present (רוצה),
  // which may spell a rare verb's past: among verbs only the weights decide.
  // A preposition's form (לו: to him) is not the word of its spelling the
  // model may name (לוּ: if only): there the weights decide too.
  const tableForm = kind === 'func' && lex.tableForms.has(base);
  if (kind !== 'verb' && !tableForm && cands.includes(hinted)) return [hinted];
  if (kind === 'func' && !tableForm && lex.lemmas.has(hinted)) return [hinted]; // שלו → של
  if (kind !== 'verb' && !tableForm) {
    const named = cands.filter((k) => k.startsWith(`${lemma}|`));
    if (named.length) return named;
  }
  if (cands.length) return cands;
  if (lex.lemmas.has(hinted)) return [hinted];
  const viaLemma = ofKind(lex.formIndex.get(lemma)); // the lemma is a known form: יודע → ידע
  if (viaLemma.length) return viaLemma;
  // The parts of speech disagree (יש: VERB for the model, a function word
  // for Hspell): the dictionaries' lemma of that spelling, whatever its kind.
  const any = [...(lex.formIndex.get(base) ?? [])];
  const sameWord = any.filter((k) => k.startsWith(`${lemma}|`));
  if (sameWord.length) return sameWord;
  if (any.length === 1) return any;
  if (!HEBREW.test(lemma)) return [''];
  dictaOnly.add(hinted);
  return [hinted];
}
const parts = readdirSync(resolve(root, '.cache/dicta')).filter((f) => /^part-\d+\.tsv$/.test(f));
for (const file of parts) {
  for (const line of readFileSync(resolve(root, '.cache/dicta', file), 'utf8').split('\n')) {
    if (!line) continue;
    const [form, split, lemma, pos, n] = line.split('\t');
    // A form that is itself a function word of the dictionaries is that word,
    // however the model splits it: בסדר, בבקשה, למה, לכן — not ב + סדר.
    const whole = split ? [...(lex.formIndex.get(form) ?? [])].filter((k) => k === `${form}|func`) : [];
    const prefix = whole.length ? '' : split;
    const keys = whole.length ? whole : resolveKey(form, prefix, lemma, pos);
    let m = model.get(form);
    if (!m) model.set(form, (m = new Map()));
    const sum = keys.reduce((s, k) => s + weight(k), 0);
    for (const k of keys) m.set(k, (m.get(k) ?? 0) + (Number(n) * weight(k)) / sum);
    for (const letter of prefix) {
      if (!PREFIX_LETTERS.has(letter)) continue;
      if (!prefixes.has(form)) prefixes.set(form, new Map());
      const p = prefixes.get(form);
      p.set(letter, (p.get(letter) ?? 0) + Number(n));
    }
  }
}

/** The dictionaries' split of a token, as in the baseline probe. */
function dictSplit(token) {
  const a = analyse(lex, token);
  const keys = [...new Set(a.map((x) => x.key))];
  if (!keys.length) return new Map();
  const func = a.some((x) => x.prefix === '') ? keys.filter((k) => k.endsWith('|func')) : [];
  const chosen = func.length ? func : keys;
  const sum = chosen.reduce((s, k) => s + weight(k), 0);
  return new Map(chosen.map((k) => [k, weight(k) / sum]));
}

const freq = new Map();
const contrib = new Map();
let fromModel = 0;
let explained = 0;
for (const [token, n] of counts) {
  const m = model.get(token);
  const seen = m ? [...m.values()].reduce((s, x) => s + x, 0) : 0;
  const w = Math.min(1, seen / CONFIDENT);
  const shares = new Map();
  if (m) for (const [k, c] of m) shares.set(k, (shares.get(k) ?? 0) + (w * c) / seen);
  if (w < 1) for (const [k, s] of dictSplit(token)) shares.set(k, (shares.get(k) ?? 0) + (1 - w) * s);
  fromModel += n * w;
  // Each prefix of the token is a word of its own on top of the token's lemma.
  for (const [letter, c] of prefixes.get(token) ?? []) shares.set(`${letter}|func`, (shares.get(`${letter}|func`) ?? 0) + (w * c) / seen);
  for (const [k, s] of shares) {
    if (!k) continue;
    explained += n * s;
    freq.set(k, (freq.get(k) ?? 0) + n * s);
    if (!contrib.has(k)) contrib.set(k, []);
    contrib.get(k).push([token, n * s]);
  }
}

const ranked = [...freq].toSorted((a, b) => b[1] - a[1]);
const top = (k) =>
  contrib
    .get(k)
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([t, s]) => `${t}:${Math.round(s)}`)
    .join(' ');
const sources = (k) => (lex.lemmas.has(k) ? [...lex.lemmas.get(k).sources].join('') : 'd');
const out = ['rank\tkey\tcount\tipm\tsources\ttop'];
ranked.forEach(([key, n], i) => {
  out.push([i + 1, key, Math.round(n), ((n / total) * 1e6).toFixed(2), sources(key), top(key)].join('\t'));
});
writeFileSync(resolve(root, '.cache/lemma-ranking.tsv'), out.join('\n') + '\n');

if (args.detail) {
  ranked.forEach(([key, n], i) => {
    if (key.startsWith(`${args.detail}|`)) console.log(key, 'rank', i + 1, 'count', Math.round(n), '\n  ', top(key));
  });
  process.exit(0);
}
const pct = (x) => `${(100 * x).toFixed(1)} %`;
console.log(`parts: ${parts.length}, forms the model saw: ${model.size}`);
console.log(`tokens: ${total}; decided by the model ${pct(fromModel / total)}, counted for a lemma ${pct(explained / total)}`);
// Occurrences counted: a token with prefixes counts once per prefix too, so this exceeds the tokens.
const counted = ranked.reduce((sum, [, n]) => sum + n, 0);
for (const k of [1000, 3000, 10000]) {
  if (k > ranked.length) break;
  const cover = ranked.slice(0, k).reduce((s, [, n]) => s + n, 0);
  const kinds = {};
  for (const [key] of ranked.slice(0, k))
    kinds[sources(key) === 'd' ? 'dicta-only' : key.split('|')[1]] =
      (kinds[sources(key) === 'd' ? 'dicta-only' : key.split('|')[1]] ?? 0) + 1;
  console.log(
    `top ${k}: ${pct(cover / counted)} of the counted lemmas' occurrences, last ${((ranked[k - 1][1] / total) * 1e6).toFixed(2)} ipm`,
    JSON.stringify(kinds),
  );
}
compareWithMarkin(ranked, loadMarkin(dl));
if (Number(args.new)) {
  console.log(
    'DictaBERT-only lemmas:',
    ranked
      .map(([k], i) => [k, i + 1])
      .filter(([k]) => dictaOnly.has(k) && !lex.lemmas.has(k))
      .slice(0, Number(args.new))
      .map(([k, r]) => `${r}.${k}`)
      .join(' '),
  );
}
