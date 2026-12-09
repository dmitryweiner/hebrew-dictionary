/** The package name, injected by Vite (`define` in vite.config.ts): the storage key and the caches' prefix. */
declare const __APP_ID__: string;
/** The package version. */
declare const __APP_VERSION__: string;
/** The date of the last commit that changed what ships, YYYY-MM-DD (vite.config.ts). */
declare const __APP_DATE__: string;
/** The dictionary file of this build (src/data/dictionary.json): its size raw and gzipped, its word count. */
declare const __DB__: { bytes: number; gzipBytes: number; words: number };
