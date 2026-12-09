// A noun's possessive forms (סִפְרִי … סִפְרֵיהֶן) from a few key forms in
// nikud, the way en.wiktionary's {{he-decl}} builds its tables: the
// singular, its 3rd person masculine possessive (סִפְרוֹ — it shows the stem
// that no rule predicts for a segolate), the construct, the plural and the
// plural construct.
//
//   import { possessives } from './lib/nouns.mjs';
//   possessives({ sg: 'סֵפֶר', sg3ms: 'סִפְרוֹ', cons: 'סֵפֶר', pl: 'סְפָרִים', plcons: 'סִפְרֵי' });
//   // -> { sg: { '1s': 'סִפְרִי', …, '3fp': 'סִפְרָן' }, pl: { '1s': 'סְפָרַי', … } }
//
// Without sg3ms the stem is guessed: a feminine noun's from its construct
// (מַלְכַּת → מַלְכָּתִי), any other noun's from its plural (דְּבָרִים →
// דְּבָרִי), right for most nouns, wrong for segolates (כֶּלֶב → כַּלְבִּי).

const SHEVA = 'ְ';
const PATAH = 'ַ';
const KAMATZ = 'ָ';
const MARKS = /[֑-ׇ]/;
const FINAL = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

export const PERSONS = ['1s', '1p', '2ms', '2fs', '2mp', '2fp', '3ms', '3fs', '3mp', '3fp'];
const SG_SUFFIX = {
  '1s': 'ִי',
  '1p': 'ֵנוּ',
  '2ms': 'ְךָ',
  '2fs': 'ֵךְ',
  '3ms': 'וֹ',
  '3fs': 'ָהּ',
  '3mp': 'ָם',
  '3fp': 'ָן',
};
const HEAVY_SG = { '2mp': 'ְכֶם', '2fp': 'ְכֶן' };
const PL_LIGHT = { '1s': 'ַי', '1p': 'ֵינוּ', '2ms': 'ֶיךָ', '2fs': 'ַיִךְ', '3ms': 'ָיו', '3fs': 'ֶיהָ' };
const PL_HEAVY = { '2mp': 'ֵיכֶם', '2fp': 'ֵיכֶן', '3mp': 'ֵיהֶם', '3fp': 'ֵיהֶן' };

const clean = (s) =>
  s
    .normalize('NFC')
    .replace(/[ֽ־־-]+$/g, '')
    .replace(/ֽ/g, '');
/** The word with its last letter in its non-final shape. */
const unfinal = (s) => s.replace(/([ךםןףץ])([֑-ׇ]*)$/, (_, l, m) => FINAL[l] + m);
/** Removes a suffix given in nikud, or returns null. */
function strip(word, suffix) {
  const w = clean(word).normalize('NFD');
  const s = suffix.normalize('NFD');
  return w.endsWith(s) ? w.slice(0, -s.length).normalize('NFC') : null;
}
/** The letter units of a word: [letter, marks]. */
function units(word) {
  const out = [];
  for (const ch of word.normalize('NFD')) {
    if (MARKS.test(ch)) out[out.length - 1][1] += ch;
    else out.push([ch, '']);
  }
  return out;
}
/** Does the stem end in a closed syllable (סִפְר, כַּלְבּ), so heavy suffixes go on it as is? */
function closedStem(stem) {
  const u = units(stem);
  const pen = u.at(-2);
  return Boolean(pen) && pen[1].includes(SHEVA) && !u.at(-1)[1].replace('ּ', '');
}

/**
 * A dual noun (יָדַיִם) gives its dual as `pl`: its possessives are the dual's.
 * `sg2mp` — an irregular heavy form (יֶדְכֶם), when there is one.
 * @param {{ sg: string, sg3ms?: string, sg2mp?: string, cons?: string, pl?: string, plcons?: string }} k
 * @returns {{ sg?: Record<string, string>, pl?: Record<string, string> }}
 */
export function possessives(k) {
  const out = {};
  const sg = clean(k.sg);
  const cons = clean(k.cons ?? k.sg);
  let stem = k.sg3ms ? strip(k.sg3ms, 'וֹ') : null;
  if (!stem) {
    if (cons.normalize('NFD').replace(/ּ/g, '').endsWith(`${PATAH}ת`) && sg.normalize('NFD').endsWith(`${KAMATZ}ה`)) {
      // מַלְכָּה, cons מַלְכַּת → מַלְכָּת־
      const d = cons.normalize('NFD');
      const i = d.lastIndexOf(PATAH);
      stem = (d.slice(0, i) + KAMATZ + d.slice(i + 1)).normalize('NFC');
    } else if (sg.endsWith('ת')) {
      stem = sg; // חֲנוּת → חֲנוּתִי, תַּרְבּוּת, מַחְבֶּרֶת (wrong: מַחְבַּרְתִּי needs the hint)
    } else if (k.pl && strip(k.pl, 'ִים')) {
      stem = strip(k.pl, 'ִים'); // דְּבָרִים → דְּבָר
    } else stem = unfinal(sg);
  }
  stem = unfinal(stem);
  const heavy = k.sg2mp ? strip(k.sg2mp, 'ְכֶם') : closedStem(stem) ? stem : unfinal(cons);
  out.sg = {};
  for (const p of PERSONS) {
    out.sg[p] = attach(HEAVY_SG[p] ? heavy : stem, HEAVY_SG[p] ?? SG_SUFFIX[p]);
  }
  if (k.pl) {
    const pl = clean(k.pl);
    const masc = strip(pl, 'ִים') ?? strip(pl, 'ַיִם');
    // Without a construct given: the plural's stem as is (חֲתוּלִים → חֲתוּלֵי).
    const plcons = clean(k.plcons ?? (masc ? masc + 'ֵי' : pl));
    // A plural in ־וֹת takes every suffix on its construct: אַרְצוֹת → אַרְצוֹתַי.
    const light = masc ?? plcons;
    const heavyPl = strip(plcons, 'ֵי') ?? plcons;
    out.pl = {};
    for (const p of PERSONS) {
      if (PL_LIGHT[p]) out.pl[p] = (light + PL_LIGHT[p]).normalize('NFC');
      else if (!masc && (p === '3mp' || p === '3fp'))
        out.pl[p] = (plcons + SG_SUFFIX[p]).normalize('NFC'); // כַּלְבוֹתָם
      else out.pl[p] = (heavyPl + PL_HEAVY[p]).normalize('NFC');
    }
  }
  return out;
}

/**
 * Stem + suffix. A suffix that starts with a sheva takes a hataf patah under
 * a guttural (שְׁבוּעֲךָ), and a furtive patah of the stem goes (שָׁבוּעַ).
 */
function attach(stem, suffix) {
  let s = stem.normalize('NFD');
  const last = units(stem).at(-1);
  const guttural = last && 'חעא'.includes(last[0]);
  if (guttural) s = s.replace(/ַ$/, '');
  let suf = suffix.normalize('NFD');
  if (guttural && suf.startsWith(SHEVA)) suf = 'ֲ' + suf.slice(1);
  return (s + suf).normalize('NFC');
}
