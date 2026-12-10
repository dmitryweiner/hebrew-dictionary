// A word's model (plans/2026-12-10-models.md, decision 28) checked against
// the word, and Wiktionary's spelling of a model as the list writes it
// (src/models.ts).
//
// strict(): the root put into the pattern must give the word, letter by
// letter and vowel by vowel (a doubling dagesh, a shin's dot and the vowel
// letters aside: גָּדֹל and גָּדוֹל alike). It decides only where every root
// letter is strong: a guttural, ר or a weak letter (א ה ח ע ר ו י נ), a
// doubled or a four-letter root change the vowels in ways a person judges
// (מַעֲבָר is מִקְטָל, מָקוֹם is no מַקְטָל), so it returns null there. A
// suffix model is checked by the word's end.
//
//   import { canonical, strict } from './lib/models.mjs';
//   strict('מִקְטָל', ['ש', 'פ', 'ט'], 'מִשְׁפָּט'); // -> true
//   strict('מִקְטָל', ['ע', 'ב', 'ר'], 'מַעֲבָר'); // -> null
//   canonical('קָטֹל'); // -> 'קָטוֹל'

import { MODELS } from '../../src/models.ts';
import { parse } from './nikud.mjs';

const FINAL = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
/** Root letters whose vowels or doubling change: gutturals, ר and the weak letters. */
const WEAK = 'אהחעריונ';
/** A pattern's placeholders: the root's first, second and third letter. */
const PLACE = { ק: 0, ט: 1, ל: 2 };
const KAMATZ_KATAN = 'ׇ';
const KAMATZ = 'ָ';

/** The consonants with their vowels, the vowel letters folded in; no dagesh, no shin's dot, no final sheva. */
function skeleton(units) {
  const cons = units.filter((u) => !u.mater);
  return cons.map((u, i) => {
    const vowel = u.mark === KAMATZ_KATAN ? KAMATZ : i === cons.length - 1 && u.v === ':' ? '' : u.mark;
    return (FINAL[u.l] ?? u.l) + vowel;
  });
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Whether the word is its root in the pattern: true or false where the
 * root's letters are all strong, else null — a person decides.
 * @param {string} pattern a model of src/models.ts
 * @param {string[] | undefined} root plain letters
 * @param {string} word with nikud
 * @returns {boolean | null}
 */
export function strict(pattern, root, word) {
  const w = skeleton(parse(word.normalize('NFC')));
  if (pattern.startsWith('־')) {
    // The suffix after any letter: ־ִי is a hiriq on the word's last consonant and a yod.
    const s = skeleton(parse(`ק${pattern.slice(1)}`));
    const end = w.slice(-s.length);
    return end.length === s.length && end[0].slice(1) === s[0].slice(1) && same(end.slice(1), s.slice(1));
  }
  if (!root || root.length !== 3 || root[1] === root[2] || root.some((l) => WEAK.includes(l))) return null;
  const filled = parse(pattern);
  for (const u of filled) if (u.l in PLACE) u.l = root[PLACE[u.l]];
  return same(skeleton(filled), w);
}

const KEYS = new Map(MODELS.map((m) => [skeleton(parse(m.pattern)).join(''), m.pattern]));

/** Wiktionary's pattern (קָטֹל) as the list writes it (קָטוֹל); undefined for one not in the list. */
export function canonical(pattern) {
  return pattern ? KEYS.get(skeleton(parse(pattern.normalize('NFC'))).join('')) : undefined;
}
