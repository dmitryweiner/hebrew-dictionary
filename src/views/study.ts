// What the games' pages share (plans/2026-12-10-stage5-games.md): the words
// of the games as the settings let them in (decision 55), the words by
// frequency without those known, the cards, and the words a game asks now
// (decision 47).

import type { Dictionary, Word } from '../dictionary';
import { cardsPool, frequencyPool, gameWords, type GameId, type Source } from '../games';
import { openWords } from '../selection';
import type { AppContext } from './context';

export interface Study {
  /** Every word of the games, most frequent first. */
  words: readonly Word[];
  /** By frequency, without the words known. */
  pool(): Word[];
  /** The cards the games ask, the newest first. */
  cards(): Word[];
  /** Where the words come from: the cards only while there are some. */
  source(): Source;
  /** The words a game asks now: the open ones of the pool, or every card. */
  open(game: GameId): Word[];
}

/** Read afresh at every call: a meeting marks words known, a star adds a card. */
export function study(ctx: AppContext, dictionary: Dictionary): Study {
  const words = gameWords(dictionary.words, ctx.settings().rude);
  const pool = () => frequencyPool(words, ctx.learner.known());
  const cards = () => cardsPool(words, ctx.learner.cards());
  const source = (): Source => (ctx.learner.source() === 'cards' && cards().length > 0 ? 'cards' : 'frequency');
  return {
    words,
    pool,
    cards,
    source,
    open: (game) => (source() === 'cards' ? cards() : openWords(pool(), ctx.learner.gameStats(game))),
  };
}
