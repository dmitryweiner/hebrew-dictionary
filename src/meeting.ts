// Meeting new words before a game asks them (decision 48, after
// hebrew-verbs/src/meeting.ts): the meeting shows the next words of the
// frequency pool not met yet, and a round shows those of its words first.

import type { Word } from './dictionary';

/** The first meeting brings as many words as the first round asks, then five at a time. */
export const FIRST_MEETING = 10;
export const MEETING = 5;

/** The words to meet next: the first of the pool not met yet, ten the first time, then five. */
export function nextToMeet(pool: readonly Word[], met: ReadonlySet<string>): Word[] {
  const count = pool.some((w) => met.has(w.id)) ? MEETING : FIRST_MEETING;
  return pool.filter((w) => !met.has(w.id)).slice(0, count);
}

/** The words of a round not met yet, each once, in the order they come. */
export function toMeet(words: readonly Word[], met: ReadonlySet<string>): Word[] {
  return [...new Set(words)].filter((w) => !met.has(w.id));
}
