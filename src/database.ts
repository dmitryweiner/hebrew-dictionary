// The downloaded dictionary (decision 3): the user starts the download, sees
// its size and progress; the file is kept in Cache Storage under a name of
// its own, not in the service worker's precache, and works offline. A new
// build with a new dictionary has a new file URL: the saved one is then
// "outdated" and still read until the user updates it. Once a dictionary is
// saved, the browser is asked to keep the storage (decision 58).

import { parseDictionary, type Dictionary } from './dictionary';

/** This build's dictionary file: its URL and size (vite.config.ts). */
export interface DatabaseInfo {
  /** Absolute, as Cache Storage keeps its keys. */
  url: string;
  /** The JSON as the browser hands it over, unzipped: the progress counts these. */
  bytes: number;
  /** What travels over the network (GitHub Pages gzips JSON): the size the user is told. */
  gzipBytes: number;
  words: number;
}

export type DatabaseStatus = 'missing' | 'outdated' | 'current';

/** The part of a Cache the database uses. */
export interface CacheLike {
  match(url: string): Promise<Response | undefined>;
  put(url: string, response: Response): Promise<void>;
  keys(): Promise<readonly { url: string }[]>;
  delete(url: string): Promise<boolean>;
}
export interface CacheStorageLike {
  open(name: string): Promise<CacheLike>;
  delete(name: string): Promise<boolean>;
}
export type Fetch = (url: string) => Promise<Response>;
/** Asks the browser not to clear the site's storage (navigator.storage.persist); true when it agrees. */
export type Persist = () => Promise<boolean>;

export interface Database {
  info: DatabaseInfo;
  status(): Promise<DatabaseStatus>;
  /** The saved dictionary: this build's, else an older one; null when none is saved or it does not read. */
  load(): Promise<Dictionary | null>;
  /** Downloads this build's dictionary, saves it and drops older ones. */
  download(onProgress: (loaded: number, total: number) => void): Promise<Dictionary>;
  remove(): Promise<void>;
}

/**
 * Not `${appId}-…`: the service worker deletes every cache with that prefix
 * but its own when a new version activates (src/sw-plugin.ts).
 */
export const CACHE_NAME = `${__APP_ID__}:dictionary`;

async function readAll(response: Response, onProgress: (loaded: number) => void): Promise<string> {
  if (!response.body) return response.text();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- a stream is read chunk after chunk
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onProgress(loaded);
  }
  const all = new Uint8Array(loaded);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(all);
}

/** A saved file's dictionary, or null when there is none or it does not read. */
async function read(response: Response | undefined): Promise<Dictionary | null> {
  if (!response) return null;
  try {
    return parseDictionary(await response.json());
  } catch {
    return null;
  }
}

export function openDatabase({
  info,
  caches,
  fetch,
  persist = async () => false,
}: {
  info: DatabaseInfo;
  caches: CacheStorageLike | null;
  fetch: Fetch;
  persist?: Persist;
}): Database {
  const cache = async () => (caches ? caches.open(CACHE_NAME) : null);

  return {
    info,
    async status() {
      const c = await cache();
      if (!c) return 'missing';
      if (await c.match(info.url)) return 'current';
      return (await c.keys()).length > 0 ? 'outdated' : 'missing';
    },
    async load() {
      const c = await cache();
      if (!c) return null;
      const current = await read(await c.match(info.url));
      if (current) return current;
      for (const { url } of await c.keys()) {
        // oxlint-disable-next-line no-await-in-loop -- the first older file that reads is enough
        const older = await read(await c.match(url));
        if (older) return older;
      }
      return null;
    },
    async download(onProgress) {
      const response = await fetch(info.url);
      if (!response.ok) throw new Error(`${info.url}: ${response.status}`);
      const text = await readAll(response, (loaded) => onProgress(Math.min(loaded, info.bytes), info.bytes));
      const dictionary = parseDictionary(JSON.parse(text));
      const c = await cache();
      if (c) {
        await c.put(info.url, new Response(text, { headers: { 'content-type': 'application/json' } }));
        const older = (await c.keys()).filter(({ url }) => url !== info.url);
        await Promise.all(older.map(({ url }) => c.delete(url)));
        // Not awaited: Firefox asks the user, and a refusal only leaves the storage as it was.
        persist().catch(() => false);
      }
      return dictionary;
    },
    async remove() {
      await caches?.delete(CACHE_NAME);
    },
  };
}

/**
 * navigator.storage.persist: without it Safari clears a site unvisited for 7 days (unless it is on
 * the home screen) and Chrome one short of space, the learner's cards and progress with it.
 */
export function browserPersist(): Persist {
  return async () => (typeof navigator !== 'undefined' && navigator.storage?.persist ? navigator.storage.persist() : false);
}

/** Cache Storage, or null where the browser has none (an insecure page, an old browser). */
export function browserCaches(): CacheStorageLike | null {
  try {
    return typeof window !== 'undefined' && 'caches' in window ? window.caches : null;
  } catch {
    return null;
  }
}
