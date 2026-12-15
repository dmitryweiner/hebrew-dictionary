// The dictionary's search (plan, section 3; decisions 33–35, 74–75): one
// field, the kind of query told by its letters. Hebrew is found by any
// form's letters, without nikud and with final letters as regular ones:
// first the words with that very form, then the same after the prefixes
// ו ש/כש מ ל ב כ ה, then the words of that root, then the forms that start
// with it — each by frequency. A root spelled with separators (כ־ת־ב, כ.ת.ב)
// finds its words only. Cyrillic is Russian and a transliteration at once:
// a translation that is the query, then a headword or form that sounds so,
// then the translations that start with it or have a word that does, then
// the transliterations that start with it.

import type { Form, Word } from './dictionary.ts';
import { formsOf, placeLabel, type Placed } from './forms.ts';
import { normalizeInput, regularLetters, stripNikud } from './hebrew.ts';

export interface Found {
  word: Word;
  /** The prefixes the query was found after (ב of בבית), or ''. */
  prefix: string;
  /** The forms, but the headword, that the query is. */
  hits: Placed[];
}

interface Entry {
  word: Word;
  /** null: the headword itself. */
  hit: Placed | null;
  /** How close the match is: 0 the headword, 1 a form's plene spelling, 2 a form without its nikud only. */
  level: number;
}

export interface SearchIndex {
  /** By rank. */
  words: readonly Word[];
  /** Every form's spellings (plene and without nikud) as compared → its words. */
  forms: Map<string, Entry[]>;
  roots: Map<string, Word[]>;
  /** Each word's translations, as compared. */
  ru: Map<Word, string[]>;
  /** Every form's transliteration as compared (`looseTranslit`) → its words; built at the first Cyrillic query. */
  translit: () => Map<string, Entry[]>;
}

const HEBREW = /[א-ת]/u;
const CYRILLIC = /[а-яё]/iu;
/** Root letters with separators: maqaf, a dot, a hyphen or a space. */
const ROOT = /^[א-ת](?:[־.\-\s]+[א-ת])+$/u;
/** ו, then ש or כש, then one of מ ל ב כ, then the article: what may stand before a word. */
const PREFIXES = /^ו?(?:ש|כש)?[מלבכ]?ה?$/u;
const MIN_REST = 2;

const lettersOf = (text: string) => regularLetters(normalizeInput(text));
const russian = (text: string) => text.toLowerCase().replaceAll('ё', 'е').trim().replace(/\s+/gu, ' ');
/** A form's spellings as compared: the plene one first, then the one without nikud where it differs (כתוב, כתב). */
const spellings = (form: Form) => [...new Set([form.plain, stripNikud(form.nikud)].map(lettersOf))];
const byRank = (a: { word: Word }, b: { word: Word }) => a.word.rank - b.word.rank;

/**
 * A transliteration as compared, the app's (лиhьо́т) and a learner's
 * (лихиот, лихьот): no stress, case, ь, ъ, й, hyphen or space; ё and э as е,
 * the Latin h of ה as х, a doubled letter once.
 */
export function looseTranslit(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u0301ьъй\-\s]/gu, '')
    .replace(/[ёэ]/gu, 'е')
    .replaceAll('h', 'х')
    .replace(/(.)\1+/gu, '$1');
}

function add<T>(map: Map<string, T[]>, key: string, value: T) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

export function searchIndex(words: readonly Word[]): SearchIndex {
  const sorted = words.toSorted((a, b) => a.rank - b.rank);
  const forms = new Map<string, Entry[]>();
  const roots = new Map<string, Word[]>();
  const addForm = (word: Word, placed: Placed) => {
    const headword = placed.form.nikud === word.lemma.nikud;
    spellings(placed.form).forEach((key, i) =>
      add(forms, key, { word, hit: headword ? null : placed, level: headword ? 0 : i === 0 ? 1 : 2 }),
    );
  };
  for (const word of sorted) {
    for (const key of spellings(word.lemma)) add(forms, key, { word, hit: null, level: 0 });
    if (word.dict) addForm(word, { place: { table: 'past', slot: '3ms' }, form: word.dict });
    for (const placed of formsOf(word)) addForm(word, placed);
    if (word.root) add(roots, word.root.join(''), word);
  }
  const ru = new Map(sorted.map((w) => [w, w.senses.flatMap((s) => s.ru.map(russian))]));
  let translit: Map<string, Entry[]> | undefined;
  return { words: sorted, forms, roots, ru, translit: () => (translit ??= translitIndex(sorted)) };
}

/** The words by their forms' transliterations: the headword's, then the others' (its past 3ms too). */
function translitIndex(words: readonly Word[]): Map<string, Entry[]> {
  const map = new Map<string, Entry[]>();
  for (const word of words) {
    add(map, looseTranslit(word.lemma.translit), { word, hit: null, level: 0 });
    const others: Placed[] = [
      ...(word.dict ? [{ place: { table: 'past' as const, slot: '3ms' }, form: word.dict }] : []),
      ...formsOf(word),
    ];
    for (const placed of others)
      if (placed.form.nikud !== word.lemma.nikud) add(map, looseTranslit(placed.form.translit), { word, hit: placed, level: 1 });
  }
  return map;
}

