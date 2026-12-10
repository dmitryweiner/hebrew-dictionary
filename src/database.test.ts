import { describe, expect, it, vi } from 'vitest';
import { CACHE_NAME, openDatabase, type CacheLike, type CacheStorageLike, type DatabaseInfo } from './database';

const DICT = JSON.stringify({
  version: 'v2',
  words: [
    {
      id: 'ספר',
      rank: 1,
      pos: 'noun',
      lemma: { nikud: 'סֵפֶר', plain: 'ספר', translit: 'се́фер' },
      senses: [{ ru: ['книга'] }],
      examples: [],
    },
  ],
});
const OLD = DICT.replace('"v2"', '"v1"');
const URL_V1 = 'https://example.org/app/assets/dictionary-v1.json';
const URL_V2 = 'https://example.org/app/assets/dictionary-v2.json';
const INFO: DatabaseInfo = { url: URL_V2, bytes: new TextEncoder().encode(DICT).byteLength, gzipBytes: 100, words: 1 };

/** Cache Storage in memory: cache name → url → body. */
function memoryCaches() {
  const stores = new Map<string, Map<string, string>>();
  const caches: CacheStorageLike = {
    async open(name) {
      const store = stores.get(name) ?? new Map<string, string>();
      stores.set(name, store);
      const cache: CacheLike = {
        match: async (url) => (store.has(url) ? new Response(store.get(url)) : undefined),
        put: async (url, response) => void store.set(url, await response.text()),
        keys: async () => [...store.keys()].map((url) => ({ url })),
        delete: async (url) => store.delete(url),
      };
      return cache;
    },
    delete: async (name) => stores.delete(name),
  };
  return { caches, stores };
}

/** A response whose body arrives in chunks of `size` bytes. */
function chunked(text: string, size: number, status = 200): Response {
  const bytes = new TextEncoder().encode(text);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let at = 0; at < bytes.length; at += size) controller.enqueue(bytes.slice(at, at + size));
      controller.close();
    },
  });
  return new Response(stream, { status });
}

describe('the dictionary database', () => {
  it('keeps its cache apart from the service worker, which deletes its own older caches', () => {
    expect(CACHE_NAME.startsWith(`${__APP_ID__}-`)).toBe(false);
    expect(CACHE_NAME).toContain(__APP_ID__);
  });

  it('is missing until downloaded, then current and readable', async () => {
    const { caches } = memoryCaches();
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () => chunked(DICT, 40));
    const db = openDatabase({ info: INFO, caches, fetch });
    expect(await db.status()).toBe('missing');
    expect(await db.load()).toBeNull();

    const progress: [number, number][] = [];
    const dict = await db.download((loaded, total) => progress.push([loaded, total]));
    expect(fetch).toHaveBeenCalledWith(URL_V2);
    expect(dict.version).toBe('v2');
    expect(progress.length).toBeGreaterThan(2);
    expect(progress.at(-1)).toEqual([INFO.bytes, INFO.bytes]);
    expect(progress.every(([a], i) => i === 0 || a > progress[i - 1]![0])).toBe(true);

    expect(await db.status()).toBe('current');
    expect((await db.load())?.words[0]?.lemma.translit).toBe('се́фер');
  });

  it('reads an older build’s dictionary until the new one is downloaded, then drops it', async () => {
    const { caches, stores } = memoryCaches();
    await (await caches.open(CACHE_NAME)).put(URL_V1, new Response(OLD));
    const db = openDatabase({ info: INFO, caches, fetch: async () => chunked(DICT, 1000) });
    expect(await db.status()).toBe('outdated');
    expect((await db.load())?.version).toBe('v1');
    await db.download(() => {});
    expect([...stores.get(CACHE_NAME)!.keys()]).toEqual([URL_V2]);
    expect((await db.load())?.version).toBe('v2');
  });

  it('saves nothing when the download fails or the file is not a dictionary', async () => {
    const { caches } = memoryCaches();
    const failed = openDatabase({ info: INFO, caches, fetch: async () => chunked('', 10, 404) });
    await expect(failed.download(() => {})).rejects.toThrow('404');
    const broken = openDatabase({ info: INFO, caches, fetch: async () => chunked('{"version":"x"}', 10) });
    await expect(broken.download(() => {})).rejects.toThrow('not a dictionary');
    expect(await broken.status()).toBe('missing');
  });

  it('takes a saved file that does not read for none', async () => {
    const { caches } = memoryCaches();
    await (await caches.open(CACHE_NAME)).put(URL_V2, new Response('{"broken'));
    expect(await openDatabase({ info: INFO, caches, fetch: vi.fn<(url: string) => Promise<Response>>() }).load()).toBeNull();
  });

  it('removes the saved dictionary', async () => {
    const { caches } = memoryCaches();
    const db = openDatabase({ info: INFO, caches, fetch: async () => chunked(DICT, 1000) });
    await db.download(() => {});
    await db.remove();
    expect(await db.status()).toBe('missing');
  });

  it('still downloads where the browser has no Cache Storage, keeping nothing', async () => {
    const persist = vi.fn<() => Promise<boolean>>(async () => true);
    const db = openDatabase({ info: INFO, caches: null, fetch: async () => chunked(DICT, 1000), persist });
    expect((await db.download(() => {})).version).toBe('v2');
    expect(await db.status()).toBe('missing');
    expect(persist).not.toHaveBeenCalled();
  });

  it('asks the browser to keep its storage once the dictionary is saved (decision 58)', async () => {
    const { caches } = memoryCaches();
    const persist = vi.fn<() => Promise<boolean>>(async () => true);
    const db = openDatabase({ info: INFO, caches, fetch: async () => chunked(DICT, 1000), persist });
    await db.status();
    await db.load();
    expect(persist).not.toHaveBeenCalled();
    await db.download(() => {});
    expect(persist).toHaveBeenCalledOnce();
  });

  it('neither waits for the answer nor fails when the browser refuses', async () => {
    const { caches } = memoryCaches();
    const never = openDatabase({ info: INFO, caches, fetch: async () => chunked(DICT, 1000), persist: () => new Promise(() => {}) });
    expect((await never.download(() => {})).version).toBe('v2');
    const refused = openDatabase({
      info: INFO,
      caches,
      fetch: async () => chunked(DICT, 1000),
      persist: async () => Promise.reject(new Error('no')),
    });
    expect((await refused.download(() => {})).version).toBe('v2');
    expect(await refused.status()).toBe('current');
  });
});
