// Hebrew with nikud → plene spelling (the Academy's ktiv male) and Cyrillic
// transliteration as Israelis speak, by rules, for any word: the dictionary's
// nouns, adjectives and their forms have no conjugator's segments to tell a
// vocal sheva or a kamatz katan, so this module guesses them from the nikud
// (a kamatz katan written as U+05C7 is taken as such).
//
//   import { parse, plene, translit } from './lib/nikud.mjs';
//   plene('סִפֵּר');     // -> 'סיפר'
//   translit('כְּלָבִים'); // -> 'клавим'
//
// Transliteration follows hebrew-verbs (decisions 16, 29 there): ח, כ — х,
// ה — a Latin h, ל before a consonant and at the end — ль, е after a
// consonant and э elsewhere, no doubled consonants, a sheva sounded only
// where speech sounds it: the second of two, under the first of two equal
// letters, at the start of a word before a guttural, and after the prefix
// letters ו, ב, כ, ל, מ when they start the word.

const SHEVA = 'ְ';
const HATAF = { 'ֱ': 'e', 'ֲ': 'a', 'ֳ': 'o' };
const VOWEL = {
  'ִ': 'i',
  'ֵ': 'e', // tsere
  'ֶ': 'e', // segol
  'ַ': 'a',
  'ָ': 'a', // kamatz; a kamatz katan is decided later
  'ֹ': 'o',
  'ֺ': 'o',
  'ֻ': 'u',
  'ׇ': 'o', // kamatz katan, when marked
};
const DAGESH = 'ּ';
const SHIN_DOT = 'ׁ';
const SIN_DOT = 'ׂ';
const LETTER = /[א-ת]/;
const GERESH = /['׳]/;

/**
 * A word as units: a letter with its marks.
 * @typedef {{ l: string, dagesh: boolean, dot: '' | 'shin' | 'sin', v: string, mark: string,
 *   geresh: boolean, mater?: boolean, vowelOf?: number }} Unit
 * `v` — '' none, ':' sheva, 'a e i o u' a vowel; `mark` — the vowel's code point.
 * @param {string} word
 * @returns {Unit[]}
 */
export function parse(word) {
  /** @type {Unit[]} */
  const units = [];
  for (const ch of word.normalize('NFD')) {
    if (LETTER.test(ch)) {
      units.push({ l: ch, dagesh: false, dot: '', v: '', mark: '', geresh: false });
      continue;
    }
    const u = units.at(-1);
    if (!u) continue;
    if (ch === DAGESH) u.dagesh = true;
    else if (ch === SHIN_DOT) u.dot = 'shin';
    else if (ch === SIN_DOT) u.dot = 'sin';
    else if (ch === SHEVA) {
      u.v = ':';
      u.mark = ch;
    } else if (HATAF[ch]) {
      u.v = HATAF[ch];
      u.mark = ch;
    } else if (VOWEL[ch]) {
      u.v = VOWEL[ch];
      u.mark = ch;
    } else if (GERESH.test(ch)) u.geresh = true;
  }
  markMatres(units);
  return units;
}

/** Marks the vowel letters: holam male, shuruk, a mater yod, a silent final he or alef. */
function markMatres(units) {
  units.forEach((u, i) => {
    const prev = units[i - 1];
    if (u.l === 'ו' && u.v === 'o' && !u.dagesh && prev && prev.v === '') {
      u.mater = true;
      prev.v = 'o';
      prev.mark = 'ֹ';
      prev.male = true;
    } else if (u.l === 'ו' && u.dagesh && u.v === '' && (!prev || prev.v === '' || prev.v === ':')) {
      // Shuruk; at the start it is the conjunction "u".
      u.mater = true;
      u.v = prev ? '' : 'u';
      u.shuruk = true;
      if (prev) {
        prev.v = 'u';
        prev.mark = 'ֻ';
        prev.male = true;
      } else u.mater = false;
    } else if (
      u.l === 'י' &&
      u.v === '' &&
      !u.dagesh &&
      prev &&
      ['i', 'e'].includes(prev.v) &&
      prev.mark !== 'ֶ' &&
      // Before a holam or shuruk vav the yod is a consonant: אִידִיוֹט — идиот.
      !(units[i + 1]?.l === 'ו' && (units[i + 1].v === 'o' || (units[i + 1].dagesh && units[i + 1].v === '')))
    ) {
      u.mater = true; // hiriq male, tsere yod
      prev.male = true;
      prev.ei = prev.mark === 'ֵ';
    } else if (u.l === 'י' && u.v === '' && prev && prev.mark === 'ֶ' && units[i + 1]) {
      u.mater = true; // segol yod in -ֶיךָ, -ֶיהָ
      prev.male = true;
    } else if ((u.l === 'ה' || u.l === 'א') && u.v === '' && !u.dagesh && i === units.length - 1) {
      u.mater = true;
    } else if (
      u.l === 'א' &&
      u.v === '' &&
      prev &&
      prev.v !== '' &&
      prev.v !== ':' &&
      !(units[i + 1]?.l === 'ו' && (units[i + 1].dagesh || units[i + 1].v === 'o'))
    ) {
      u.mater = true; // a quiescent alef: רֹאשׁ, מָצָאתִי; not before a shuruk or holam: רָאוּ, בָּאוֹת
    } else if (
      u.l === 'י' &&
      u.v === '' &&
      prev?.mark === 'ָ' &&
      units[i + 1]?.l === 'ו' &&
      !units[i + 1].dagesh &&
      i + 1 === units.length - 1
    ) {
      u.mater = true; // -ָיו
    }
  });
}

const isFull = (v) => v !== '' && v !== ':';

/**
 * Kamatz katan only where the nikud marks it (U+05C7, as Wiktionary does):
 * a kamatz before a sheva is as often long (יָדְעָה, כְּתָבְךָ) as short
 * (חָכְמָה), and only the word's stress tells them apart.
 */
function kamatzKatan(units, i) {
  return units[i].mark === 'ׇ';
}

/**
 * Which shevas are sounded in Israeli speech.
 * @param {Unit[]} units
 * @returns {boolean[]}
 */
function soundedShevas(units) {
  const cons = units.map((u, i) => (u.mater ? -1 : i)).filter((i) => i >= 0);
  const out = units.map(() => false);
  cons.forEach((i, k) => {
    const u = units[i];
    if (u.v !== ':') return;
    const next = units[cons[k + 1]];
    if (!next) return; // final sheva
    const prev = units[cons[k - 1]];
    const GUTTURAL = 'אהחע';
    if (k === 0) {
      // A word-initial sheva: sounded before a guttural or the same letter,
      // and on the prefix-like letters י ל מ נ ר (ледабер, медабер, нехдим).
      out[i] = GUTTURAL.includes(next.l) || next.l === u.l || 'ילמנר'.includes(u.l);
      return;
    }
    if (prev?.v === ':' && !out[cons[k - 1]])
      out[i] = true; // the second of two: יִכְתְּבוּ
    else if (next.l === u.l) out[i] = true; // הִנְנִי
  });
  return out;
}

/** Plene spelling without nikud, by the Academy's rules. */
export function plene(word) {
  const units = parse(word);
  const sounded = soundedShevas(units);
  let out = '';
  units.forEach((u, i) => {
    const prev = units[i - 1];
    const next = units[i + 1];
    // After a one-letter prefix (הַיּוֹם, וְיֵשׁ) the letter starts the stem: not doubled.
    // (The article's ה has patah, kamatz or segol; a nifal's הִ is no prefix: הִוָּלֵד — היוולד.)
    const prefixVowel = units[0].l === 'ה' ? units[0].v === 'a' || units[0].v === 'e' : units[0].v !== '';
    const stemStart = i === 1 && 'הובכלמש'.includes(units[0].l) && prefixVowel && (u.dagesh || units[0].v === ':');
    // Consonantal vav and yod inside a word are doubled, unless next to a vowel letter.
    if (stemStart && (u.l === 'ו' || u.l === 'י')) out += u.l;
    else if (u.l === 'ו' && !u.mater && i > 0 && i < units.length - 1 && !u.shuruk) {
      const besideVav = (next?.l === 'ו' && next.mater) || (prev?.l === 'ו' && prev.mater);
      out += besideVav ? 'ו' : 'וו';
    } else if (u.l === 'י' && !u.mater && i > 0 && i < units.length - 1 && (isFull(u.v) || u.dagesh || sounded[i])) {
      // A doubled yod, or one with a sounded sheva, is written double too: סַיְּמִי — סיימי, דַּמְיְנִי — דמייני.
      // Not next to a vowel letter: מִלְיוֹן — מיליון, יׇפְיוֹ — יופיו.
      const besideYod =
        (next?.l === 'י' && next.mater) || (prev?.l === 'י' && prev.mater) || (next?.l === 'ו' && next.mater) || u.mark === 'ִ';
      out += besideYod ? 'י' : 'יי';
    } else out += u.l;
    if (u.mater) return;
    // Vowel letters the nikud does not write.
    if (u.v === 'o' && !u.male && u.l !== 'ו') {
      const silentNext = next && (next.l === 'א' || (next.l === 'ה' && i + 1 === units.length - 1)) && next.v === '';
      if (!silentNext && !(u.mark === 'ָ' && !kamatzKatan(units, i))) out += 'ו';
    } else if (u.mark === 'ָ' && kamatzKatan(units, i)) out += 'ו';
    else if (u.v === 'u' && !u.male && !u.shuruk) out += 'ו';
    // A nifal's הֵ before a kamatz (הֵרָגַע, הֵעָלֵם) is written הי; a hifil's הֵבִין is not.
    else if (i === 0 && u.l === 'ה' && u.mark === 'ֵ' && next?.mark === 'ָ') out += 'י';
    else if (u.mark === 'ִ' && !u.male && next) {
      // A closed syllable takes no yod: מִכְתָּב, and a final letter without a vowel: אִם, עִם.
      const final = i + 1 === units.length - 1 && next.v === '' && !next.mater;
      // A sheva under a doubled letter does not close it for spelling: בִּקְּשׁוּ — ביקשו.
      const closed = final || (next.v === ':' && !next.dagesh && !sounded[i + 1]);
      if (!closed && next.l !== 'י') out += 'י';
    }
  });
  return out;
}

const CONSONANT = {
  א: '',
  ג: 'г',
  ד: 'д',
  ה: 'h',
  ו: 'в',
  ז: 'з',
  ח: 'х',
  ט: 'т',
  י: 'й',
  ל: 'л',
  מ: 'м',
  ם: 'м',
  נ: 'н',
  ן: 'н',
  ס: 'с',
  ע: '',
  צ: 'ц',
  ץ: 'ц',
  ק: 'к',
  ר: 'р',
  ת: 'т',
};
const STOP = { ב: ['б', 'в'], כ: ['к', 'х'], ך: ['к', 'х'], פ: ['п', 'ф'], ף: ['п', 'ф'] };
const GERESH_SOUND = { ג: 'дж', ז: 'ж', צ: 'ч', ץ: 'ч', ת: 'т' };
const CYR = { a: 'а', e: 'е', i: 'и', o: 'о', u: 'у' };
const IOTATED = { a: 'я', e: 'е', i: 'йи', o: 'йо', u: 'ю' };
const AFTER_SOFT = { a: 'я', e: 'е', i: 'и', o: 'о', u: 'ю' }; // ь + vowel: иhье, лиhьот

/** Cyrillic transliteration as spoken. */
export function translit(word) {
  const units = parse(word);
  const sounded = soundedShevas(units);
  let out = '';
  let afterVowel = false; // the last sound written was a vowel (or nothing yet)
  let started = false;
  units.forEach((u, i) => {
    if (u.mater) {
      if (u.l === 'י' && units[i - 1]?.ei) out += 'й';
      return;
    }
    const last = i === units.length - 1;
    // A furtive patah: רוּחַ, מַדּוּעַ — the vowel before the letter.
    const furtive = last && u.mark === 'ַ' && (u.l === 'ח' || u.l === 'ע' || (u.l === 'ה' && u.dagesh));
    let v = u.v === ':' ? (sounded[i] ? 'e' : '') : u.v;
    if (u.mark === 'ָ' && kamatzKatan(units, i)) v = 'o';
    if (furtive) {
      out += 'а';
      v = '';
    }
    let c;
    if (u.geresh && GERESH_SOUND[u.l]) c = GERESH_SOUND[u.l];
    else if (STOP[u.l]) c = STOP[u.l][u.dagesh ? 0 : 1];
    else if (u.l === 'ש') c = u.dot === 'sin' ? 'с' : 'ш';
    else c = CONSONANT[u.l] ?? '';
    if (u.l === 'ה' && last && !u.dagesh && !furtive) c = '';
    if (u.l === 'י' && v) {
      // A consonantal yod before a vowel: я, е, йо, ю, йи.
      // A word-initial יִ is just и: יִהְיֶה — иhье.
      if (!started && v === 'i') out += 'и';
      // After и the yod of йо is heard in the и: אִידִיוֹט — идиот.
      else if (afterVowel && out.endsWith('и') && v === 'o') out += 'о';
      else out += afterVowel || !started ? IOTATED[v] : 'ь' + AFTER_SOFT[v];
      afterVowel = true;
      started = true;
      return;
    }
    if (u.l === 'ל' && !v) c = 'ль';
    out += c;
    if (c) afterVowel = false;
    if (v) {
      // е after a consonant, э after a silent letter or a vowel: шоэль, леэхоль.
      out += v === 'e' && c === '' ? 'э' : CYR[v];
      afterVowel = true;
    }
    if (c || v) started = true;
  });
  return out.replace(/ьь/g, 'ь');
}

const STRESS = '́';
const CYRILLIC_VOWEL = /[аеэиоуяю]/gu;

/**
 * Puts the stress of Wiktionary's Latin transcription (kélev, bvakashá,
 * ulái) on the app's Cyrillic of the same word (decision 14): ке́лев,
 * бевакаша́, ула́й. The letters stay the rules' — Wiktionary drops a vocal
 * sheva (mkhonít) that Russian textbooks keep (мехони́т) — so the stressed
 * vowel is counted from the word's end, where the two agree. A glide i
 * (ai, ei, oi) is no vowel. Unchanged when the transcription has no stress,
 * the word has one vowel, or the counts cannot meet. A batch's Cyrillic
 * with its stress (ципо́р, where Wiktionary has none) is counted the same way.
 * @param {string} tr Wiktionary's transcription, or a writer's stressed Cyrillic
 * @param {string} cyrillic the word's transliteration by the rules
 */
export function stressFrom(tr, cyrillic) {
  const first = tr.split(',')[0].trim().toLowerCase();
  if (first.includes(' ') || first.includes('-')) return cyrillic;
  const vowels = [];
  // A writer's Cyrillic in NFC: in NFD its й would be an и and a breve.
  const own = /[а-яё]/u.test(first) ? first.normalize('NFC') : '';
  for (const m of own.matchAll(/[аеёэиоуыяю]/gu)) vowels.push(own[m.index + 1] === STRESS);
  const latin = own ? '' : first.normalize('NFD');
  for (let i = 0; i < latin.length; i++) {
    const ch = latin[i];
    if (!'aeiou'.includes(ch)) continue;
    const glide = ch === 'i' && i > 0 && 'aeou'.includes(latin[i - 1]) && !'aeiou'.includes(latin[i + 1] ?? '') && latin[i + 1] !== '́';
    if (!glide) vowels.push(latin[i + 1] === '́');
  }
  const fromEnd = vowels.length - 1 - vowels.lastIndexOf(true);
  const cyr = [...cyrillic.matchAll(CYRILLIC_VOWEL)];
  if (!vowels.includes(true) || cyr.length < 2 || fromEnd >= cyr.length) return cyrillic;
  const at = cyr[cyr.length - 1 - fromEnd].index + 1;
  return cyrillic.slice(0, at) + STRESS + cyrillic.slice(at);
}
