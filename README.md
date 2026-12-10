# Словарь иврита — a frequency dictionary of Hebrew

A frequency dictionary of modern Hebrew for Russian speakers (the interface
is in Russian): the ~10 000 most frequent words of film and series subtitles,
each with nikud and the plene spelling, gender, root, binyan, forms,
examples and a picture; search by Hebrew (any form), Russian or root; the
words of a root, the words' models (mishkalim), the binyanim's menorah,
your own cards and games.

Work in progress (`plans/2026-12-09-hebrew-dictionary.md`): the first
thousand words with the search (by any form, Russian, root, model), the
word's card, a root's words, a binyan's verbs, the models, the menorah of
the binyanim, your own cards, the meeting with the words by frequency and
three games (Hebrew → Russian, Russian → Hebrew, write it in Hebrew) with
their progress (`docs/games.md`).

## Use

Open the app, press «Скачать» to download the dictionary (a few megabytes,
once): from then on it works offline. On a phone, install it from the
browser's menu («На главный экран» / «Установить приложение»).

## Development

Node.js from `.node-version`.

```sh
npm ci
npm run dev       # dev server
npm run check     # typecheck, lint, unit tests
npm run smoke     # browser smoke (Playwright); -- --preview for the build and offline mode
```

The data scripts and their sources: `AGENTS.md`, "Data scripts".

## Sources and licences

Code: GPL-3.0-or-later. The dictionary's data: CC BY-SA 4.0 — word
frequencies from OpenSubtitles (FrequencyWords, CC BY-SA 4.0), nikud and
forms checked against the English Wiktionary (CC BY-SA), the verbs and
the menorah of the binyanim of
[hebrew-verbs](https://github.com/dmitryweiner/hebrew-verbs). Build tools
only, nothing of them ships: Hspell (AGPL), the Dicta models (CC BY 4.0),
Igor Markin's frequency list (CC BY-NC 4.0, used to check the ranking).
