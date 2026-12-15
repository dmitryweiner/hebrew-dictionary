// What the jsdom tests of the app share: the real index.html and
// dictionary, fakes of the storage, the database and the speech, and
// helpers to start the app and move between its pages.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { vi } from 'vitest';
import { startApp } from './app';
import type { Database, DatabaseStatus } from './database';
import { parseDictionary, type Dictionary } from './dictionary';
import type { EmojiSupport } from './emoji';
import type { Installer, InstallWay } from './install';
import { seededRandom, type Random } from './selection';
import type { Speaker } from './speech';
import type { KeyValueStorage } from './storage';

const html = readFileSync(resolve(import.meta.dirname, '../index.html'), 'utf8');
/** The body of index.html, what the app starts on. */
export const BODY = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'));
export const SAMPLE: Dictionary = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));

const noop = () => {};

export class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

/** A database in memory: what is saved, and a download the test lets through or fails. */
export function fakeDatabase({
  saved = null,
  status = saved ? 'current' : 'missing',
  words = 10000,
}: { saved?: Dictionary | null; status?: DatabaseStatus; words?: number } = {}) {
  let current = saved;
  let currentStatus: DatabaseStatus = status;
  let finish: (ok: boolean) => void = noop;
  const progress: ((loaded: number, total: number) => void)[] = [];
  const remove = vi.fn<() => Promise<void>>(async () => {
    current = null;
    currentStatus = 'missing';
  });
  const db: Database = {
    info: { url: 'https://example.org/dictionary-1.json', bytes: 1000, gzipBytes: 5 * 1024 * 1024, words },
    status: async () => currentStatus,
    load: async () => current,
    download: (onProgress) => {
      progress.push(onProgress);
      return new Promise((done, fail) => {
        finish = (ok) => {
          if (!ok) return fail(new Error('offline'));
          current = SAMPLE;
          currentStatus = 'current';
          done(SAMPLE);
        };
      });
    },
    remove,
  };
  return { db, remove, progress: (loaded: number) => progress.at(-1)?.(loaded, 1000), finish: (ok: boolean) => finish(ok) };
}

/** A speaker with a Hebrew voice or without one; `voices()` changes it and tells the listeners. */
export function fakeSpeaker(voice: string | null = 'Carmit') {
  let current = voice;
  const listeners = new Set<() => void>();
  const say = vi.fn<(text: string) => void>();
  const speaker: Speaker = {
    voice: () => current,
    say,
    watch(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    speaker,
    say,
    voices(next: string | null) {
      current = next;
      for (const l of listeners) l();
    },
  };
}

/** A browser's way to install the app; `arrive` is its prompt coming later, `accepted` the user's answer to it. */
export function fakeInstaller(way: InstallWay | null = null, accepted = true) {
  let current = way;
  const listeners: ((installed: boolean) => void)[] = [];
  const prompt = vi.fn<() => Promise<boolean>>(async () => {
    current = null;
    return accepted;
  });
  const installer: Installer = { way: () => current, prompt, listen: (l) => listeners.push(l) };
  return {
    installer,
    prompt,
    arrive(next: InstallWay) {
      current = next;
      for (const l of listeners) l(false);
    },
  };
}

export const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
export const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
export const text = (selector: string) => $(selector)?.textContent ?? null;
export const button = (selector: string) => document.querySelector<HTMLButtonElement>(selector);
export const field = (selector: string) => document.querySelector<HTMLInputElement>(selector);
export const click = (selector: string) => $(selector)?.click();
/** Lets the app's promises settle. */
export const settle = () => new Promise((r) => setTimeout(r, 0));

/** Sets the hash and waits for its hashchange (jsdom fires it later, through setTimeout) and the view. */
export async function go(hash: string) {
  if (window.location.hash === hash) return;
  const changed = new Promise((r) => window.addEventListener('hashchange', r, { once: true }));
  window.location.hash = hash;
  await changed;
  await settle();
}

/** Types into a field as a user does. */
export function type(selector: string, value: string) {
  const input = field(selector);
  if (!input) throw new Error(`no ${selector}`);
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

/** The tests' clock: 2026-12-10, noon UTC. */
export const NOW = Date.UTC(2026, 11, 10, 12);

/** Starts the app on index.html's body; returns a function that stops it and clears the page. */
export async function start({
  db = fakeDatabase({ saved: SAMPLE }).db,
  storage = new MemoryStorage(),
  speaker = fakeSpeaker().speaker,
  now = () => NOW,
  random = seededRandom(1),
  emoji = { renders: () => true, twemoji: async () => ({}) },
  installer = fakeInstaller().installer,
}: {
  db?: Database;
  storage?: KeyValueStorage;
  speaker?: Speaker;
  now?: () => number;
  random?: Random;
  /** A font that draws every emoji, unless a test says otherwise. */
  emoji?: EmojiSupport;
  /** No way to install, unless a test says otherwise. */
  installer?: Installer;
} = {}): Promise<() => void> {
  document.body.innerHTML = BODY;
  const stop = startApp({
    storage,
    database: db,
    speaker,
    emoji,
    installer,
    now,
    random,
    build: { version: '1.2.3', date: '2026-12-09' },
  });
  await settle();
  return () => {
    stop();
    document.body.replaceChildren();
  };
}
