// The three games and the words they ask (plans/2026-12-10-stage5-games.md,
// decisions 46–47): every word but the prefixes and the words whose first
// sense only explains (אֵת); a word's translation in a game is its first
// sense; the words come by frequency, without those the learner knows, or
// from the learner's own cards. Rude words only when the settings let them
// in (decision 55).

import type { Sense, Word } from './dictionary.ts';
import { texts } from './texts.ts';

export const GAMES = ['he-ru', 'ru-he', 'write'] as const;
/** he-ru: the headword → its translation; ru-he: back; write: type the headword. */
export type GameId = (typeof GAMES)[number];
export const isGameId = (value: unknown): value is GameId => GAMES.some((g) => g === value);

/** Where a game's words come from (decision 4): by frequency or the learner's cards. */
export const SOURCES = ['frequency', 'cards'] as const;
export type Source = (typeof SOURCES)[number];
export const isSource = (value: unknown): value is Source => SOURCES.some((s) => s === value);

/** A translation compared: without an explanation in brackets, case and ё. */
const normalized = (text: string) =>
  text
    .replace(/\([^)]*\)/gu, '')
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/\s+/gu, ' ')
    .trim();

/** A word's translation in a game: its first sense, "есть, имеется". */
export const translationOf = (word: Word): string => word.senses[0]?.ru.join(', ') ?? '';

/** The translations shown in a task, compared as normalized: "знать (кого-то)" is "знать". */
export const shownTranslations = (word: Word): string[] => (word.senses[0]?.ru ?? []).map(normalized).filter((t) => t !== '');

/** Every translation of a word, of every sense, normalized once: distractors compare a word with many others. */
const allTranslations = new WeakMap<Word, ReadonlySet<string>>();
function translationsOf(word: Word): ReadonlySet<string> {
  let all = allTranslations.get(word);
  if (!all) {
    all = new Set(word.senses.flatMap((s) => s.ru.map(normalized)).filter((t) => t !== ''));
    allTranslations.set(word, all);
  }
  return all;
}

/** Whether two words share a translation in any of their senses. */
export function sharesTranslation(a: Word, b: Word): boolean {
  const theirs = translationsOf(b);
  return [...translationsOf(a)].some((t) => theirs.has(t));
}

/** Whether a word means one of the translations shown for another: "ты" is אַתְּ and אַתָּה. */
export const means = (word: Word, shown: readonly string[]): boolean => shown.some((t) => translationsOf(word).has(t));

/** Under a translation asked: the part of speech and the note of the sense, unless the note has Hebrew (it would show the answer). */
export function promptNote(word: Word): string {
  const note = word.senses[0]?.note;
  return [texts.posShort[word.pos], note !== undefined && !/[א-ת]/u.test(note) && note].filter(Boolean).join(' · ');
}

const isRudeSense = (sense: Sense) => sense.note?.includes('груб.') ?? false;

/** A rude word (decision 55): its first sense is marked "груб.", or most of its senses are. */
export function isRude(word: Word): boolean {
  const rude = word.senses.filter(isRudeSense).length;
  return (word.senses[0] !== undefined && isRudeSense(word.senses[0])) || rude > word.senses.length / 2;
}

/** The senses a game shows: a rude one of a word that is not rude (собака — сволочь) only when rude words are let in. */
export const gameSenses = (word: Word, rude: boolean): readonly Sense[] =>
  rude ? word.senses : word.senses.filter((s) => !isRudeSense(s));

const isGameWord = (word: Word, rude: boolean) => word.pos !== 'prefix' && shownTranslations(word).length > 0 && (rude || !isRude(word));

/** The words of the games, most frequent first; `rude` lets the rude words in. Built once per list and setting. */
const lists = new WeakMap<readonly Word[], Map<boolean, readonly Word[]>>();
export function gameWords(words: readonly Word[], rude: boolean): readonly Word[] {
  let built = lists.get(words);
  if (!built) {
    built = new Map();
    lists.set(words, built);
  }
  let found = built.get(rude);
  if (!found) {
    found = words.filter((w) => isGameWord(w, rude)).toSorted((a, b) => a.rank - b.rank);
    built.set(rude, found);
  }
  return found;
}

/** The words by frequency (decision 47): the words of the games but those the learner already knows. */
export function frequencyPool(words: readonly Word[], known: ReadonlySet<string>): Word[] {
  return words.filter((w) => !known.has(w.id));
}

/** The learner's cards that the games ask, the newest first; `cards` are ids in the order added. */
export function cardsPool(words: readonly Word[], cards: readonly string[]): Word[] {
  const byId = new Map(words.map((w) => [w.id, w]));
  return cards.toReversed().flatMap((id) => byId.get(id) ?? []);
}
