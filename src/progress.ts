// A game's progress (decision 53, after hebrew-verbs/src/progress.ts): how
// many of its open words are learned, how far the frequency pool is open,
// how many answers were right, and the words with the most mistakes; and in
// how many games a word is learned (the cards, decision 51).

import type { Word } from './dictionary';
import { GAMES, type GameId } from './games';
import { openWords } from './selection';
import { errorRate, isLearned, type GameStats, type WordStat } from './stats';

/** How many of the hardest words a game names. */
export const HARDEST = 5;

export interface GameProgress {
  /** The words of the frequency pool. */
  total: number;
  /** The open ones, the first of the pool. */
  open: number;
  /** Learned of the open words. */
  learned: number;
  /** Every answer of the game, and the right ones among them. */
  answers: number;
  correct: number;
  /** Words of the games answered wrong at least once: the highest share of mistakes, then more mistakes, then more frequent first. */
  hardest: { word: Word; stat: WordStat }[];
}

/** `pool` is the frequency pool, `words` every word of the games: a card answered wrong is hard too. */
export function gameProgress(pool: readonly Word[], game: GameStats, words: readonly Word[]): GameProgress {
  const open = openWords(pool, game);
  const stats = Object.values(game.words);
  const wrong = words.flatMap((word) => {
    const stat = game.words[word.id];
    return stat && stat.wrong > 0 ? [{ word, stat }] : [];
  });
  return {
    total: pool.length,
    open: open.length,
    learned: open.filter((w) => isLearned(game.words[w.id])).length,
    answers: stats.reduce((sum, s) => sum + s.shown, 0),
    correct: stats.reduce((sum, s) => sum + s.correct, 0),
    // toSorted is stable: the words' frequency order settles the rest.
    hardest: wrong.toSorted((a, b) => errorRate(b.stat) - errorRate(a.stat) || b.stat.wrong - a.stat.wrong).slice(0, HARDEST),
  };
}

/** In how many games a word is learned. */
export function learnedIn(id: string, stats: Partial<Record<GameId, GameStats>>): number {
  return GAMES.filter((game) => isLearned(stats[game]?.words[id])).length;
}
