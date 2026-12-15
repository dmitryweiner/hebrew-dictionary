// Extracts what the dictionary takes from en.wiktionary (kaikki.org extract,
// CC BY-SA) for the words of data/words.tsv into data/wiktionary.json, so
// the build needs neither the network nor .cache/. Per word, by its id: the
// headword with nikud, the Latin transcription with its stress (decision
// 14), gender, pattern (mishkal), root, the English glosses (a reference for
// the translations); a noun's plural, dual, constructs and possessive table;
// an adjective's feminine and plurals; a preposition's or particle's table
// with pronoun endings.
//
// The entry is Wiktionary's of the word's spelling and part of speech whose
// headword is the list's citation form (סֵפֶר, not סַפָּר); else its first.
// None for a word data/forms.tsv marks "wiktionary other": a person found
// that the entry of its spelling is another word (מַפְרֵט for מִפְרָט).
//
//   node scripts/extract-wiktionary.mjs
//
// Reads data/words.tsv, data/forms.tsv and .cache/dl/kaikki-he.jsonl. Writes
// data/wiktionary.json (one word a line) and prints the words without an entry.
// Example: node scripts/extract-wiktionary.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const STRIP = /[֑-ׇ]/gu;
const NIKUD = /[֑-ׇ]/u;
const WRITTEN = 'יִּים'.normalize('NFC');
const FEMININE = 'יּוֹת'.normalize('NFC');
const UNDOTTED = 'יִים'; // ־ִיִים: the yod without its dagesh
const KIND = { noun: 'noun', verb: 'verb', adj: 'adj' };
const FUNC = new Set(['adv', 'prep', 'pron', 'conj', 'intj', 'num', 'particle', 'prefix', 'det', 'article']);
export const PERSONS = ['1s', '1p', '2ms', '2fs', '2mp', '2fp', '3ms', '3fs', '3mp', '3fp'];

/** A form's person from Wiktionary's tags: first-person singular → 1s, … */
function person(tags) {
  const p = tags.includes('first-person') ? '1' : tags.includes('second-person') ? '2' : tags.includes('third-person') ? '3' : '';
  if (!p) return null;
  const pl = tags.includes('plural');
  if (p === '1') return pl ? '1p' : '1s';
  const g = tags.includes('feminine') && !tags.includes('masculine') ? 'f' : 'm';
  return `${p}${g}${pl ? 'p' : 's'}`;
}
const FINAL_LETTER = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const VOWEL = /[\u05B0-\u05BB\u05C7]/u;
/**
 * A form as the app shows it: NFC, no meteg or trailing maqaf. Wiktionary's
 * templates garble a few: a final letter inside the word (דִּמְיוֹןוֹ) turns
 * regular, a vowel written twice (הוֹרֵֵכֶם) once; a letter with two vowels
 * (מְקֻבִָּלים) is no form (undefined); a plain spelling with its nikud
 * (סוסיים<dwv:סוּסַיִם>) is the nikud; a question mark (הָלוֹ?) and a second
 * spelling after a slash go.
 */
const clean = (s) => {
  if (!s) return s;
  // A plain spelling with its nikud after it (סוסיים<dwv:סוּסַיִם>, בינתיים \ בֵּינְתַיִם), a question mark (הָלוֹ?), a second spelling (קוֹלוֹנֶל/קוֹלוֹנֵל), a trailing space (פַּז ) or a bidi mark (הַרְשָׁאָה).
  const letters = s
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu, '')
    .trim()
    .replace(/^.*<dwv:([^>]+)>$/u, '$1')
    .replace(/^.*\\\s*/u, '')
    .replace(/[?!]$/u, '')
    // A plain spelling before its nikud (אלונקה / אֲלֻנְקָה): the nikud.
    .replace(/^[^֑-ׇ/]*\/\s*/u, '')
    .replace(/\/.*$/u, '')
    .trim()
    .normalize('NFD')
    .replace(/\u05BD/gu, '')
    .replace(/[־-]$/u, '')
    .replace(/[ךםןףץ](?=[\u0591-\u05C7]*[א-ת])/gu, (l) => FINAL_LETTER[l])
    .match(/[^\u0591-\u05C7][\u0591-\u05C7]*/gu);
  const fixed = (letters ?? []).map((c) => c[0] + [...new Set(c.slice(1))].join(''));
  if (fixed.some((c) => [...c].filter((m) => VOWEL.test(m)).length > 1)) return undefined;
  return fixed.join('').normalize('NFC');
};

