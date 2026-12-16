// The tasks of the three games (decision 49, after
// hebrew-verbs/src/questions.ts): a word, the options and the right one.
// Exactly one option is right as the learner sees it: no distractor shares a
// translation with the word, and none is spelled like it in the spelling
// shown (with nikud or without).

import type { Word } from './dictionary';
import type { Spelling } from './dom';
import { means, sharesTranslation, shownTranslations, type GameId } from './games';
import { shuffle, type Random } from './selection';

export const OPTION_COUNT = 4;
/** Distractors come from the BAND words nearest in frequency. */
export const BAND = 20;

export type Question =
  /** The headword, options are translations; or a translation, options are headwords. */
  | { game: Exclude<GameId, 'write'>; word: Word; options: Word[]; answer: number }
  /** A translation to type the headword of; every word meaning a translation shown is right, the asked one first. */
  | { game: 'write'; word: Word; accepted: Word[] };

/** The words in order of frequency, sorted once per list. */
const byRank = new WeakMap<readonly Word[], readonly Word[]>();
function sortedByRank(words: readonly Word[]): readonly Word[] {
  let sorted = byRank.get(words);
  if (!sorted) {
    sorted = words.toSorted((a, b) => a.rank - b.rank);
    byRank.set(words, sorted);
  }
  return sorted;
}

/** The index of the first word of `sorted` with a rank of at least `rank`, by halves: a task is asked of every word. */
function firstFrom(rank: number, sorted: readonly Word[]): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((sorted[mid]?.rank ?? Infinity) < rank) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The words of a kind nearest to `word` in frequency first, a tie to the more frequent. */
function* nearest(word: Word, sorted: readonly Word[], ofKind: (w: Word) => boolean): Generator<Word> {
  let hi = firstFrom(word.rank, sorted);
  let lo = hi - 1;
  while (lo >= 0 || hi < sorted.length) {
    const below = sorted[lo];
    const above = sorted[hi];
    let next: Word | undefined;
    if (below && (!above || word.rank - below.rank <= above.rank - word.rank)) {
      next = below;
      lo--;
    } else {
      next = above;
      hi++;
    }
    if (next && ofKind(next)) yield next;
  }
}

/**
 * Up to OPTION_COUNT - 1 words to offer next to `word`: none shares a
 * translation or a shown headword with it or with each other. Taken at
 * random from the BAND nearest in frequency, of its part of speech where
 * possible. The candidates are walked outwards from the word, not sorted: a
 * task costs the same with 1000 words or 10 000.
 */
function distractors(word: Word, words: readonly Word[], spelling: Spelling, rng: Random): Word[] {
  const apart = (a: Word, b: Word) => a.id !== b.id && !sharesTranslation(a, b) && a.lemma[spelling] !== b.lemma[spelling];
  const samePos = (w: Word) => w.pos === word.pos;
  const sorted = sortedByRank(words);
  function* candidates(): Generator<Word> {
    for (const w of nearest(word, sorted, samePos)) if (apart(w, word)) yield w;
    for (const w of nearest(word, sorted, (x) => !samePos(x))) if (apart(w, word)) yield w;
  }
  // Read by hand: a for…of that breaks would close the generator for the rest.
  const rest = candidates();
  const band: Word[] = [];
  for (let n = rest.next(); !n.done; n = rest.next()) {
    band.push(n.value);
    if (band.length === BAND) break;
  }
  const chosen: Word[] = [];
  const take = (w: Word) => {
    if (chosen.every((c) => apart(c, w))) chosen.push(w);
    return chosen.length === OPTION_COUNT - 1;
  };
  for (const w of shuffle(band, rng)) if (take(w)) return chosen;
  for (let n = rest.next(); !n.done; n = rest.next()) if (take(n.value)) return chosen;
  return chosen;
}

/** The task of a game about a word; `words` are the words of the games, for distractors and other right answers. */
export function makeQuestion(game: GameId, word: Word, words: readonly Word[], spelling: Spelling, rng: Random): Question {
  if (game === 'write') {
    const shown = shownTranslations(word);
    return { game, word, accepted: [word, ...words.filter((w) => w !== word && means(w, shown))] };
  }
  const options = shuffle([word, ...distractors(word, words, spelling, rng)], rng);
  return { game, word, options, answer: options.indexOf(word) };
}
