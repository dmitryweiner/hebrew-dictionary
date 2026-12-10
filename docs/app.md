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

Five tabs — Словарь, Карточки, Игры, Биньяны, Модели — in a panel at the
bottom of a phone's screen and as links in the header from 720 px; the
settings (⚙) are in the header. Every page has its hash (`src/routes.ts`):

| Hash                   | Page                               | Tab      |
| ---------------------- | ---------------------------------- | -------- |
| `#/`, `#/?q=…&model=…` | the search, its query and model    | Словарь  |
| `#/word/<id>`          | a word's card                      | Словарь  |
| `#/root/<letters>`     | a root's bush                      | Словарь  |
| `#/binyan/<binyan>`    | a binyan's 100 most frequent verbs | Биньяны  |
| `#/menorah`            | the menorah of the binyanim        | Биньяны  |
| `#/menorah/<binyan>`   | the menorah and a binyan's card    | Биньяны  |
| `#/models`             | the models by kind                 | Модели   |
| `#/models/<pattern>`   | a model's page: its words by rank  | Модели   |
| `#/cards`              | my cards                           | Карточки |
| `#/games`              | the games: source, meeting, games  | Игры     |
| `#/games/meet`         | the meeting with the words         | Игры     |
| `#/games/<game>`       | a round of he-ru, ru-he or write   | Игры     |
| `#/games/progress`     | each game's progress               | Игры     |

The pages that need the dictionary show the download panel until it is
saved; the menorah does not need it (`docs/menorah.md`). A game and the
meeting hide the tabs and the settings. The settings (`#/settings`, ⚙) and
the about page (`#/about`, the footer's link) have no tab. The cards and
games: `docs/games.md`. The decisions behind the pages:
`plans/2026-12-10-stage3-dictionary.md`,
`plans/2026-12-10-stage4-menorah.md`, `plans/2026-12-10-stage5-games.md`.

## The search

One field; the kind of query is told by its letters (`src/search.ts`):

- **Hebrew** — any form (`src/forms.ts` lists a word's forms with their
  places), its plene spelling or its letters without nikud, final letters
  as regular ones. In order: the words whose headword or form the query is
  (the headword first, a plene spelling before a match of the letters
  without nikud only); the same after the prefixes ו, ש/כש, מ ל ב כ, ה
  (בבית → בַּיִת); the words of that root; the forms that start with it —
  each by rank. A word found by another form tells it small:
  «סְפָרִים · мн. ч.», «ב־ + בַּיִת».
- **A root** with separators (כ־ת־ב, כ.ת.ב) — its words only.
- **Russian** — by the start of a word of a translation, without case and
  ё: a whole translation, then its start, then a word inside.
- **The model** under the field narrows the query to a binyan's verbs or a
  pattern's words; with an empty query it lists them all by rank. Without a
  query and a model the page shows only the hint.

The index (every form's spellings, the roots, the translations) is built
once per downloaded dictionary, on the first page that needs it: ~25 ms for
the first thousand words on an M1 Max. Lists show 50 words, «Показать ещё»
the next 50.

## A word's card

The picture (its emoji, `data/pictures.tsv`), the headword with nikud large
and its plene spelling, 🔊, a verb's dictionary form (past 3ms); part of
speech, gender, rank; the senses with their notes; the root (a link to its
bush, with the count of its other words), the binyan (to its verbs), the
model (to its page, with what it means); the forms in tables with 🔊 — a
verb's four tenses with the literary future small, a noun's numbers and
constructs with its possessives folded, an adjective's four forms, a
preposition's persons; the examples with 🔊. «← К поиску» returns to the
last search. The star adds the word to my cards; a word marked «Уже знаю»
says so, with «Снять» (`docs/games.md`). The transliteration and the nikud
follow the settings; without nikud the headword is its plene spelling,
and the examples keep their nikud (they have no plene spelling).

## Speech

🔊 says a text with the system's Hebrew voice (`speechSynthesis`,
`src/speech.ts`). Without one the buttons are disabled, a line leads to the
settings, and the settings tell how to install a voice on each system.

## Settings and storage

The settings (⚙): the transliteration, the nikud (the whole app but the
menorah and the examples), moving on after a right answer, the rude words
in the games (off), the Hebrew voice, the downloaded dictionary and its
removal, the games' progress reset. Everything the learner does — the
settings, the cards, the words met and known, the games' statistics —
lives in one versioned key of `localStorage` (`src/storage.ts`,
`docs/games.md`, "Storage"); the dictionary itself in Cache Storage.