const words = readFileSync(resolve(root, 'data/words.tsv'), 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((l) => l.split('\t'))
  .map(([, id, pos, lemma]) => ({ id, pos, lemma, plain: id.replace(/~\d+$/u, ''), kind: KIND[pos] ?? 'func' }));

/** Ids whose spelling's entry is another word (data/forms.tsv: id, "wiktionary", "other"). */
const other = new Set(
  readFileSync(resolve(root, 'data/forms.tsv'), 'utf8')
    .split('\n')
    .map((l) => l.split('\t'))
    .filter(([, slot, value]) => slot === 'wiktionary' && value === 'other')
    .map(([id]) => id),
);

/** kaikki entries by plain spelling */
const entries = new Map();
for (const line of readFileSync(resolve(root, '.cache/dl/kaikki-he.jsonl'), 'utf8').split('\n')) {
  if (!line) continue;
  const e = JSON.parse(line);
  const head = e.head_templates?.[0];
  if (!head || head.name.endsWith(' form') || e.senses.every((s) => s.form_of)) continue;
  const word = e.word.replace(STRIP, '');
  if (!entries.has(word)) entries.set(word, []);
  entries.get(word).push(e);
}

function extract(e) {
  const a = e.head_templates[0].args ?? {};
  const forms = e.forms ?? [];
  const fitting = (tags, not = []) =>
    forms.filter((f) => NIKUD.test(f.form) && !f.source && tags.every((t) => f.tags?.includes(t)) && !not.some((t) => f.tags?.includes(t)));
  const withNikud = (tags, not = []) => clean(fitting(tags, not)[0]?.form);
  /**
   * An adjective in ־ִי: the written plural ־ִיִּים, where Wiktionary lists the
   * spoken ־ִים first (רְצִינִים, רְצִינִיִּים) or alone (סֶקְסִים: then from
   * its feminine plural, סֶקְסִיּוֹת → סֶקְסִיִּים), or writes its yod without
   * the dagesh (קְרִיטִיִים → קְרִיטִיִּים).
   */
  const writtenPlural = () => {
    const all = fitting(['masculine', 'plural']).map((f) => clean(f.form)?.normalize('NFC'));
    const written = all.find((f) => f?.endsWith(WRITTEN));
    const fp = withNikud(['feminine', 'plural'])?.normalize('NFC');
    const inI = out.nikud?.normalize('NFC').endsWith('\u05B4\u05D9') ?? false;
    const undotted = inI ? all.find((f) => f?.endsWith(UNDOTTED)) : undefined;
    if (!written && undotted) return undotted.slice(0, -UNDOTTED.length) + WRITTEN;
    return written ?? (inI && fp?.endsWith(FEMININE) ? fp.slice(0, -FEMININE.length) + WRITTEN : all[0]);
  };
  // A root's template gives it as ג־ד־ל in one parameter, or letter by letter (he-root: ז, נ, ה).
  const rootArgs = e.etymology_templates?.find((t) => /^he-root(box|-link)?$/u.test(t.name))?.args;
  const rootbox = rootArgs && [rootArgs['1'], rootArgs['2'], rootArgs['3'], rootArgs['4']].filter(Boolean).join('־');
  const out = {
    pos: e.pos,
    nikud: clean([a.wv, a.head, forms.find((f) => f.tags?.includes('canonical'))?.form].find((x) => x && NIKUD.test(x))?.split(/,\s*/u)[0]),
    tr: a.tr?.split(',')[0].trim() || forms.find((f) => f.tags?.includes('romanization'))?.form,
    gender: a.g,
    pattern: a.pat,
    root: rootbox ? rootbox.split(/[־-]/u).filter(Boolean) : undefined,
    en: e.senses
      .filter((s) => s.glosses?.length)
      .slice(0, 4)
      .map((s) => s.glosses.join('; ')),
  };
  if (e.pos === 'noun') {
    Object.assign(out, {
      pl: withNikud(['indefinite', 'plural'], ['possessed-form', 'construct']),
      dual: clean(a.dualdwv ?? a.dual) && NIKUD.test(a.dualdwv ?? a.dual ?? '') ? clean(a.dualdwv ?? a.dual) : undefined,
      cons: withNikud(['construct', 'singular']),
      plcons: withNikud(['construct', 'plural']),
      f: withNikud(['feminine'], ['possessed-form', 'plural']),
    });
    // The table's possessive forms come ten a block: the noun's singular, then its plural (or dual).
    const poss = forms.filter((f) => f.source === 'declension' && f.tags?.includes('possessed-form') && NIKUD.test(f.form));
    if (poss.length >= 10) {
      // A block with a garbled form is left out whole: the build makes its own from the "his …" form.
      const block = (from) => {
        const cleaned = poss.slice(from, from + 10).map((f) => clean(f.form));
        return cleaned.every(Boolean) ? Object.fromEntries(cleaned.map((f, i) => [PERSONS[i], f])) : undefined;
      };
      out.possSg = block(0);
      if (poss.length >= 20) out.possPl = block(10);
    }
  }
  if (e.pos === 'adj') {
    Object.assign(out, {
      fs: withNikud(['feminine'], ['plural']),
      mp: writtenPlural(),
      fp: withNikud(['feminine', 'plural']),
    });
  }
  if (['prep', 'particle'].includes(e.pos)) {
    const table = {};
    for (const f of forms) {
      if (f.source !== 'inflection' || !NIKUD.test(f.form)) continue;
      const p = person(f.tags ?? []);
      if (p && !table[p] && clean(f.form)) table[p] = clean(f.form);
    }
    if (Object.keys(table).length >= 5) out.table = table;
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)));
}

