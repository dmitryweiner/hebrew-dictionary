// The app: reads the saved dictionary, keeps the settings and shows the view
// of the current hash route (src/routes.ts), marking its tab in the panel.

import type { Database, DatabaseStatus } from './database';
import type { Dictionary } from './dictionary';
import { routeOf, tabOf, type Route } from './routes';
import { loadSettings, saveSettings, type KeyValueStorage } from './storage';
import { texts } from './texts';
import { aboutView } from './views/about';
import type { AppContext, Build, View } from './views/context';
import { dictionaryView } from './views/dictionary';
import { settingsView } from './views/settings';
import { soonView } from './views/soon';

export interface AppOptions {
  storage: KeyValueStorage | null;
  database: Database;
  build: Build;
}

function required<T extends Element>(selector: string, type: abstract new () => T): T {
  const el = document.querySelector(selector);
  if (!(el instanceof type)) throw new Error(`index.html has no ${selector}`);
  return el;
}

function viewOf(route: Route): View {
  if (route.page === 'cards') return soonView(texts.tabs.cards);
  if (route.page === 'games') return soonView(texts.tabs.games);
  if (route.page === 'menorah') return soonView(texts.tabs.menorah);
  if (route.page === 'settings') return settingsView;
  if (route.page === 'about') return aboutView;
  return dictionaryView(route.query);
}

/** Starts the app on the current page; returns a function that clears it. */
export function startApp({ storage, database, build }: AppOptions): () => void {
  const root = required('#app', HTMLElement);
  const tabs = [...document.querySelectorAll<HTMLAnchorElement>('.tabs a[data-tab]')];
  let settings = loadSettings(storage);
  let dictionary: Dictionary | null = null;
  let status: DatabaseStatus = 'missing';
  let stopView: (() => void) | undefined;
  let ready = false;
  let stopped = false;

  const ctx: AppContext = {
    dictionary: () => dictionary,
    db: {
      info: database.info,
      status: () => status,
      async download(onProgress) {
        const downloaded = await database.download(onProgress);
        if (stopped) return;
        dictionary = downloaded;
        status = 'current';
        show();
      },
      async remove() {
        await database.remove();
        if (stopped) return;
        dictionary = null;
        status = 'missing';
        show();
      },
    },
    settings: () => settings,
    saveSettings(next) {
      settings = next;
      saveSettings(storage, settings);
    },
    build,
  };

  function show() {
    if (!ready || stopped) return;
    const route = routeOf(window.location.hash);
    const tab = tabOf(route);
    for (const link of tabs) {
      if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    stopView?.();
    document.documentElement.scrollTop = 0;
    stopView = viewOf(route)(root, ctx);
  }

  database
    .load()
    .then(async (saved) => {
      dictionary = saved;
      status = saved ? await database.status() : 'missing';
    })
    .catch((error: unknown) => console.warn(error))
    .finally(() => {
      ready = true;
      show();
    });

  window.addEventListener('hashchange', show);
  return () => {
    stopped = true;
    stopView?.();
    window.removeEventListener('hashchange', show);
    root.replaceChildren();
  };
}
