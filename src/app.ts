// The app: reads the saved dictionary, keeps the settings, the learner's
// cards and games and the last search, and shows the view of the current
// hash route (src/routes.ts), marking its tab in the panel; a game and a
// meeting hide the tabs.

import type { Database, DatabaseStatus } from './database';
import type { Dictionary } from './dictionary';
import type { EmojiSupport } from './emoji';
import { noInstaller, type Installer } from './install';
import { frequencyPool, gameWords } from './games';
import { isExercise, routeOf, tabOf, type Route } from './routes';
import { answer, type Random } from './selection';
import type { Speaker } from './speech';
import { emptyGameStats } from './stats';
import { loadState, saveState, type InstallAnswer, type KeyValueStorage } from './storage';
import { aboutView } from './views/about';
import { binyanView } from './views/binyan';
import { cardsView } from './views/cards';
import type { AppContext, Build, View } from './views/context';
import { dictionaryView } from './views/dictionary';
import { gameView } from './views/game';
import { gamesView } from './views/games';
import { meetingView } from './views/meeting';
import { menorahView } from './views/menorah';
import { modelsView, modelView } from './views/models';
import { progressView } from './views/progress';
import { rootView } from './views/root';
import { settingsView } from './views/settings';
import { wordView } from './views/word';

export interface AppOptions {
  storage: KeyValueStorage | null;
  database: Database;
  speaker: Speaker;
  emoji: EmojiSupport;
  installer?: Installer;
  now?: () => number;
  random?: Random;
  build: Build;
}

function required<T extends Element>(selector: string, type: abstract new () => T): T {
  const el = document.querySelector(selector);
  if (!(el instanceof type)) throw new Error(`index.html has no ${selector}`);
  return el;
}

function viewOf(route: Route): View {
  if (route.page === 'word') return wordView(route.id);
  if (route.page === 'root') return rootView(route.root);
  if (route.page === 'binyan') return binyanView(route.binyan);
  if (route.page === 'models') return modelsView;
  if (route.page === 'model') return modelView(route.model);
  if (route.page === 'cards') return cardsView();
  if (route.page === 'games') return gamesView();
  if (route.page === 'meet') return meetingView();
  if (route.page === 'game') return gameView(route.game);
  if (route.page === 'progress') return progressView();
  if (route.page === 'menorah') return menorahView(route.binyan);
  if (route.page === 'settings') return settingsView;
  if (route.page === 'about') return aboutView;
  return dictionaryView(route.query);
}

/** Starts the app on the current page; returns a function that clears it. */
export function startApp({
  storage,
  database,
  speaker,
  emoji,
  installer = noInstaller,
  now = Date.now,
  random = Math.random,
  build,
}: AppOptions): () => void {
  const root = required('#app', HTMLElement);
  const tabs = [...document.querySelectorAll<HTMLAnchorElement>('.tabs a[data-tab]')];
  const state = loadState(storage);
  speaker.choose(state.settings.voice);
  const save = () => saveState(storage, state);
  let dictionary: Dictionary | null = null;
  let status: DatabaseStatus = 'missing';
  let lastSearch = '#/';
  let stopView: (() => void) | undefined;
  let ready = false;
  let stopped = false;
  const installWatchers = new Set<() => void>();
  const answerInstall = (choice: InstallAnswer) => {
    state.install = choice;
    save();
    for (const w of installWatchers) w();
  };
  installer.listen((installed) => {
    if (installed) answerInstall('installed');
    else for (const w of installWatchers) w();
  });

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
    install: {
      way: () => (state.install ? null : installer.way()),
      async prompt() {
        answerInstall((await installer.prompt()) ? 'installed' : 'dismissed');
      },
      dismiss: () => answerInstall('dismissed'),
      watch(listener) {
        installWatchers.add(listener);
        return () => installWatchers.delete(listener);
      },
    },
    settings: () => state.settings,
    saveSettings(next) {
      state.settings = next;
      speaker.choose(next.voice);
      save();
    },
    learner: {
      source: () => state.source,
      setSource(source) {
        state.source = source;
        save();
      },
      cards: () => state.cards,
      setCard(id, on) {
        state.cards = [...state.cards.filter((x) => x !== id), ...(on ? [id] : [])];
        save();
      },
      met: () => new Set(state.met),
      setMet(id, on) {
        if (state.met.includes(id) === on) return;
        state.met = on ? [...state.met, id] : state.met.filter((x) => x !== id);
        save();
      },
      known: () => new Set(state.known),
      setKnown(id, on) {
        state.known = [...state.known.filter((x) => x !== id), ...(on ? [id] : [])];
        save();
      },
      stats: () => state.stats,
      gameStats: (game) => state.stats[game] ?? emptyGameStats(),
      answer(game, word, correct) {
        // Every answer moves the frequency pool's frontier, a card's too (decision 50).
        const pool = frequencyPool(gameWords(dictionary?.words ?? [], state.settings.rude), new Set(state.known));
        state.stats[game] = answer(pool, state.stats[game] ?? emptyGameStats(), word.id, correct, now());
        save();
      },
      reset(game) {
        if (game) delete state.stats[game];
        else {
          state.stats = {};
          state.met = [];
          state.known = [];
        }
        save();
      },
    },
    lastSearch: () => lastSearch,
    setLastSearch(hash) {
      lastSearch = hash;
    },
    speaker,
    emoji,
    now,
    random,
    build,
  };

  function show() {
    if (!ready || stopped) return;
    const route = routeOf(window.location.hash);
    const tab = tabOf(route);
    document.body.classList.toggle('exercise', isExercise(route));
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
