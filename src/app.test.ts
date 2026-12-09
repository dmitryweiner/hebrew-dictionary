// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startApp } from './app';
import type { Database, DatabaseStatus } from './database';
import { parseDictionary, type Dictionary } from './dictionary';
import { loadSettings, type KeyValueStorage } from './storage';
import { counted, texts } from './texts';

const html = readFileSync(resolve(import.meta.dirname, '../index.html'), 'utf8');
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'));
const SAMPLE = parseDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, 'data/dictionary.json'), 'utf8')));

const noop = () => {};

class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

/** A database in memory: what is saved, and a download the test lets through or fails. */
function fakeDatabase({
  saved = null,
  status = saved ? 'current' : 'missing',
}: { saved?: Dictionary | null; status?: DatabaseStatus } = {}) {
  let current = saved;
  let currentStatus: DatabaseStatus = status;
  let finish: (ok: boolean) => void = noop;
  const progress: ((loaded: number, total: number) => void)[] = [];
  const remove = vi.fn<() => Promise<void>>(async () => {
    current = null;
    currentStatus = 'missing';
  });
  const db: Database = {
    info: { url: 'https://example.org/dictionary-1.json', bytes: 1000, gzipBytes: 5 * 1024 * 1024, words: 10000 },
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

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const button = (selector: string) => document.querySelector<HTMLButtonElement>(selector);
const field = (selector: string) => document.querySelector<HTMLInputElement>(selector);
const currentTabs = () => [...document.querySelectorAll<HTMLElement>('.tabs [aria-current="page"]')].map((a) => a.dataset.tab);
const click = (selector: string) => $(selector)?.click();
/** Lets the app's promises settle. */
const settle = () => new Promise((r) => setTimeout(r, 0));
async function go(hash: string) {
  window.location.hash = hash;
  await new Promise((r) => window.addEventListener('hashchange', r, { once: true }));
  await settle();
}

let stop: () => void = noop;
let storage: MemoryStorage;
async function start(db: Database) {
  stop = startApp({ storage, database: db, build: { version: '1.2.3', date: '2026-12-09' } });
  await settle();
}

beforeEach(async () => {
  document.body.innerHTML = body;
  storage = new MemoryStorage();
  if (window.location.hash !== '' && window.location.hash !== '#/') await go('#/');
});
afterEach(() => {
  stop();
  document.body.replaceChildren();
});

describe('the dictionary download', () => {
  it('offers the download with the word count and size until the dictionary is saved', async () => {
    await start(fakeDatabase().db);
    expect($('h1')?.textContent).toBe(texts.db.missing);
    expect($('.download-size')?.textContent?.replace(/\s/gu, ' ')).toBe('10 000 слов, файл 5 МБ');
    expect($('#search')).toBeNull();
  });

  it('shows the progress in megabytes, then the search field', async () => {
    const fake = fakeDatabase();
    await start(fake.db);
    click('button.download');
    expect(button('button.download')).toHaveProperty('disabled', true);
    fake.progress(500);
    expect($('progress')).toHaveProperty('value', 0.5);
    expect($('.download-status')?.textContent).toBe('Скачано 2,5 МБ из 5 МБ');
    fake.finish(true);
    await settle();
    expect($('#search')).not.toBeNull();
    expect($('.download-panel')).toBeNull();
  });

  it('tells a failed download and lets it be tried again', async () => {
    const fake = fakeDatabase();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await start(fake.db);
    click('button.download');
    fake.finish(false);
    await settle();
    expect($('.download-status')?.textContent).toBe(texts.db.failed);
    expect($('button.download')?.textContent).toBe(texts.db.retry);
    expect(button('button.download')).toHaveProperty('disabled', false);
    expect($('progress')?.hidden).toBe(true);
  });

  it('opens on the search when the dictionary is saved, with an empty page under it', async () => {
    await start(fakeDatabase({ saved: SAMPLE }).db);
    expect($('.download-panel')).toBeNull();
    expect(field('#search')?.value).toBe('');
    expect($('.hint')?.textContent).toBe(texts.search.hint);
  });

  it('offers a new version above the search while reading the older one', async () => {
    await start(fakeDatabase({ saved: SAMPLE, status: 'outdated' }).db);
    expect($('.download-panel.outdated')?.textContent).toContain('Вышла новая версия словаря · 5 МБ');
    expect($('button.download')?.textContent).toBe(texts.db.update);
    expect($('#search')).not.toBeNull();
  });

  it('keeps the query in the hash and puts it back in the field', async () => {
    await start(fakeDatabase({ saved: SAMPLE }).db);
    const input = document.querySelector<HTMLInputElement>('#search')!;
    input.value = 'ספר ';
    input.dispatchEvent(new Event('input'));
    expect(window.location.hash).toBe('#/?q=%D7%A1%D7%A4%D7%A8');
    stop();
    await start(fakeDatabase({ saved: SAMPLE }).db);
    expect(document.querySelector<HTMLInputElement>('#search')?.value).toBe('ספר');
  });
});

describe('the tabs', () => {
  it('mark the current tab, none on the settings', async () => {
    await start(fakeDatabase({ saved: SAMPLE }).db);
    expect(currentTabs()).toEqual(['dictionary']);
    await go('#/cards');
    expect(currentTabs()).toEqual(['cards']);
    expect($('h1')?.textContent).toBe(texts.tabs.cards);
    expect($('.hint')?.textContent).toBe(texts.soon);
    await go('#/settings');
    expect(currentTabs()).toEqual([]);
  });
});

describe('the settings', () => {
  it('save the transliteration switch', async () => {
    await start(fakeDatabase().db);
    await go('#/settings');
    const box = document.querySelector<HTMLInputElement>('input[name="translit"]')!;
    expect(box.checked).toBe(true);
    box.checked = false;
    box.dispatchEvent(new Event('change'));
    expect(loadSettings(storage).translit).toBe(false);
  });

  it('remove the dictionary after asking under the button, then offer the download again', async () => {
    const fake = fakeDatabase({ saved: SAMPLE });
    await start(fake.db);
    await go('#/settings');
    expect($('.db-info')?.textContent).toBe(`${counted(SAMPLE.words.length, texts.words)} на этом устройстве.`);
    click('button.reset');
    expect($('.reset-confirm')?.hidden).toBe(false);
    expect($('.reset-confirm p')?.textContent).toBe(texts.settings.removeAsk);
    click('button.reset-yes');
    await settle();
    expect(fake.remove).toHaveBeenCalledOnce();
    expect($('.db-info')?.textContent).toBe(texts.settings.dbMissing);
    expect(button('button.reset')).toHaveProperty('disabled', true);
    await go('#/');
    expect($('h1')?.textContent).toBe(texts.db.missing);
  });
});

describe('the about page', () => {
  it('gives the version and its date', async () => {
    await start(fakeDatabase().db);
    await go('#/about');
    expect($('.version')?.textContent).toBe('Версия 1.2.3 от 09.12.2026');
  });
});
