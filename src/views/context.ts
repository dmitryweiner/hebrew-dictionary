// What the views get from the app (src/app.ts): the dictionary, the saved
// settings, the learner's cards and games, the last search, the browser
// services (speech, emoji), time and randomness, so tests can replace each
// of them.

import type { InstallWay } from '../install';
import type { DatabaseInfo, DatabaseStatus } from '../database';
import type { Dictionary, Word } from '../dictionary';
import type { EmojiSupport } from '../emoji';
import type { GameId, Source } from '../games';
import type { Random } from '../selection';
import type { Speaker } from '../speech';
import type { GameStats } from '../stats';
import type { Settings, Stats } from '../storage';

/** The build's version (package.json) and the date of its last change, YYYY-MM-DD (vite.config.ts). */
export interface Build {
  version: string;
  date: string;
}

/** The learner's cards and games (plans/2026-12-10-stage5-games.md), saved at every change. */
export interface Learner {
  /** Where the games take their words (decision 47). */
  source(): Source;
  setSource(source: Source): void;
  /** The cards, word ids in the order added (decision 51). */
  cards(): readonly string[];
  setCard(id: string, on: boolean): void;
  /** The words met ("Понятно", decision 48). */
  met(): ReadonlySet<string>;
  setMet(id: string, on: boolean): void;
  /** The words the learner already knows ("Уже знаю"): the games skip them. */
  known(): ReadonlySet<string>;
  setKnown(id: string, on: boolean): void;
  stats(): Stats;
  gameStats(game: GameId): GameStats;
  /** Records an answer and opens the next words by frequency when that is due (decision 50). */
  answer(game: GameId, word: Word, correct: boolean): void;
  /** Forgets one game's statistics, or every game's with the words met and known; the cards stay (decision 53). */
  reset(game?: GameId): void;
}

export interface AppContext {
  /** The downloaded dictionary, or null before the download. */
  dictionary(): Dictionary | null;
  db: {
    info: DatabaseInfo;
    status(): DatabaseStatus;
    /** Downloads this build's dictionary; the app then draws the view again. */
    download(onProgress: (loaded: number, total: number) => void): Promise<void>;
    /** Removes the saved dictionary; the app then draws the view again. */
    remove(): Promise<void>;
  };
  settings(): Settings;
  saveSettings(settings: Settings): void;
  /** The offer to install the app (decision 77): null once answered, installed or impossible. */
  install: {
    way(): InstallWay | null;
    /** The browser's prompt; its answer is kept either way. */
    prompt(): Promise<void>;
    dismiss(): void;
    /** Calls back when the way changes; returns the unsubscription. */
    watch(listener: () => void): () => void;
  };
  /** The hash of the last search, where a card's "back" leads; #/ before any. */
  lastSearch(): string;
  setLastSearch(hash: string): void;
  learner: Learner;
  speaker: Speaker;
  /** Whether the font draws an emoji, and the copies of the new ones (decision 59). */
  emoji: EmojiSupport;
  now: () => number;
  random: Random;
  build: Build;
}

/** A view draws itself into the root and returns a function that stops its timers and listeners. */
export type View = (root: HTMLElement, ctx: AppContext) => () => void;
