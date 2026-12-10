// Statistics of one game: per word, and how many words of the frequency
// pool are open (plans/2026-12-10-stage5-games.md, decisions 47 and 50;
// after hebrew-verbs/src/stats.ts). The weights follow alef-bet/src/stats.ts.

export interface WordStat {
  shown: number;
  correct: number;
  wrong: number;
  /** Correct answers in a row, 0 after a mistake. */
  streak: number;
  /** Timestamp (ms) of the last answer, null if never answered. */
  lastSeen: number | null;
}

export interface GameStats {
  /** The first `open` words of the frequency pool are studied (src/selection.ts). */
  open: number;
  /** By word id. */
  words: Record<string, WordStat>;
}

/** 20 words at the start, a word is learned after 3 correct answers in a row (plan, section 4). */
export const START_OPEN = 20;
export const LEARNED_STREAK = 3;

const HOUR = 60 * 60 * 1000;
/** After this long a word counts as fully "forgotten". */
export const STALE_AFTER = 3 * 24 * HOUR;
/** Weight of the error rate and staleness on top of the base weight 1. */
const ERROR_WEIGHT = 4;
const STALE_WEIGHT = 3;

export function emptyGameStats(): GameStats {
  return { open: START_OPEN, words: {} };
}

export function emptyStat(): WordStat {
  return { shown: 0, correct: 0, wrong: 0, streak: 0, lastSeen: null };
}

export function recordAnswer(game: GameStats, id: string, correct: boolean, now: number): GameStats {
  const prev = game.words[id] ?? emptyStat();
  const next: WordStat = correct
    ? { ...prev, shown: prev.shown + 1, correct: prev.correct + 1, streak: prev.streak + 1, lastSeen: now }
    : { ...prev, shown: prev.shown + 1, wrong: prev.wrong + 1, streak: 0, lastSeen: now };
  return { ...game, words: { ...game.words, [id]: next } };
}

export function isLearned(stat: WordStat | undefined): boolean {
  return stat !== undefined && stat.streak >= LEARNED_STREAK;
}

/** Smoothed share of mistakes (Laplace prior): 0.5 for an unseen word. */
export function errorRate(stat: WordStat | undefined): number {
  if (!stat) return 0.5;
  return (stat.wrong + 1) / (stat.shown + 2);
}

/** 0 right after the word was seen, 1 when it is unseen or seen STALE_AFTER ago. */
export function staleness(stat: WordStat | undefined, now: number): number {
  if (!stat || stat.lastSeen === null) return 1;
  const age = Math.max(0, now - stat.lastSeen);
  return Math.min(1, Math.log1p(age / HOUR) / Math.log1p(STALE_AFTER / HOUR));
}

/** How strongly a word is preferred when a round is built. */
export function wordWeight(stat: WordStat | undefined, now: number): number {
  return 1 + ERROR_WEIGHT * errorRate(stat) + STALE_WEIGHT * staleness(stat, now);
}
