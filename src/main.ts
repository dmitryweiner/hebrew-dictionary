import './style.css';
import dictionaryUrl from './data/dictionary.json?url';
import { startApp } from './app';
import { browserCaches, browserPersist, openDatabase } from './database';
import { browserEmoji } from './emoji';
import { browserInstaller } from './install';
import { registerServiceWorker } from './pwa';
import { browserSpeaker } from './speech';
import { browserStorage } from './storage';

startApp({
  storage: browserStorage(),
  database: openDatabase({
    // Absolute, as Cache Storage keeps its keys; the sizes are this build's file (vite.config.ts).
    info: { url: new URL(dictionaryUrl, document.baseURI).href, ...__DB__ },
    caches: browserCaches(),
    fetch: (url) => fetch(url),
    persist: browserPersist(),
  }),
  speaker: browserSpeaker(),
  emoji: browserEmoji(document),
  // At once: Chrome sends beforeinstallprompt early, the app must not miss it.
  installer: browserInstaller(window, navigator),
  build: { version: __APP_VERSION__, date: __APP_DATE__ },
});
if (import.meta.env.PROD) registerServiceWorker(navigator, window, document);
