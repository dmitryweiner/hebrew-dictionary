// Checks scripts/lib/nouns.mjs against en.wiktionary's possessive tables
// (kaikki.org extract): for every noun with a {{he-decl}} table, builds the
// 20 possessive forms from the key forms and compares them, form by form.
// Twice: with the 3rd person possessive as a hint (what Wiktionary's own
// template gets) and without it (only the forms its headword line gives).
//
//   node scripts/probe/noun-forms.mjs [--show 20] [--lemmas]
//
// --lemmas: only the nouns of our top 10000 (.cache/lemma-ranking.tsv).
// Example: node scripts/probe/noun-forms.mjs --show 40

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { PERSONS, possessives } from '../lib/nouns.mjs';

const root = resolve(import.meta.dirname, '../..');
const { values: args } = parseArgs({
  options: { show: { type: 'string', default: '20' }, lemmas: { type: 'boolean', default: false } },
});
const NIKUD = /[֑-ׇ]/;
const norm = (s) => s.normalize('NFC').replace(/[ֽ־]/g, '');
const noLene = (s) => norm(s).replace(/([בגדכפת])ּ/g, '$1');

const top = new Set(
  readFileSync(resolve(root, '.cache/lemma-ranking.tsv'), 'utf8')
    .split('\n')
    .slice(1, 10001)
    .map((l) => l.split('\t')[1])
    .filter((k) => k?.endsWith('|noun'))
    .map((k) => k.split('|')[0]),
);

const nouns = [];
for (const line of readFileSync(resolve(root, '.cache/dl/kaikki-he.jsonl'), 'utf8').split('\n')) {
  if (!line) continue;
  const e = JSON.parse(line);
  if (e.pos !== 'noun' || !e.inflection_templates?.some((t) => t.name === 'he-decl')) continue;
  if (args.lemmas && !top.has(e.word)) continue;
  const a = e.head_templates?.[0]?.args ?? {};
  if (!a.wv) continue;
  // The table's forms, ten per block: the noun's singular, then its plural.
  const poss = (e.forms ?? []).filter((f) => f.tags?.includes('possessed-form') && NIKUD.test(f.form)).map((f) => f.form);
  if (poss.length < 10) continue;
  const table = { sg: poss.slice(0, 10), pl: poss.length >= 20 ? poss.slice(10, 20) : null };
  const order = ['1s', '1p', '2ms', '2fs', '2mp', '2fp', '3ms', '3fs', '3mp', '3fp'];
  const want = {
    sg: Object.fromEntries(order.map((p, i) => [p, table.sg[i]])),
    pl: table.pl && Object.fromEntries(order.map((p, i) => [p, table.pl[i]])),
  };
  // A dual noun's table is the dual's (יָדַי), not the plural's (יָדוֹתַי).
  const dual = a.dualdwv ?? a.dual;
  const pl = dual && NIKUD.test(dual) ? dual : a.pl;
  nouns.push({
    word: a.wv,
    keys: {
      sg: a.wv,
      cons: a.cons,
      pl: pl && NIKUD.test(pl) ? pl : undefined,
      plcons: pl === a.pl ? a.plcons : a.dualcons,
    },
    want,
  });
}

function run(name, withHint) {
  const stats = { forms: 0, exact: 0, lene: 0, nounsAll: 0, nouns: 0, first: 0 };
  const misses = [];
  for (const n of nouns) {
    const got = possessives({ ...n.keys, sg3ms: withHint ? n.want.sg['3ms'] : undefined });
    let all = true;
    for (const num of ['sg', 'pl']) {
      if (!n.want[num] || !got[num]) continue;
      for (const p of PERSONS) {
        if (withHint && num === 'sg' && p === '3ms') continue;
        stats.forms++;
        const w = n.want[num][p];
        const g = got[num][p];
        if (norm(g) === norm(w)) stats.exact++;
        if (noLene(g) === noLene(w)) stats.lene++;
        else {
          all = false;
          if (misses.length < Number(args.show)) misses.push(`${n.word} ${num}.${p}: ${g} (${w})`);
        }
      }
    }
    stats.nouns++;
    if (all) stats.nounsAll++;
    if (noLene(got.sg['1s']) === noLene(n.want.sg['1s'])) stats.first++;
  }
  const pct = (a, b) => `${((100 * a) / b).toFixed(1)} %`;
  console.log(`\n${name}: ${stats.nouns} nouns, ${stats.forms} forms`);
  console.log(`  forms exact ${pct(stats.exact, stats.forms)}, ignoring dagesh lene ${pct(stats.lene, stats.forms)}`);
  console.log(`  nouns with every form right ${pct(stats.nounsAll, stats.nouns)}; "my …" right ${pct(stats.first, stats.nouns)}`);
  console.log(misses.map((m) => `  ${m}`).join('\n'));
}
run('with the 3ms hint', true);
run('without a hint', false);
