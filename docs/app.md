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
  is then "outdated": the app reads it and offers the new version above the
  search and in the settings, with its word count and the words it adds —
  «Вышла новая версия словаря: 3 000 слов, из них 2 000 новых · 1,2 МБ
  [Обновить]» (decision 57); the update replaces it. The learner's cards and
  statistics are kept by word id; an id the new version lacks is skipped.
- The settings tell the saved word count and remove the dictionary after
  asking under the button.

## Offline and updates

The app shell is precached by the service worker (`src/sw-plugin.ts`); after
the download the dictionary is read from Cache Storage, so the whole app
works offline. A new version takes over at once and the open page reloads
(`src/pwa.ts`, `~/projects/_conventions/pwa.md`).

The dictionary tab offers to install the app (decision 77, `src/install.ts`,
`src/views/install.ts`): under the download panel, above the search once
the dictionary is saved. Where the browser sends `beforeinstallprompt`
(Chrome, Edge, Android) «Установить» shows its prompt; on an iPhone or iPad,
whose Safari has none, the offer tells how: «Поделиться» → «На экран
„Домой“»; elsewhere (Firefox on a desktop) and in the installed app there
is no offer. «Не сейчас» («Понятно»), a declined prompt or an install end
it for good: the answer is kept in the storage (`install`).

Once the dictionary is saved (downloaded or updated), the app asks the
browser to keep the site's storage (`navigator.storage.persist()`, decision
58): otherwise Safari clears a site unvisited for 7 days unless it is on the
home screen, and Chrome one short of space — the dictionary, the cards and
the progress with it. Only after the user's click, as Firefox asks the user;
the answer is not awaited, and a refusal changes nothing.

## Navigation

Five tabs — Словарь, Карточки, Игры, Биньяны, Модели — in a panel at the
bottom of a phone's screen and as links in the header from 720 px; the
header starts with the logo — the app's icon inline, a link to the search,
its name for a screen reader (decision 79) — and ends with the settings
(⚙). Every page has its hash (`src/routes.ts`):

| Hash                 | Page                               | Tab      |
| -------------------- | ---------------------------------- | -------- |
| `#/`, `#/?q=…`       | the search and its query           | Словарь  |
| `#/word/<id>`        | a word's card                      | Словарь  |
| `#/root/<letters>`   | a root's bush                      | Словарь  |
| `#/binyan/<binyan>`  | a binyan's 100 most frequent verbs | Биньяны  |
| `#/menorah`          | the menorah of the binyanim        | Биньяны  |
| `#/menorah/<binyan>` | the menorah and a binyan's card    | Биньяны  |
| `#/models`           | the models by kind                 | Модели   |
| `#/models/<pattern>` | a model's page: its words by rank  | Модели   |
| `#/cards`            | my cards                           | Карточки |
| `#/games`            | the games: source, meeting, games  | Игры     |
| `#/games/meet`       | the meeting with the words         | Игры     |
| `#/games/<game>`     | a round of he-ru, ru-he or write   | Игры     |
| `#/games/progress`   | each game's progress               | Игры     |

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
- **Cyrillic** — Russian and a transliteration at once (decision 75). A
  translation by the start of its words, without case and ё; a
  transliteration compared loosely (`looseTranslit`: no stress, ь, ъ, й or
  hyphen, ё and э as е, the Latin h of ה as х, a doubled letter once — so
  «лихьот» and «лиhьо́т» are one). In order: a translation that is the
  query; a headword, then a form, that sounds so (a form tells which, as
  above); a translation that starts with it, then a word inside one; the
  forms that start with it, by rank. A Russian word that is also a sound
  («ад» — עַד, «рак» — רַק) shows the translation first.
- Without a query the page shows only the hint. There is no model to choose
  (decision 74): a model's words are on its page, a binyan's verbs on its own.

