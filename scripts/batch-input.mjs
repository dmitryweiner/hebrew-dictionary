// Writes the input of a batch of words for the senses, examples and pictures
// (plan of stage 2, decision 24): the words of data/words.tsv from rank
// --from to --to, each with what the writer needs to know and what to write.
// The rules of the output are in docs/data.md, "The batches";
// scripts/merge-batch.mjs checks and merges it.
//
//   node scripts/batch-input.mjs --from 1 --to 100 [--out .cache/batches/batch-001.txt]
//   node scripts/batch-input.mjs --next 100   # the next 100 words without examples, by rank
//
// A line: rank, id, part of speech, the headword with nikud, gender, root,
// Wiktionary's English glosses, the Russian a verb already has (hebrew-verbs:
// keep it), its picture (hebrew-verbs: keep it), its forms with nikud (a
// verb's tenses, a noun's plural and constructs, a preposition's table) and
// "need:" — what to write
// (senses, examples, emoji, root, sg3ms — a noun's "his …" with nikud where
// Wiktionary has no possessive table, model — a noun's or adjective's where
// neither data/models.tsv nor Wiktionary confirmed by scripts/lib/models.mjs
// gives one; Wiktionary's unconfirmed model comes as "model? …"). When a
// word needs a model, the first line lists the models to choose from, each
// with the dictionary's words of it (decision 32).
// Example: node scripts/batch-input.mjs --from 101 --to 200

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { canonical, fromWiktionary, modelsHead } from './lib/models.mjs';

const root = resolve(import.meta.dirname, '..');
const { values: args } = parseArgs({
  options: {
    from: { type: 'string', default: '1' },
    to: { type: 'string', default: '100' },
    next: { type: 'string' },
    out: { type: 'string' },
  },
});
const examplesDone = new Set(
  existsSync(resolve(root, 'data/examples.tsv'))
    ? readFileSync(resolve(root, 'data/examples.tsv'), 'utf8')
        .split('\n')
        .filter((l) => l && !l.startsWith('#'))
        .map((l) => l.split('\t')[0])
    : [],
);

const json = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);
/** The first column of a data/ table and the second: id → value. */
const table = (file) =>
  new Map(
    existsSync(resolve(root, file))
      ? readFileSync(resolve(root, file), 'utf8')
          .split('\n')
          .filter((l) => l && !l.startsWith('#'))
          .map((l) => l.split('\t'))
      : [],
  );
/** A person's models and roots: a word with a row needs no model; a root of roots.tsv wins over Wiktionary's, as in the build. */
const models = table('data/models.tsv');
const ownRoots = table('data/roots.tsv');
const words = readFileSync(resolve(root, 'data/words.tsv'), 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((l) => l.split('\t'))
  .map(([rank, id, pos, lemma]) => ({ rank: Number(rank), id, pos, lemma }))
  .filter((w) => (args.next ? !examplesDone.has(w.id) : w.rank >= Number(args.from) && w.rank <= Number(args.to)))
  .slice(0, args.next ? Number(args.next) : undefined);
const from = words[0]?.rank ?? Number(args.from);
const out = args.out ?? resolve(root, `.cache/batches/batch-${String(from).padStart(4, '0')}.txt`);
const verbs = new Map(json(resolve(root, 'data/verbs.json'), []).map((v) => [v.id, v]));
const wiktionary = json(resolve(root, 'data/wiktionary.json'), {});
const pictures = json(resolve(root, '../hebrew-verbs/src/data/pictures.json'), {});

/** A verb's forms (infinitive, present, past, future, imperative) or a noun's, an adjective's, a preposition's from Wiktionary. */
function formsOf(v, wk) {
  if (v) {
    const tables = [v.present, v.past, v.future, v.imperative].filter(Boolean);
    const all = [v.infinitive, ...tables.flatMap((t) => Object.values(t))].filter(Boolean).map((f) => f.nikud);
    return [...new Set(all)];
  }
  const own = [wk.pl, wk.dual, wk.cons, wk.plcons, wk.fs, wk.mp, wk.fp, wk.possSg?.['3ms'], wk.possSg?.['1s'], wk.possPl?.['1s']];
  return [...new Set([...own, ...Object.values(wk.table ?? {})].filter(Boolean))];
}

const lines = words.map((w) => {
  const wk = wiktionary[w.id] ?? {};
  const v = verbs.get(w.id);
  const need = [];
  const parts = [`${w.rank}`, w.id, w.pos, v?.lemma?.nikud ?? w.lemma];
  if (wk.gender) parts.push(`gender ${wk.gender}`);
  const own = ownRoots.get(w.id);
  const rootLetters = own ? (own === '-' ? undefined : [...own]) : (v?.root ?? wk.root);
  if (rootLetters) parts.push(`root ${rootLetters.join('')}`);
  else if (!own && ['noun', 'adj'].includes(w.pos)) need.push('root');
  if (wk.en?.length) parts.push(`en: ${wk.en.slice(0, 3).join(' | ')}`);
  // The word's forms with nikud, so the writer need not look them up.
  const forms = formsOf(v, wk);
  if (forms.length) parts.push(`forms: ${forms.join(' ')}`);
  if (v?.ru) parts.push(`ru (keep): ${v.ru.join(', ')}`);
  else need.push('senses');
  need.push('examples');
  const picture = pictures[w.id.replace(/~\d+$/u, '')];
  if (v && picture) parts.push(`picture (keep): ${picture.kind === 'emoji' ? picture.emoji : picture.kind}`);
  else need.push('emoji');
  if (w.pos === 'noun' && !wk.possSg) need.push('sg3ms');
  if (['noun', 'adj'].includes(w.pos) && !models.has(w.id) && !fromWiktionary(wk.pattern, rootLetters, w.lemma)) {
    need.push('model');
    if (canonical(wk.pattern)) parts.push(`model? ${canonical(wk.pattern)} (Wiktionary)`);
  }
  return `${parts.join(' | ')} | need: ${need.join(', ')}`;
});
if (lines.some((l) => /need: .*\bmodel\b/u.test(l)))
  lines.unshift(modelsHead(json(resolve(root, 'src/data/dictionary.json'), { words: [] }).words));

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, lines.join('\n') + '\n');
console.log(`${out}: ${lines.length} words`);
