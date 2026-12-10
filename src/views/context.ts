// What the views get from the app (src/app.ts): the dictionary, the saved
// settings, the last search and the browser services, so tests can replace
// each of them.

import type { DatabaseInfo, DatabaseStatus } from '../database';
import type { Dictionary } from '../dictionary';
import type { Speaker } from '../speech';
import type { Settings } from '../storage';

/** The build's version (package.json) and the date of its last change, YYYY-MM-DD (vite.config.ts). */
export interface Build {
  version: string;
  date: string;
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
  /** The hash of the last search, where a card's "back" leads; #/ before any. */
  lastSearch(): string;
  setLastSearch(hash: string): void;
  speaker: Speaker;
  build: Build;
}

/** A view draws itself into the root and returns a function that stops its timers and listeners. */
export type View = (root: HTMLElement, ctx: AppContext) => () => void;
