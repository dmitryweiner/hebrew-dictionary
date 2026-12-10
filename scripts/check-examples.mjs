// Checks the nikud of the examples against Dicta's nikud model (decision 13)
// in two steps around scripts/vocalize.py: --prepare writes each example's
// plene spelling without nikud (scripts/lib/nikud.mjs) for the model;
// --compare prints the words whose nikud the model reads otherwise — by
// sound (their transliterations differ), not by every mark — for a person
// to look at. The model is no oracle (stage 0: 80–87 % of words agree with
// Wiktionary's examples): a difference is a question, not an error.
//
//   node scripts/check-examples.mjs --prepare [.cache/batches/batch-0001.jsonl]
//   HF_HOME=.cache/hf HF_HUB_OFFLINE=1 .cache/venv/bin/python -I scripts/vocalize.py
//   node scripts/check-examples.mjs --compare
//
// The source is a batch's answer (*.answer.txt or *.jsonl) or, by default,
// data/examples.tsv. Files:
// .cache/examples-check/input.tsv (id, example, plain), output.tsv (the same
// plus the model's nikud).
// Example: node scripts/check-examples.mjs --prepare .cache/batches/batch-0001.jsonl

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { parseAnswer } from './lib/batch-answer.mjs';
import { plene, translit } from './lib/nikud.mjs';

const root = resolve(import.meta.dirname, '..');
const dir = resolve(root, '.cache/examples-check');
const { values: args, positionals } = parseArgs({
  options: { prepare: { type: 'boolean', default: false }, compare: { type: 'boolean', default: false } },
  allowPositionals: true,
});
const WORD = /[א-ת][ְ-ׇא-ת]*/gu;

if (args.prepare) {
  const source = positionals[0] ?? resolve(root, 'data/examples.tsv');
  const examples = source.endsWith('.answer.txt')
    ? parseAnswer(readFileSync(source, 'utf8')).flatMap((x) => (x.examples ?? []).map((e) => [x.id, e.he]))
    : source.endsWith('.jsonl')
      ? readFileSync(source, 'utf8')
          .split('\n')
          .filter(Boolean)
          .flatMap((l) => {
            const x = JSON.parse(l);
            return (x.examples ?? []).map((e) => [x.id, e.he]);
          })
      : readFileSync(source, 'utf8')
          .split('\n')
          .filter((l) => l && !l.startsWith('#'))
          .map((l) => l.split('\t').slice(0, 2));
  mkdirSync(dir, { recursive: true });
  const lines = examples.map(([id, he]) => [id, he, he.replace(WORD, (w) => plene(w))].join('\t'));
  writeFileSync(resolve(dir, 'input.tsv'), lines.join('\n') + '\n');
  console.log(`${resolve(dir, 'input.tsv')}: ${lines.length} examples`);
}

/** Two spellings sound the same when their transliterations do (э and е alike). */
const norm = (s) => translit(s).replace(/э/gu, 'е');

if (args.compare) {
  let words = 0;
  let same = 0;
  const report = [];
  for (const line of readFileSync(resolve(dir, 'output.tsv'), 'utf8').split('\n')) {
    if (!line) continue;
    const [id, gold, , model] = line.split('\t');
    const g = gold.match(WORD) ?? [];
    const m = model.match(WORD) ?? [];
    if (g.length !== m.length) {
      report.push(`${id}: ${gold}\n   model: ${model}`);
      continue;
    }
    const diffs = [];
    g.forEach((w, i) => {
      words++;
      if (norm(w) === norm(m[i])) same++;
      else diffs.push(`${w} (${translit(w)}) ≠ ${m[i]} (${translit(m[i])})`);
    });
    if (diffs.length) report.push(`${id}: ${gold}\n   ${diffs.join('; ')}`);
  }
  console.log(`${same}/${words} words sound the same; examples to look at: ${report.length}`);
  console.log(report.join('\n'));
}
