// The app's state in localStorage: one versioned key, every field checked
// when read (~/projects/_conventions/storage.md). Version 4
// (plans/2026-12-16-voice-settings.md, decision 86): the settings with the
// Hebrew voice, where the games take their words, the learner's cards, the
// words met and known, the games' statistics, the answer to the offer to
// install the app. Version 3 (decision 77) lacked the voice, version 2
// (decision 54) the answer too, version 1 held the settings only; what they
// have is kept.

import { isGameId, isSource, type GameId, type Source } from './games';
import { START_OPEN, type GameStats, type WordStat } from './stats';

export interface Settings {
  /** Cyrillic transliteration under Hebrew words. */
  translit: boolean;
  /** Hebrew with nikud, else the plene spelling (decision 54). */
  nikud: boolean;
  /** Move to the next task by itself after a right answer. */
  autoNext: boolean;
  /** Let the rude words into the games (decision 55). */
  rude: boolean;
  /** The Hebrew voice's id (src/speech.ts); null speaks with the best (decision 84). */
  voice: string | null;
}

type Flag = Exclude<keyof Settings, 'voice'>;

/** Statistics by game; a game never played is absent. */
export type Stats = Partial<Record<GameId, GameStats>>;

export interface SavedState {
  settings: Settings;
  /** Where the games take their words (decision 47). */
  source: Source;
  /** The learner's cards, word ids in the order added. */
  cards: string[];
  /** Words met ("Понятно", decision 48), in the order met. */
  met: string[];
  /** Words the learner already knows ("Уже знаю"): the games skip them. */
  known: string[];
  stats: Stats;
  /** The answer to the offer to install the app: never offered again after one. */
  install: InstallAnswer | null;
}

export type InstallAnswer = 'dismissed' | 'installed';
const isInstallAnswer = (v: unknown): v is InstallAnswer => v === 'dismissed' || v === 'installed';

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const STORAGE_KEY = __APP_ID__;
const VERSION = 4;

export const DEFAULT_SETTINGS: Settings = { translit: true, nikud: true, autoNext: false, rude: false, voice: null };

export function emptyState(): SavedState {
  return { settings: { ...DEFAULT_SETTINGS }, source: 'frequency', cards: [], met: [], known: [], stats: {}, install: null };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

function parseSettings(value: unknown): Settings {
  if (!isRecord(value)) return { ...DEFAULT_SETTINGS };
  const flag = (key: Flag) => {
    const v = value[key];
    return typeof v === 'boolean' ? v : DEFAULT_SETTINGS[key];
  };
  const voice = typeof value.voice === 'string' && value.voice !== '' ? value.voice : null;
  return { translit: flag('translit'), nikud: flag('nikud'), autoNext: flag('autoNext'), rude: flag('rude'), voice };
}

/** Word ids: strings, each once. */
const parseIds = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && id !== ''))] : [];

function parseStat(value: unknown): WordStat | undefined {
  if (!isRecord(value)) return undefined;
  const { shown, correct, wrong, streak, lastSeen } = value;
  if (!isCount(shown) || !isCount(correct) || !isCount(wrong) || !isCount(streak)) return undefined;
  if (correct + wrong !== shown || streak > correct) return undefined;
  if (lastSeen !== null && !(typeof lastSeen === 'number' && Number.isFinite(lastSeen))) return undefined;
  return { shown, correct, wrong, streak, lastSeen };
}

function parseStats(value: unknown): Stats {
  if (!isRecord(value)) return {};
  const stats: Stats = {};
  for (const [game, entry] of Object.entries(value)) {
    if (!isGameId(game) || !isRecord(entry)) continue;
    const words: Record<string, WordStat> = {};
    if (isRecord(entry.words))
      for (const [id, raw] of Object.entries(entry.words)) {
        const stat = parseStat(raw);
        if (stat) words[id] = stat;
      }
    stats[game] = { open: isCount(entry.open) && entry.open > 0 ? entry.open : START_OPEN, words };
  }
  return stats;
}

/** The saved state; unreadable data is replaced with defaults, field by field. */
export function loadState(storage: KeyValueStorage | null): SavedState {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data) || !isRecord(data.settings)) return emptyState();
    if (data.version === 1) return { ...emptyState(), settings: parseSettings(data.settings) };
    if (data.version !== VERSION && data.version !== 2 && data.version !== 3) return emptyState();
    return {
      settings: parseSettings(data.settings),
      source: isSource(data.source) ? data.source : 'frequency',
      cards: parseIds(data.cards),
      met: parseIds(data.met),
      known: parseIds(data.known),
      stats: parseStats(data.stats),
      install: isInstallAnswer(data.install) ? data.install : null,
    };
  } catch {
    return emptyState();
  }
}

/** Saves the state; false when storage is unavailable or full (the app keeps working without saving). */
export function saveState(storage: KeyValueStorage | null, state: SavedState): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, ...state }));
    return true;
  } catch {
    return false;
  }
}

/** localStorage, or null when the browser blocks it. */
export function browserStorage(): KeyValueStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
