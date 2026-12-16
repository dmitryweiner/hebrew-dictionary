import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, emptyState, loadState, saveState, STORAGE_KEY, type KeyValueStorage, type SavedState } from './storage';

class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

const broken: KeyValueStorage = {
  getItem: () => {
    throw new Error('denied');
  },
  setItem: () => {
    throw new Error('denied');
  },
};

const stored = (data: unknown) => {
  const storage = new MemoryStorage();
  storage.setItem(STORAGE_KEY, JSON.stringify(data));
  return loadState(storage);
};
const stat = { shown: 3, correct: 2, wrong: 1, streak: 1, lastSeen: 1_700_000_000_000 };
const full: SavedState = {
  settings: { translit: false, nikud: false, autoNext: true, rude: true, voice: 'com.apple.voice.enhanced.he-IL.Carmit' },
  source: 'cards',
  cards: ['ספר', 'כתב'],
  met: ['אני', 'זה'],
  known: ['לא'],
  stats: { 'he-ru': { open: 30, words: { ספר: stat } }, write: { open: 20, words: {} } },
  install: 'dismissed',
};

describe('the saved state', () => {
  it('uses the package name as the key', () => {
    expect(STORAGE_KEY).toBe('hebrew-dictionary');
  });

  it('starts empty: the default settings, words by frequency, no cards, nothing met, known or played', () => {
    expect(emptyState()).toEqual({
      settings: DEFAULT_SETTINGS,
      source: 'frequency',
      cards: [],
      met: [],
      known: [],
      stats: {},
      install: null,
    });
    expect(DEFAULT_SETTINGS).toEqual({ translit: true, nikud: true, autoNext: false, rude: false, voice: null });
    expect(loadState(new MemoryStorage())).toEqual(emptyState());
    expect(loadState(null)).toEqual(emptyState());
    expect(loadState(broken)).toEqual(emptyState());
  });

  it('saves and loads everything', () => {
    const storage = new MemoryStorage();
    expect(saveState(storage, full)).toBe(true);
    expect(loadState(storage)).toEqual(full);
  });

  it('tells when it cannot save', () => {
    expect(saveState(broken, full)).toBe(false);
    expect(saveState(null, full)).toBe(false);
  });

  it('keeps the settings of version 1 (settings only)', () => {
    expect(stored({ version: 1, settings: { translit: false } })).toEqual({
      ...emptyState(),
      settings: { ...DEFAULT_SETTINGS, translit: false },
    });
  });

  it('keeps all of version 2, which had no answer to the offer to install (decision 77)', () => {
    const { install, ...two } = full;
    expect(install).toBe('dismissed');
    const { voice, ...settings } = two.settings;
    expect(voice).not.toBeNull();
    expect(stored({ version: 2, ...two, settings })).toEqual({ ...two, settings: { ...settings, voice: null }, install: null });
  });

  it('keeps all of version 3, which had no voice: the best one speaks (decision 86)', () => {
    const { voice, ...settings } = full.settings;
    expect(voice).not.toBeNull();
    expect(stored({ version: 3, ...full, settings })).toEqual({ ...full, settings: { ...settings, voice: null } });
  });

  it.each(['not json', '[]', '{"version":5,"settings":{"translit":false}}', '{"version":4}'])('resets unreadable data: %s', (raw) => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, raw);
    expect(loadState(storage)).toEqual(emptyState());
  });

  it('replaces bad fields one by one', () => {
    expect(
      stored({
        version: 4,
        install: 'later',
        settings: { translit: 'no', nikud: false, extra: 1, voice: 7 },
        source: 'radio',
        cards: ['ספר', 7, '', 'ספר', 'כתב'],
        met: 'אני',
        known: [null, 'לא'],
        stats: {
          'present-form': { open: 20, words: {} },
          'he-ru': {
            open: -1,
            words: {
              ספר: stat,
              uneven: { ...stat, correct: 5 },
              streaky: { ...stat, streak: 3 },
              when: { ...stat, lastSeen: 'yesterday' },
              never: { ...stat, lastSeen: null },
            },
          },
          write: 'played',
        },
      }),
    ).toEqual({
      settings: { ...DEFAULT_SETTINGS, nikud: false },
      source: 'frequency',
      cards: ['ספר', 'כתב'],
      met: [],
      known: ['לא'],
      stats: { 'he-ru': { open: 20, words: { ספר: stat, never: { ...stat, lastSeen: null } } } },
      install: null,
    });
  });
});
