# Словарь иврита — a frequency dictionary of Hebrew

[Русская версия](README.ru.md)

A frequency dictionary of modern Hebrew for Russian speakers: the most
frequent words of film and series subtitles, with nikud, forms, roots,
models, examples and pictures. The interface is in Russian only. A static
app that works offline (PWA): <https://dmitryweiner.github.io/hebrew-dictionary/>.

Version 1.0 had the first thousand words; version 1.2 has 10 108 (the 3 000
planned for 1.1 went out with it).

## What is inside

- **The dictionary**, downloaded once with its size shown (about 3.3 MB),
  then offline. A new version is offered, never downloaded silently: «Вышла
  новая версия словаря: 3 000 слов, из них 2 000 новых · [Обновить]».
- **Search** by any Hebrew form, with or without nikud and after prefixes
  (בבית finds בַּיִת, אכלתי finds לֶאֱכֹל), in Russian, by the sound in
  Cyrillic (шалом, бевакаша) or by root (כתב, כ־ת־ב).
- **A word's card**: the headword with nikud and in plene spelling, the
  transliteration and the sound; part of speech, gender, rank; the senses;
  the root, the binyan, the model (mishkal) with what it means; the forms —
  a verb's tenses and imperative, a noun's plural, constructs and
  possessives, an adjective's four forms, a preposition's persons — each
  spoken; two examples with their translation.
- **A root's words**, grouped: the verbs by binyan, the nouns, the
  adjectives. **A binyan's verbs**, the 100 most frequent. **The models**:
  the patterns of nouns and adjectives, participles and suffixes, each with
  its words.
- **The menorah of the binyanim**: the seven binyanim, their meaning and
  features, the model forms on פ־ע־ל and examples; it works before the
  dictionary is downloaded.
- **My cards**: a star on any word; the games can ask only them.
- **Meeting the words** by frequency, ten and then five at a time: «Понятно»,
  «Уже знаю», or a star. A game never asks a word you have not met.
- **Three games**, ten tasks a round: Hebrew → Russian, Russian → Hebrew,
  and writing the word in Hebrew. A word is learned after three right
  answers in a row; ten more words open once 80 % are learned. The results
  and a retry of the mistakes end a round; the progress page shows each
  game's accuracy and its hardest words.
- **Settings**: nikud or plene spelling, Cyrillic transliteration, moving on
  after a right answer, rude words in the games (off). The sound is the
  system's Hebrew voice, the best one by default (an iPhone's downloaded
  enhanced Carmit over the standard one) or the one chosen; the settings
  tell how to install one or download a better one.
- **A mistake in a word?** The card's «Нашли ошибку?» opens a GitHub issue
  or a letter with the word filled in.

## Use

Open the app and press «Скачать»: from then on it works offline. On a
phone, install it from the browser's menu («Добавить на главный экран» or
«Установить приложение»). Your cards and progress are kept in this browser
only.

## Development

```sh
fnm use            # Node from .node-version
npm ci
npm run dev        # dev server
npm run check      # typecheck, lint, unit tests
npm run smoke      # browser smoke (Playwright); -- --preview for the build and offline mode
npm run build      # → dist/
```

See [AGENTS.md](AGENTS.md) for the layout, the conventions and the data
scripts, [docs/](docs/) for the documentation, and
[the plan](plans/2026-12-09-hebrew-dictionary.md) (in Russian) for the
decisions behind it.

## How the dictionary is made

The words and their order come from the frequencies of subtitles; nikud and
forms from Wiktionary and hebrew-verbs, checked against Hspell. The
translations, examples, pictures and models are written by language models
(Claude, and GPT through Codex for the words after 3 000), checked by scripts against the words' forms, and a person
reviewed a random hundred words (the verbs' translations and pictures come
from hebrew-verbs). How: [docs/data.md](docs/data.md).

Sources:

- [FrequencyWords](https://github.com/hermitdave/FrequencyWords), the
  OpenSubtitles 2018 Hebrew list (CC BY-SA 4.0) — the words and their order;
- [English Wiktionary](https://en.wiktionary.org/) through
  [kaikki.org](https://kaikki.org/) (CC BY-SA) — nikud, stress, roots,
  gender, the forms of nouns and adjectives;
- [hebrew-verbs](https://github.com/dmitryweiner/hebrew-verbs) (CC BY-SA
  4.0) — the verbs' forms, translations and pictures, the menorah;
- [Twemoji](https://github.com/jdecked/twemoji) (CC BY 4.0) — copies of the
  newer emoji for phones whose font lacks them, in `public/twemoji.json`.

Used by the build scripts only, nothing of them ships with the app:
[Hspell](http://hspell.ivrix.org.il/) (AGPL-3.0) — spelling without nikud;
the [Dicta](https://dicta.org.il/) models (CC BY 4.0) — the lemmas of the
subtitles for the frequencies, nikud to check the examples; Igor Markin's
[frequency list](https://github.com/igor-markin/hebrew-frequency-list-2026)
(CC BY-NC 4.0) — a check of our ranking. Thank you!

The app shows the same on its page «О приложении» (`#/about`).

## License

Code: [GPL-3.0-or-later](LICENSE). The dictionary's data (`data/`,
`src/data/`): CC BY-SA 4.0.
