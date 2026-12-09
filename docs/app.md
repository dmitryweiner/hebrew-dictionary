# The app

## The dictionary's download

The dictionary is a file of its own (`src/data/dictionary.json`, emitted as
`assets/dictionary-<hash>.json`), downloaded when the user presses «Скачать»
(plan, decision 3), not silently with the app:

- The panel tells the word count and the size that travels (gzip, as GitHub
  Pages serves JSON); both come from the build (`__DB__`, `vite.config.ts`).
- The progress bar counts the bytes the browser hands over — unzipped — and
  shows them as a share of the zipped size: «Скачано 2,5 МБ из 5 МБ».
- A failed download says so and offers «Попробовать ещё раз».
- The file is checked (`parseDictionary`) and kept in Cache Storage under
  `hebrew-dictionary:dictionary`. The service worker neither precaches it
  (`exclude` of its plugin) nor deletes it: it deletes only its own
  `hebrew-dictionary-<version>` caches.
- A new build with a changed dictionary has a new file name. The saved file
  is then "outdated": the app reads it and offers «Обновить» above the
  search; the update replaces it.
- The settings tell the saved word count and remove the dictionary after
  asking under the button.

## Offline and updates

The app shell is precached by the service worker (`src/sw-plugin.ts`); after
the download the dictionary is read from Cache Storage, so the whole app
works offline. A new version takes over at once and the open page reloads
(`src/pwa.ts`, `~/projects/_conventions/pwa.md`).

## Navigation

Four tabs — Словарь, Карточки, Игры, Биньяны — in a panel at the bottom of a
phone's screen and as links in the header from 720 px; the settings (⚙) are
in the header. The dictionary's query lives in the hash (`#/?q=…`).