/**
 * The words of the entries, each once: the closest matches first, then by
 * rank; with the hits of its closest level (a form's plene spelling hides
 * another form that only its letters without nikud match).
 */
function collect(entries: Iterable<Entry>, prefix = ''): Found[] {
  const found = new Map<Word, { level: number; hits: Placed[] }>();
  for (const { word, hit, level } of entries) {
    const best = found.get(word);
    if (best && best.level < level) continue;
    const hits = best && best.level === level ? best.hits : [];
    if (hit && !hits.some((h) => h.place.table === hit.place.table && h.place.slot === hit.place.slot)) hits.push(hit);
    found.set(word, { level, hits });
  }
  return [...found].toSorted(([a, x], [b, y]) => x.level - y.level || a.rank - b.rank).map(([word, { hits }]) => ({ word, prefix, hits }));
}

/** Each word once, where it first comes. */
function once(found: Found[]): Found[] {
  const seen = new Set<Word>();
  return found.filter((f) => !seen.has(f.word) && Boolean(seen.add(f.word)));
}

function searchHebrew(index: SearchIndex, query: string): Found[] {
  const exact = collect(index.forms.get(query) ?? []);
  const prefixed: Found[] = [];
  for (let i = 1; i <= query.length - MIN_REST; i++) {
    const prefix = query.slice(0, i);
    if (!PREFIXES.test(prefix)) break;
    prefixed.push(...collect(index.forms.get(query.slice(i)) ?? [], prefix));
  }
  const byRoot = (index.roots.get(query) ?? []).map((word) => ({ word, prefix: '', hits: [] }));
  const starting: Entry[] = [];
  for (const [key, entries] of index.forms)
    if (key !== query && key.startsWith(query)) for (const { word } of entries) starting.push({ word, hit: null, level: 0 });
  return once([...exact, ...prefixed.toSorted(byRank), ...byRoot, ...collect(starting)]);
}

/** 0: a translation is the query, 1: starts with it, 2: a word inside starts with it; undefined: no match. */
function ruLevel(translations: readonly string[], query: string): number | undefined {
  let best: number | undefined;
  for (const t of translations) {
    let level: number | undefined;
    if (t === query) level = 0;
    else if (t.startsWith(query)) level = 1;
    else
      for (let i = t.indexOf(query); i > 0; i = t.indexOf(query, i + 1))
        if (/[\s(-]/u.test(t[i - 1] ?? '')) {
          level = 2;
          break;
        }
    if (level !== undefined && (best === undefined || level < best)) best = level;
  }
  return best;
}

/** The words whose translation is the query (0), starts with it (1) or has a word that does (2), by level and rank. */
function searchRussian(index: SearchIndex, query: string): { word: Word; level: number }[] {
  const levels: { word: Word; level: number }[] = [];
  for (const word of index.words) {
    const level = ruLevel(index.ru.get(word) ?? [], query);
    if (level !== undefined) levels.push({ word, level });
  }
  return levels.toSorted((a, b) => a.level - b.level || byRank(a, b));
}

/** Words found by themselves: no prefix, no form. */
const plain = (list: readonly { word: Word }[]): Found[] => list.map(({ word }) => ({ word, prefix: '', hits: [] }));

/** Cyrillic: a translation that is the query, a form that sounds so, the translations that start so, the forms that start so. */
function searchCyrillic(index: SearchIndex, query: string): Found[] {
  const ru = searchRussian(index, russian(query));
  const key = looseTranslit(query);
  const translit = index.translit();
  const sounding = key === '' ? [] : collect(translit.get(key) ?? []);
  const starting: Entry[] = [];
  if (key !== '')
    for (const [other, entries] of translit)
      if (other !== key && other.startsWith(key)) for (const { word } of entries) starting.push({ word, hit: null, level: 0 });
  return once([...plain(ru.filter((r) => r.level === 0)), ...sounding, ...plain(ru.filter((r) => r.level > 0)), ...collect(starting)]);
}

/** The words the query finds, best first; an empty query finds nothing. */
export function search(index: SearchIndex, query: string): Found[] {
  const q = query.trim();
  if (ROOT.test(normalizeInput(q))) {
    const letters = lettersOf(q).replace(/[^א-ת]/gu, '');
    return (index.roots.get(letters) ?? []).map((word) => ({ word, prefix: '', hits: [] }));
  }
  if (HEBREW.test(q)) return searchHebrew(index, lettersOf(q));
  if (CYRILLIC.test(q)) return searchCyrillic(index, q);
  return [];
}

/** A word's hits as shown: each form once, with all its places ("תִּכְתֹּב · буд., ты (м.), она"). */
export function describeHits(hits: readonly Placed[]): { form: Form; label: string }[] {
  const groups: { form: Form; places: Placed['place'][] }[] = [];
  for (const { form, place } of hits) {
    const same = groups.find((g) => g.form.nikud === form.nikud);
    if (same) same.places.push(place);
    else groups.push({ form, places: [place] });
  }
  return groups.map(({ form, places }) => ({ form, label: placeLabel(places) }));
}
