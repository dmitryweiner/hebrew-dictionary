// Times the search's start on the built dictionary, part by part, to decide
// how to speed it up (plans/2026-12-16-search-speed.md): JSON.parse,
// parseDictionary, the words' forms, the forms' keys as the index makes them
// (normalizeInput, meant for typed input) and with nikud stripped only, the
// keys' Map, the transliteration keys, the whole searchIndex and its first
// queries. Also counts the forms whose light key differs from the index's
// (0: the build's data need no input normalization).
//
//   node scripts/probe/search-speed.mjs [--rounds 3]
//
// Node strips the app's types: it runs the app's own src/*.ts. A desktop is
// several times faster than a phone; the plan has both.
// Example: node scripts/probe/search-speed.mjs --rounds 5

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { parseDictionary } from '../../src/dictionary.ts';
import { formsOf } from '../../src/forms.ts';
import { normalizeInput, regularLetters, stripNikud } from '../../src/hebrew.ts';
import { looseTranslit, search, searchIndex } from '../../src/search.ts';

const { values: args } = parseArgs({ options: { rounds: { type: 'string', default: '3' } } });
const text = readFileSync(resolve(import.meta.dirname, '../../src/data/dictionary.json'), 'utf8');
const heavy = (t) => regularLetters(normalizeInput(t));
const light = (t) => regularLetters(stripNikud(t));
const ms = (t0) => Math.round(performance.now() - t0);

for (let round = 0; round < Number(args.rounds); round++) {
  const row = {};
  let t = performance.now();
  const raw = JSON.parse(text);
  row.json = ms(t);
  t = performance.now();
  const { words } = parseDictionary(raw);
  row.parseDictionary = ms(t);
  t = performance.now();
  const forms = words.flatMap((w) => [w.lemma, ...(w.dict ? [w.dict] : []), ...formsOf(w).map((p) => p.form)]);
  row.formsOf = ms(t);
  t = performance.now();
  const keys = forms.map((f) => [...new Set([heavy(f.plain), heavy(f.nikud)])]);
  row.keysInput = ms(t);
  t = performance.now();
  for (const f of forms) new Set([light(f.plain), light(f.nikud)]);
  row.keysLight = ms(t);
  t = performance.now();
  const map = new Map();
  keys.forEach((ks, i) =>
    ks.forEach((k) => {
      const list = map.get(k);
      if (list) list.push(i);
      else map.set(k, [i]);
    }),
  );
  row.map = ms(t);
  t = performance.now();
  for (const f of forms) looseTranslit(f.translit);
  row.translitKeys = ms(t);
  t = performance.now();
  const index = searchIndex(words);
  row.searchIndex = ms(t);
  t = performance.now();
  search(index, 'шалом');
  row.firstCyrillic = ms(t);
  t = performance.now();
  search(index, 'ספרים');
  row.hebrew = ms(t);
  t = performance.now();
  search(index, 'книга');
  row.russian = ms(t);
  if (round === 0) {
    const differ = forms.filter((f) => heavy(f.plain) !== light(f.plain) || heavy(f.nikud) !== light(f.nikud)).length;
    console.log(`${words.length} words, ${forms.length} forms, ${map.size} keys; light keys differ: ${differ}`);
  }
  console.log(
    Object.entries(row)
      .map(([k, v]) => `${k} ${v}`)
      .join(' | '),
  );
}
