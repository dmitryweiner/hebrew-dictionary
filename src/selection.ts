// Which words a game studies and which of them make a round (plan, section
// 4; after hebrew-verbs/src/selection.ts): the open words are the first of
// the frequency pool, or every card (decision 47); heavier ones (mistakes,
// long unseen) come more often; a round brings at most three new words, more
// only while too few are seen to fill it, and never repeats one.

import type { Word } from './dictionary';
import { isLearned, recordAnswer, wordWeight, type GameStats } from './stats';

export type Random = () => number;

export const ROUND_LENGTH = 10;
export const MAX_NEW = 3;
/** 10 more words open when 80 % of the open ones are learned. */
export const OPEN_STEP = 10;
export const OPEN_SHARE = 0.8;

/** Small deterministic PRNG (mulberry32) for tests. */
export function seededRandom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: Random): T[] {
  return weightedOrder(items, () => 1, rng);
}

/** Random permutation where heavier items tend to come first (Efraimidis–Spirakis). */
export function weightedOrder<T>(items: readonly T[], weight: (item: T) => number, rng: Random): T[] {
  return items
    .map((item) => ({ item, key: Math.pow(1 - rng(), 1 / weight(item)) }))
    .toSorted((a, b) => b.key - a.key)
    .map((x) => x.item);
}

/** The words the game studies by frequency now: the first `open` of the pool. */
export function openWords(pool: readonly Word[], game: GameStats): Word[] {
  return pool.slice(0, game.open);
}

/** Opens the next words while 80 % of the open ones are learned. */
export function advance(pool: readonly Word[], game: GameStats): GameStats {
  let open = Math.min(game.open, pool.length);
  const learned = (n: number) => pool.slice(0, n).filter((w) => isLearned(game.words[w.id])).length;
  while (open < pool.length && learned(open) >= OPEN_SHARE * open) open = Math.min(open + OPEN_STEP, pool.length);
  return open === game.open ? game : { ...game, open };
}

/** Records an answer and opens new words of the frequency pool when that is due (decision 50). */
export function answer(pool: readonly Word[], game: GameStats, id: string, correct: boolean, now: number): GameStats {
  return advance(pool, recordAnswer(game, id, correct, now));
}

/**
 * The words of a round, one per task, all different. Words never seen in the
 * game, the first of them: MAX_NEW, or as many as the seen ones leave free;
 * the rest are seen words, heavier ones more likely. Fewer open words than
 * tasks make a shorter round (four cards, four tasks: decision 47).
 */
export function pickRound(open: readonly Word[], game: GameStats, now: number, rng: Random): Word[] {
  const length = Math.min(ROUND_LENGTH, open.length);
  const weight = (w: Word) => wordWeight(game.words[w.id], now);
  const seen = weightedOrder(
    open.filter((w) => game.words[w.id]),
    weight,
    rng,
  );
  const fresh = open.filter((w) => !game.words[w.id]).slice(0, Math.max(MAX_NEW, length - seen.length));
  return weightedOrder([...fresh, ...seen.slice(0, length - fresh.length)], weight, rng);
}