const out = {};
const missing = [];
const nfc = (s) => s.normalize('NFC').replace(/ֽ/gu, '');
for (const w of words) {
  if (other.has(w.id)) continue;
  const fits = (entries.get(w.plain) ?? []).filter((e) => (KIND[e.pos] ?? (FUNC.has(e.pos) ? 'func' : null)) === w.kind);
  const e = fits.find((x) => extract(x).nikud && nfc(extract(x).nikud) === nfc(w.lemma)) ?? fits[0];
  if (e) out[w.id] = extract(e);
  else missing.push(`${w.id}(${w.pos})`);
}
writeFileSync(
  resolve(root, 'data/wiktionary.json'),
  `{\n${Object.entries(out)
    .map(([id, x]) => `${JSON.stringify(id)}: ${JSON.stringify(x)}`)
    .join(',\n')}\n}\n`,
);
const count = (f) => Object.values(out).filter(f).length;
console.log(`data/wiktionary.json: ${Object.keys(out).length} of ${words.length} words`);
console.log(
  `nouns with a plural ${count((x) => x.pl || x.dual)}, construct ${count((x) => x.cons)}, possessive table ${count((x) => x.possSg)}; adjectives with forms ${count((x) => x.fs)}; tables of prepositions ${count((x) => x.table)}; roots ${count((x) => x.root)}; transcriptions ${count((x) => x.tr)}`,
);
console.log(`no entry (${missing.length}): ${missing.join(' ')}`);
