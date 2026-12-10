// A round of a game (plan, section 4; after hebrew-verbs/src/round.ts): up
// to ten tasks built at its start in the spelling then shown, the answers
// given so far, and the round of its mistakes.

import type { Word } from './dictionary';
import type { Spelling } from './dom';
import type { GameId } from './games';
import { makeQuestion, type Question } from './questions';
import { pickRound, type Random } from './selection';
import type { GameStats } from './stats';

export interface Round {
  game: GameId;
  spelling: Spelling;
  questions: Question[];
  /** Whether each answered task was right, in order. */
  results: boolean[];
}

const build = (game: GameId, chosen: readonly Word[], words: readonly Word[], spelling: Spelling, rng: Random): Round => ({
  game,
  spelling,
  questions: chosen.map((word) => makeQuestion(game, word, words, spelling, rng)),
  results: [],
});

/** A new round of the game from its open words and statistics; `words` are the words of the games. */
export function newRound(
  game: GameId,
  open: readonly Word[],
  stats: GameStats,
  words: readonly Word[],
  spelling: Spelling,
  now: number,
  rng: Random,
): Round {
  return build(game, pickRound(open, stats, now, rng), words, spelling, rng);
}

/** The task to answer now; undefined when the round is over. */
export function current(round: Round): Question | undefined {
  return round.questions[round.results.length];
}

export function record(round: Round, correct: boolean): Round {
  if (!current(round)) throw new Error('the round is over');
  return { ...round, results: [...round.results, correct] };
}

/** The words answered wrong, each once, in the order met. */
export function mistakes(round: Round): Word[] {
  return [...new Set(round.questions.filter((_, i) => round.results[i] === false).map((q) => q.word))];
}

/** "Повторить ошибки": a task for each word answered wrong, new options, the same spelling. */
export function retryRound(round: Round, words: readonly Word[], rng: Random): Round {
  return build(round.game, mistakes(round), words, round.spelling, rng);
}
