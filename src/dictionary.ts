// The dictionary's data (src/data/dictionary.json, built by
// scripts/build-dictionary.mjs) and its shape check, so the app reads the
// downloaded file without casts. Plan, section 2.3; the forms by part of
// speech — section 2.4.

import { isModel } from './models.ts';

export const POS = ['noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'num', 'intj', 'particle', 'prefix'] as const;
export type Pos = (typeof POS)[number];
export const BINYANIM = ['paal', 'nifal', 'piel', 'pual', 'hifil', 'hufal', 'hitpael'] as const;
export type Binyan = (typeof BINYANIM)[number];
export const GENDERS = ['m', 'f', 'mf'] as const;
export type Gender = (typeof GENDERS)[number];

export interface Form {
  /** Classical nikud: דִּבֵּר. */
  nikud: string;
  /** The Academy's plene spelling: דיבר. */
  plain: string;
  /** Cyrillic as spoken; the headword's carries its stress (ке́лев, decision 14). */
  translit: string;
}
/** Forms by their slot: a person (1s … 3fp), a tense's slot (ms, 3ms…). */
export type FormTable = Partial<Record<string, Form>>;

export interface VerbForms {
  kind: 'verb';
  infinitive?: Form;
  present?: FormTable;
  past?: FormTable;
  future?: FormTable;
  futureLiterary?: FormTable;
  imperative?: FormTable;
}
export interface NounForms {
  kind: 'noun';
  pl?: Form;
  dual?: Form;
  cons?: Form;
  plcons?: Form;
  /** "my book … their book": 1s … 3fp. */
  possSg?: FormTable;
  /** "my books … their books" (the dual's where the noun has one). */
  possPl?: FormTable;
}
export interface AdjForms {
  kind: 'adj';
  fs?: Form;
  mp?: Form;
  fp?: Form;
}
/** A preposition's or particle's forms with pronoun endings: לִי, לְךָ… */
export interface TableForms {
  kind: 'table';
  persons: FormTable;
}
export type Forms = VerbForms | NounForms | AdjForms | TableForms;

export interface Sense {
  /** Up to three Russian words, the main one first (decision 22). */
  ru: string[];
  /** A register label or a clarification: разг., груб., «о времени». */
  note?: string;
}
export interface Example {
  /** With nikud. */
  he: string;
  ru: string;
}

export interface Word {
  /** Stable: the cards and statistics are kept by it. */
  id: string;
  /** 1 is the most frequent. */
  rank: number;
  pos: Pos;
  /** The headword: a verb's infinitive (decision 20), else the citation form. */
  lemma: Form;
  /** A verb's past 3ms, the dictionaries' form, shown small next to its infinitive. */
  dict?: Form;
  gender?: Gender;
  root?: string[];
  binyan?: Binyan;
  /** A noun's or adjective's model, a pattern of src/models.ts (מִקְטָל, ־ִי); a verb's is its binyan. */
  model?: string;
  forms?: Forms;
  /** The picture: up to three emoji (decision 37); none for an abstract or a function word. */
  emoji?: string;
  senses: Sense[];
  examples: Example[];
}

export interface Dictionary {
  version: string;
  words: Word[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v !== '';
const oneOf =
  <T extends string>(values: readonly T[]) =>
  (v: unknown): v is T =>
    values.some((x) => x === v);
const isPos = oneOf(POS);
const isBinyan = oneOf(BINYANIM);
const isGender = oneOf(GENDERS);
const FORM_KINDS = ['verb', 'noun', 'adj', 'table'] as const;
const isFormKind = oneOf(FORM_KINDS);

function form(v: unknown, where: string): Form {
  if (isRecord(v) && isText(v.nikud) && isText(v.plain) && isText(v.translit))
    return { nikud: v.nikud, plain: v.plain, translit: v.translit };
  throw new Error(`${where}: not a form`);
}

function table(v: unknown, where: string): FormTable {
  if (!isRecord(v)) throw new Error(`${where}: not a table`);
  return Object.fromEntries(Object.entries(v).map(([slot, x]) => [slot, form(x, `${where}.${slot}`)]));
}

/** The forms: every field but `kind` is a form or a table of forms. */
function forms(v: unknown, where: string): Forms {
  if (!isRecord(v) || !isFormKind(v.kind)) throw new Error(`${where}: unknown forms`);
  const one = (key: string) => (v[key] === undefined ? {} : { [key]: form(v[key], `${where}.${key}`) });
  const many = (key: string) => {
    const x = v[key];
    return x === undefined ? {} : { [key]: table(x, `${where}.${key}`) };
  };
  if (v.kind === 'verb')
    return {
      kind: 'verb',
      ...one('infinitive'),
      ...many('present'),
      ...many('past'),
      ...many('future'),
      ...many('futureLiterary'),
      ...many('imperative'),
    };
  if (v.kind === 'noun')
    return { kind: 'noun', ...one('pl'), ...one('dual'), ...one('cons'), ...one('plcons'), ...many('possSg'), ...many('possPl') };
  if (v.kind === 'adj') return { kind: 'adj', ...one('fs'), ...one('mp'), ...one('fp') };
  return { kind: 'table', persons: table(v.persons, `${where}.persons`) };
}

function sense(v: unknown, where: string): Sense {
  if (!isRecord(v) || !Array.isArray(v.ru) || v.ru.length === 0 || !v.ru.every(isText)) throw new Error(`${where}: an empty sense`);
  return { ru: v.ru, ...(isText(v.note) && { note: v.note }) };
}

function example(v: unknown, where: string): Example {
  if (isRecord(v) && isText(v.he) && isText(v.ru)) return { he: v.he, ru: v.ru };
  throw new Error(`${where}: not an example`);
}

function word(v: unknown, i: number): Word {
  const where = `word ${i}`;
  if (!isRecord(v)) throw new Error(`${where}: not an object`);
  const { id, rank, pos, lemma, dict, gender, root, binyan, model, emoji, senses, examples } = v;
  if (!isText(id)) throw new Error(`${where}: no id`);
  if (!Number.isSafeInteger(rank) || Number(rank) < 1) throw new Error(`${id}: bad rank`);
  if (!isPos(pos)) throw new Error(`${id}: bad part of speech`);
  if (!Array.isArray(senses) || senses.length === 0) throw new Error(`${id}: no senses`);
  if (!Array.isArray(examples)) throw new Error(`${id}: no examples`);
  if (gender !== undefined && !isGender(gender)) throw new Error(`${id}: bad gender`);
  if (binyan !== undefined && !isBinyan(binyan)) throw new Error(`${id}: bad binyan`);
  if (model !== undefined && !isModel(model)) throw new Error(`${id}: bad model`);
  if (emoji !== undefined && !isText(emoji)) throw new Error(`${id}: bad emoji`);
  if (root !== undefined && !(Array.isArray(root) && root.every((l) => typeof l === 'string' && /^[א-ת]$/u.test(l))))
    throw new Error(`${id}: bad root`);
  return {
    id,
    rank: Number(rank),
    pos,
    lemma: form(lemma, id),
    ...(dict !== undefined && { dict: form(dict, `${id}.dict`) }),
    ...(gender !== undefined && { gender }),
    ...(root !== undefined && { root }),
    ...(binyan !== undefined && { binyan }),
    ...(model !== undefined && { model }),
    ...(v.forms !== undefined && { forms: forms(v.forms, `${id}.forms`) }),
    ...(emoji !== undefined && { emoji }),
    senses: senses.map((s, k) => sense(s, `${id}.senses.${k}`)),
    examples: examples.map((e, k) => example(e, `${id}.examples.${k}`)),
  };
}

/** The dictionary from its parsed JSON; throws on anything malformed. */
export function parseDictionary(data: unknown): Dictionary {
  if (!isRecord(data) || !isText(data.version) || !Array.isArray(data.words)) throw new Error('not a dictionary');
  const words = data.words.map(word);
  const ids = new Set(words.map((w) => w.id));
  if (ids.size !== words.length) throw new Error('duplicate ids');
  return { version: data.version, words };
}
