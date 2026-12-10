import './style.css';
import dictionaryUrl from './data/dictionary.json?url';
import { startApp } from './app';
import { browserCaches, openDatabase } from './database';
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
  }),
  speaker: browserSpeaker(),
  build: { version: __APP_VERSION__, date: __APP_DATE__ },
});
if (import.meta.env.PROD) registerServiceWorker(navigator, window, document);
