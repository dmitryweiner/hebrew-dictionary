// The dictionary's data (src/data/dictionary.json) and its shape check, so
// the app reads the downloaded file without casts. Stage 1 holds what the
// shell needs; stage 2 adds forms, roots, examples (plan, section 2.3).

export const POS = ['noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'num', 'intj', 'particle', 'prefix'] as const;
export type Pos = (typeof POS)[number];

export interface Form {
  /** Classical nikud: דִּבֵּר. */
  nikud: string;
  /** The Academy's plene spelling: דיבר. */
  plain: string;
  /** Cyrillic as spoken; the headword's carries its stress (ке́лев, decision 14). */
  translit: string;
}

export interface Word {
  /** Stable: the cards and statistics are kept by it. */
  id: string;
  /** 1 is the most frequent. */
  rank: number;
  pos: Pos;
  lemma: Form;
  /** Translations, the main one first. */
  ru: string[];
}

export interface Dictionary {
  version: string;
  words: Word[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v !== '';
const isPos = (v: unknown): v is Pos => POS.some((p) => p === v);

function form(v: unknown, where: string): Form {
  if (isRecord(v) && isText(v.nikud) && isText(v.plain) && isText(v.translit))
    return { nikud: v.nikud, plain: v.plain, translit: v.translit };
  throw new Error(`${where}: not a form`);
}

function word(v: unknown, i: number): Word {
  const where = `word ${i}`;
  if (!isRecord(v)) throw new Error(`${where}: not an object`);
  const { id, rank, pos, lemma, ru } = v;
  if (!isText(id)) throw new Error(`${where}: no id`);
  if (!Number.isSafeInteger(rank) || Number(rank) < 1) throw new Error(`${id}: bad rank`);
  if (!isPos(pos)) throw new Error(`${id}: bad part of speech`);
  if (!Array.isArray(ru) || ru.length === 0 || !ru.every(isText)) throw new Error(`${id}: no translation`);
  return { id, rank: Number(rank), pos, lemma: form(lemma, id), ru };
}

/** The dictionary from its parsed JSON; throws on anything malformed. */
export function parseDictionary(data: unknown): Dictionary {
  if (!isRecord(data) || !isText(data.version) || !Array.isArray(data.words)) throw new Error('not a dictionary');
  const words = data.words.map(word);
  const ids = new Set(words.map((w) => w.id));
  if (ids.size !== words.length) throw new Error('duplicate ids');
  return { version: data.version, words };
}