The index (every form's spellings, the roots, the translations) is built
once per downloaded dictionary, on the first page that needs it: ~210 ms
for 10 104 words on an M1 Max (~65 ms for 3000, ~25 ms for 1000); the
transliterations' part at the first Cyrillic query, ~125 ms more. A phone
is several times slower; what to do about it is
`plans/2026-12-16-search-speed.md`.

Lists show 50 words, «Показать ещё»
the next 50.

## A word's card

Laid out so the translation is found at a glance (decision 72), top down:

- the headword's block: the headword with nikud large and 🔊; under it in
  one line its transliteration and plene spelling («се́фер · ספר»); a
  verb's dictionary form (past 3ms) with its sound; part of speech, gender,
  rank small; at its end the star (☆/★, its words for a screen reader) and
  the picture (its emoji, `data/pictures.tsv`; a Twemoji copy where the
  font lacks it, below); under a line, the senses large — numbered only
  when there are several — with their notes;
- the examples with 🔊;
- tiles: the root (a link to its bush, with the count of its other words),
  the binyan (to its verbs), the model (to its page, with what it means,
  the whole row);
- the forms in tables with 🔊 — a verb's four tenses with the literary
  future small, a noun's numbers and constructs with its possessives
  folded, an adjective's four forms, a preposition's persons.

From 960 px the page widens to 1080 px and the forms are a column of their
own beside the rest. «← К поиску» returns to the last search. The star adds
the word to my cards; a word marked «Уже знаю»
says so, with «Снять» (`docs/games.md`). The transliteration and the nikud
follow the settings; without nikud the headword is its plene spelling,
and the examples keep their nikud (they have no plene spelling). At the
bottom, «Нашли ошибку? Напишите на GitHub или на почту»: a new GitHub issue
(decision 60) or a letter to the author (`mailto:`, decision 76), the word
in its title and the card's address in its text.

## Pictures

A word's picture is up to three emoji (decision 37). An emoji of Emoji 12.0
and later is missing from the fonts of Android 9, iOS 13.1 and older, so the
app draws each emoji on a canvas (`src/emoji.ts`, as in hebrew-verbs) and
puts the Twemoji copy of one the font lacks in its place, from
`public/twemoji.json`, loaded only then and precached with the app
(decision 59; how the copies are made: `docs/data.md`, "The emoji copies").
An older emoji the font lacks stays as text.

## Speech

🔊 says a text with the system's Hebrew voice (`speechSynthesis`,
`src/speech.ts`). Without one the buttons are disabled, a line leads to the
settings, and the settings tell how to install a voice on each system.

The Hebrew voices are listed best first (decisions 83–84,
`plans/2026-12-16-voice-settings.md`): Apple's premium and enhanced voices,
a natural (online) one, an unknown one, Apple's standard (compact) one.
Apple has one Hebrew voice, Carmit, in a standard quality and a downloaded
enhanced one, told apart by the `voiceURI` only
(`com.apple.voice.enhanced.he-IL.Carmit`). The best speaks unless the
learner chose another in the settings; a chosen voice that is gone gives
way to the best. While only a standard voice is there, the settings tell
how to download the enhanced Carmit on an iPhone, an iPad or a Mac
(decision 85).

## Settings and storage

The settings (⚙, decision 87) are groups, as a phone's settings: «Вид» (the
transliteration, the nikud — the whole app but the menorah and the
examples), «Озвучка» (the voice: a choice when there are several, its name
and quality when one; «🔊 Послушать»; a better voice or how to install
one), «Игры» (moving on after a right answer, the rude words, off; the
progress page; the games' progress reset), «Словарь» (the word count, a new
version's offer, the removal). A switch is a row: its label and a hint,
the switch at the end. Everything the learner does — the
settings, the cards, the words met and known, the games' statistics, the
answer to the offer to install —
lives in one versioned key of `localStorage` (`src/storage.ts`,
`docs/games.md`, "Storage"); the dictionary itself in Cache Storage.

## The about page

`#/about` (the footer's «Источники и лицензии»;
decision 56): what the app is and how many words the dictionary has, how
it was made — the words and their order from the subtitles' frequencies,
nikud and forms from Wiktionary and hebrew-verbs checked against Hspell,
the translations, examples, pictures and models written by the language
models Claude and GPT (Codex), checked by scripts and, on a random hundred words, by a
person —, the sources with what each gave and the license of each whose
data ships (the build-only ones are marked so, Igor Markin's list is
thanked), the licenses of the data and the code, the source code, the
issues and the author's mail for a mistake, the version and its date.
