// Checks scripts/lib/nikud.mjs (nikud → plene spelling, nikud → Cyrillic)
// against what is known to be right: the 2000 verbs of hebrew-verbs (every
// form's plain spelling and transliteration were checked there), the plain
// page titles en.wiktionary links its forms to, Hspell's spellings, and
// Wiktionary's Latin transliteration of headwords (converted to Cyrillic,
// stress dropped).
//
//   node scripts/probe/nikud-rules.mjs [--verbs ../hebrew-verbs/src/data/verbs.json] [--show 30]
//
// Prints the share of matches per check and the first --show misses of each.
// Example: node scripts/probe/nikud-rules.mjs --show 50

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { plene, translit } from '../lib/nikud.mjs';

const root = resolve(import.meta.dirname, '../..');
const dl = resolve(root, '.cache/dl');
const { values: args } = parseArgs({
  options: {
    verbs: { type: 'string', default: resolve(root, '../hebrew-verbs/src/data/verbs.json') },
    show: { type: 'string', default: '30' },
  },
});
const SHOW = Number(args.show);
const NIKUD = /[֑-ׇ]/;

function report(name, pairs, fn, eq = (a, b) => a === b) {
  const misses = [];
  let ok = 0;
  for (const [input, expected] of pairs) {
    const got = fn(input);
    if ([].concat(expected).some((e) => eq(got, e))) ok++;
    else misses.push(`${input} → ${got} (${[].concat(expected).join('/')})`);
  }
  console.log(`\n${name}: ${ok}/${pairs.length} = ${((100 * ok) / pairs.length).toFixed(1)} %`);
  console.log(misses.slice(0, SHOW).join('\n'));
}

// 1. hebrew-verbs: every form.
const verbs = JSON.parse(readFileSync(args.verbs, 'utf8'));
const verbForms = [];
for (const v of verbs) {
  for (const part of [v.lemma, v.infinitive, v.present, v.past, v.future, v.futureLiterary]) {
    if (!part) continue;
    for (const f of 'nikud' in part ? [part] : Object.values(part)) verbForms.push(f);
  }
}
report(
  'verbs: plene',
  verbForms.map((f) => [f.nikud, [f.plain, ...(f.variants ?? [])]]),
  plene,
);
report(
  'verbs: translit',
  verbForms.map((f) => [f.nikud, f.translit]),
  translit,
);

// 2. Wiktionary: nikud forms and the plain titles they link to; Hspell's spellings.
const hspell = new Set();
for (const file of ['wolig-forms.txt', 'woo-forms.txt']) {
  for (const line of readFileSync(resolve(dl, file), 'utf8').split('\n')) {
    if (!line.startsWith('#') && line.trim()) hspell.add(line.split(' ')[0].replace(/\+$/, '').replace(/^L/, 'ל'));
  }
}
const links = [];
const heads = [];
for (const line of readFileSync(resolve(dl, 'kaikki-he.jsonl'), 'utf8').split('\n')) {
  if (!line) continue;
  const e = JSON.parse(line);
  if (!['noun', 'adj'].includes(e.pos)) continue;
  for (const f of e.forms ?? []) {
    for (const [nikud, title] of f.links ?? []) {
      const plain = title.replace(/#.*/, '');
      if (NIKUD.test(nikud) && !/[ ־-]/.test(plain)) links.push([nikud.replace(/־$/, ''), plain]);
    }
  }
  const a = e.head_templates?.[0]?.args ?? {};
  if (a.wv && a.tr && NIKUD.test(a.wv)) heads.push([a.wv, a.tr.split(',')[0].trim()]);
}
report('Wiktionary (nouns, adjectives): plene = the linked title', links, plene);
const inHspell = links.filter(([, plain]) => hspell.has(plain));
report('… of them, titles Hspell knows', inHspell, plene);
// The target is the Academy's spelling, which Hspell keeps and Wiktionary's
// titles not always (מלה for מילה): is our spelling a word Hspell knows?
report(
  '… of them, our spelling is a word Hspell knows',
  inHspell.map(([nikud]) => [nikud, true]),
  (nikud) => hspell.has(plene(nikud)),
);

// 3. Wiktionary's Latin transliteration of headwords, roughly in Cyrillic.
function latinToCyr(tr) {
  let s = tr
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['ʼʻ]/g, '');
  const map = [
    ['kh', 'х'],
    ['sh', 'ш'],
    ['ts', 'ц'],
    ['tz', 'ц'],
    ['ch', 'ч'],
    ['zh', 'ж'],
    ['j', 'дж'],
    ['ya', 'я'],
    ['ye', 'е'],
    ['yo', 'йо'],
    ['yu', 'ю'],
    ['yi', 'йи'],
    ['y', 'й'],
    ['a', 'а'],
    ['b', 'б'],
    ['v', 'в'],
    ['g', 'г'],
    ['d', 'д'],
    ['e', 'е'],
    ['z', 'з'],
    ['i', 'и'],
    ['k', 'к'],
    ['l', 'л'],
    ['m', 'м'],
    ['n', 'н'],
    ['o', 'о'],
    ['p', 'п'],
    ['r', 'р'],
    ['s', 'с'],
    ['t', 'т'],
    ['u', 'у'],
    ['f', 'ф'],
    ['h', 'h'],
    ['w', 'в'],
  ];
  let out = '';
  while (s) {
    const m = map.find(([lat]) => s.startsWith(lat));
    if (m) {
      out += m[1];
      s = s.slice(m[0].length);
    } else s = s.slice(1);
  }
  return out;
}
const norm = (s) => s.replace(/э/g, 'е').replace(/ь/g, '').replace(/йе/g, 'е');
report(
  'Wiktionary headwords: translit ≈ tr (э=е, no ь)',
  heads.map(([wv, tr]) => [wv, latinToCyr(tr)]),
  translit,
  (a, b) => norm(a) === norm(b),
);
