# Agents guide

Словарь иврита — a frequency dictionary of modern Hebrew for Russian
speakers: the ~10 000 most frequent words of subtitles with nikud, forms,
roots, models, examples and pictures; search by Hebrew (any form), Russian,
root or model, the bush of a root, the words of a model, the binyanim's
menorah, the learner's own cards, a meeting with the words and three
games. A
static, offline-capable web app: TypeScript + Vite, no framework, tests on
Vitest (node and jsdom) and a Playwright smoke. The interface is in Russian
only. Deployed to GitHub Pages. A sibling of `~/projects/hebrew-verbs`,
whose code and verb data it borrows.

The shared conventions behind this setup are in `~/projects/CLAUDE.md` and
`~/projects/_conventions/`; this file is what holds for this repository.

## Plans

- `plans/2026-12-09-hebrew-dictionary.md` — the app plan: decisions,
  stages 0–7; its status at the top says where the work stands.
- `plans/2026-12-09-stage2-data.md` — stage 2: the data of wave 1 (the
  first thousand), decisions 22–26, open items.
- `plans/2026-12-09-stage0-report.md` — stage 0: the data sources checked
  (ranking, Wiktionary, noun forms, spelling and transliteration rules, size).
- `plans/2026-12-10-models.md` — the words' models (mishkalim) the users
  asked for: what a model is, the data of wave 1, the card, the tab and the
  search filter (stage 3); decisions 27–32.
- `plans/2026-12-10-stage3-dictionary.md` — stage 3: the search, a word's
  card, a root's bush, a binyan's verbs, the models tab; decisions 33–40.
- `plans/2026-12-10-stage4-menorah.md` — stage 4: the menorah of the
  binyanim from hebrew-verbs, without the dictionary; decisions 41–45.
- `plans/2026-12-10-stage5-games.md` — stage 5: my cards, the meeting,
  three games from hebrew-verbs, the progress, the nikud and rude-words
  settings; decisions 46–55.
- `plans/2026-12-10-stage6-release.md` — stage 6, release 1.0: the about
  page, a new version's words, the storage kept, the emoji copies, «Нашли
  ошибку?», the README; decisions 56–62.
- `plans/2026-12-15-user-feedback.md` — the users' requests (released in 1.2):
  constructs' nikud, the card's layout, «Назад» in the meeting, the search
  by sound without the model, «Нашли ошибку?» by mail, the offer to
  install, the logo; decisions 71–79.
- `plans/2026-12-10-stage7-wave2.md` — stage 7, wave 2 (up to 3000 words,
  planned as 1.1, released in 1.2): the list's pass, the forms batches
  write where Wiktionary has none, the batches; decisions 63–67.
- `plans/2026-12-15-stage8-wave3.md` — stage 8, wave 3 (up to 10 000
  words, release 1.2): Codex writes the batches (compared with Sonnet), the
  list's pass, verbs the conjugator lacks; decisions 80–82.
- `plans/2026-12-16-voice-settings.md` — the voice's choice the iPhone's
  users asked for (the best voice by default, a choice, a better one to
  download) and the settings in groups; decisions 83–87.
- `plans/2026-12-16-search-speed.md` — the search's start on 10 000 words:
  the measurements, what costs what, the possible solutions (lighter keys,
  a one-pass transliteration, a prebuilt index, building in parts, a
  Worker) and their order.

## Commands

Node.js — the version in `.node-version` (`fnm use`; check `node -v`).

- `npm ci` — install dependencies.
- `npm run dev` — dev server.
- `npm run check` — typecheck + oxlint + prettier + unit tests. Must pass before
  any work is called done.
- `npm run smoke` — browser smoke on the dev server (port 5399): the download
  panel, its progress and the search on a phone, the offer to install on
  the browser's prompt and «Не сейчас» kept, the five tabs at the bottom
  of a phone and in the header of a desktop, the dictionary kept over a
  reload and removed in the settings; the settings in groups with two
  Carmit voices faked, the enhanced one first, a choice that speaks and is
  kept over a reload (phone and desktop); the search by a form and by its sound, a
  noun's and a verb's card, a root's bush, the models and a model's page;
  the menorah without the dictionary, its flames over their arms, a
  binyan's card, an example leading to its card; the games tab, the
  meeting without the tabs, a star into my cards, a round of he-ru and of
  write, the progress; a new version of the dictionary offered with its
  words and updated, a Twemoji copy of an emoji the font lacks, the link to
  report a mistake, the about page; a card's two columns on a desktop; no
  horizontal scroll; `-- --preview`
  builds and also checks offline mode after the download, that the service
  worker does not precache the dictionary but the emoji copies, and that a
  new deploy reaches an open page and keeps the dictionary (port 4399);
  `-- --shots` saves `shots/<viewport>-<screen>.png`.
- `npm run build` — typecheck and build into `dist/`.
- `npm run format` — prettier.
- `npm run icons` — render the PWA PNG icons from `public/icon.svg`.

CI (`.github/workflows/ci.yml`) runs `check` and the preview smoke on every
push and PR; a push to `main` publishes `dist/` to GitHub Pages.

## Data scripts

Run with Node (Python for the model), no npm script; each file's header says
how. They read the downloaded sources in `.cache/` (git-ignored) and write
their results there. A fresh clone first runs `sh scripts/fetch-sources.sh`.

- `scripts/fetch-sources.sh` — FrequencyWords (OpenSubtitles 2018 counts),
  Hspell (its generators' forms in UTF-8), en.wiktionary's Hebrew entries
  (kaikki.org extract), Igor Markin's top 3000 (CC BY-NC: its lemmas and
  parts of speech are used as facts only) into `.cache/dl/`.
- `scripts/fetch-subtitle-sample.sh` — every 80th line of the OpenSubtitles
  2018 Hebrew text, for the lemmatizer.
- `scripts/lemmatize-sample.py` — DictaBERT-joint (Dicta, CC BY 4.0, pinned
  revision; it runs its own code from HuggingFace, decision 13) over the
  sample's distinct lines: each word's prefix, lemma and part of speech in
  context, by parts into `.cache/dicta/`, resumable. Its header sets up the
  venv and the model.
- `scripts/lemma-ranking.mjs` — the lemmas' ranking: the full counts spread
  over lemmas in the proportions DictaBERT gave each form, resolved to the
  dictionaries' lemmas; compared with Markin's list. Writes
  `.cache/lemma-ranking.tsv`.
- `scripts/word-list.mjs` — drafts and refreshes the word list `data/words.tsv`
  (the source of truth: rank, id, part of speech, citation form, ranking
  keys, note) from the ranking; keeps a person's rows (`by hand:`), which
  claim their keys first; `data/not-words.tsv` drops or merges keys; one
  word spelled two ways (שיכנע, שכנע) is one row; `--count 3000 --pool 0`;
  `--todo 1001` prints a new wave's rows for a person's pass, `--decide
<file>` writes the pass (`docs/data.md`, "A new wave's list").
- `scripts/import-verbs.mjs` — the list's verbs from hebrew-verbs (forms,
  Russian) with the imperative from Wiktionary into `data/verbs.json`; a
  verb hebrew-verbs lacks, by its conjugator from Wiktionary's root and
  binyan (read by hebrew-verbs' `wiktionary-flags.mjs`: flags, polel as
  piel), a person's row of `data/roots.tsv` (id, root, binyan, flags)
  winning (`geminate` for a geminate paal or nifal: תַּם, נָמַס; a root with
  rafe for a foreign פ: פֿלרטט); a poal or a five-letter root of another
  shape is listed as missing.
- `scripts/extract-wiktionary.mjs` — what the build takes from Wiktionary for
  the list's words into `data/wiktionary.json` (headword, transcription with
  stress, gender, root, plural, constructs, possessive and preposition
  tables, adjective forms, English glosses); none for a word `data/forms.tsv`
  marks `wiktionary other` (its spelling's entry is another word).
- `scripts/batch-input.mjs` — a batch's input for a subagent: the words
  (`--from 1 --to 100`, or `--next 100` of those without examples, `--skip
100` for the next batch side by side) with
  their forms and what to write; when a word needs a model, the models to
  choose from as its first line. How to run a batch and the rules of its
  answer: `docs/data.md`, "The batches" (each batch only with the user's
  permission, decision 24).
- `scripts/codex-batches.sh` — writes batches with Codex (decision 80): the
  prompt of `docs/data.md` for each input in turn, an existing answer
  skipped, time and tokens to `.cache/batches/codex.log`.
- `scripts/merge-batch.mjs` — checks a batch's answer and merges it into
  `data/` (`ru.tsv`, `examples.tsv`, `pictures.tsv`, `roots.tsv`,
  `models.tsv`, and `forms.tsv` by id and slot: key forms, gender, stress
  where Wiktionary has none), replacing only the fields it writes; `--dry` only checks; `--words` also lists the examples' words
  whose nikud no source knows.
- `scripts/lib/batch-answer.mjs` — reads a batch's plain-text answer (`@id`,
  `ru:`, `ex:`…), keeping only the fields its input asks for.
- `scripts/review-words.mjs` — the review page of a wave (decision 23): a
  random sample (`--seed`, `--count 100`; a new wave's words only with
  `--since main`) on http://localhost:5401/, "хорошо" / "исправить" with a
  comment into `data/review.tsv`.
- `scripts/check-examples.mjs` + `scripts/vocalize.py` — the examples' nikud
  (of `data/examples.tsv` or a batch's answer) against Dicta's nikud model:
  `--prepare`, then the model, then `--compare` lists the words it reads
  otherwise.
- `scripts/build-dictionary.mjs` — the app's data `src/data/dictionary.json`
  from `data/` alone; only words with senses; `--check` fails on a stale
  file (`build-dictionary.test.mjs`, part of `npm test`); `--models` lists
  the models a person still decides in `data/models.tsv`. Rerun after any
  change of `data/`.
- `scripts/fetch-emoji.mjs` — after a build that changes the emoji:
  `data/emoji.tsv` (each emoji the dictionary shows and its Emoji version,
  from Unicode's `emoji-test.txt`, cached in `.cache/dl/`) and
  `public/twemoji.json` (the Twemoji copies of Emoji 12.0+, decision 59);
  `src/emoji.test.ts` fails until it runs (`docs/data.md`, "The emoji
  copies").
- `scripts/lib/models.mjs` — a word's model checked strictly against the
  word (strong roots only), Wiktionary's spelling of a model as
  `src/models.ts` writes it.
- `scripts/lib/lexicon.mjs` — the lemmas Hspell and Wiktionary know and their
  plain forms, a token's analyses, the counts and Markin's list.
- `scripts/lib/nikud.mjs` — nikud → plene spelling (the Academy's rules) and
  → Cyrillic transliteration as spoken.
- `scripts/lib/nouns.mjs` — a noun's 20 possessive forms from its key forms.
- `scripts/probe/lemma-frequency.mjs` — the dictionaries-only ranking, the
  baseline (`.cache/lemma-ranking-dict.tsv`).
- `scripts/probe/wiktionary-coverage.mjs` — how much of the ranking
  Wiktionary covers, by band and part of speech; how many verbs
  `hebrew-verbs` has; `--missing <pos> --band <n>` lists the gaps.
- `scripts/probe/nikud-rules.mjs` — `lib/nikud.mjs` against the verbs of
  `hebrew-verbs`, Wiktionary's titles, Hspell and Wiktionary's transcription.
- `scripts/probe/noun-forms.mjs` — `lib/nouns.mjs` against Wiktionary's
  possessive tables, with and without the 3ms hint.
- `scripts/probe/search-speed.mjs` — the search's start on the built
  dictionary part by part (JSON.parse, parseDictionary, the forms' keys as
  the index makes them and light, the Map, the transliterations, the whole
  index, the first queries; `--rounds 3`).

What costs what: `fetch-sources.sh` ~11 s (network, 80 MB);
`fetch-subtitle-sample.sh` ~2 min (network, streams 956 MB);
`lemmatize-sample.py` 120–350 lines/s on an M1 Max (MPS), the 821k distinct
lines of the sample ~1.5–3 h (slower while other work runs);
`lemma-ranking.mjs` ~5 s; `word-list.mjs`, `import-verbs.mjs` and
`extract-wiktionary.mjs` ~1 s each; `build-dictionary.mjs` ~0.3 s;
`fetch-emoji.mjs` ~3 s with the downloads, ~0.1 s when nothing is new.
A batch of 100 words: `batch-input.mjs` ~0.1 s; the lean subagent
~8–10 min and ~130–140k tokens (Opus, wave 2; Sonnet ~5 min, ~110k);
Codex 30 words ~3 min, 100 words ~6–7 min, two side by side (at
busy hours up to ~45 min with no event in its log: not stalled, wait;
`.cache/batches/codex.log`);
`merge-batch.mjs --dry --words` ~0.7 s;
`check-examples.mjs` with `vocalize.py` ~10 s for its 200 examples, the
model's load included. Probes: `probe/lemma-frequency.mjs` ~5 s,
`probe/wiktionary-coverage.mjs` ~1 s, `probe/nikud-rules.mjs` ~1.5 s,
`probe/noun-forms.mjs` ~0.6 s. `npm run check` ~4 s (the tasks of all
10 061 game words in both spellings ~0.7 s, the word's place among the
ranks found by halves: a scan took 3.3 s, over vitest's 5 s in CI);
`npm run smoke` ~9 s, `-- --preview` ~16 s with the build (M1 Max, 2026-12-16). In the app: the
search index of 10 104 words ~210 ms (M1 Max, Node; 3000 words ~65 ms, 1000 ~25 ms), its
transliterations ~125 ms more at the first Cyrillic query, a query a few ms,
the dictionary's parse ~55 ms. A phone is several times slower: above the
plan's ~300 ms for a Worker (section 5); measure on a phone and decide (1.2
went out before it; `plans/2026-12-16-search-speed.md`);
`probe/search-speed.mjs` ~3 s for 3 rounds.

## Test-driven development is mandatory

Every behaviour change goes red → green → refactor:

1. Write a failing test that describes the new behaviour or reproduces the bug.
   Run it and see it fail for the expected reason.
2. Write the minimal code that makes it pass.
3. Refactor with the tests green.

Pure logic → `*.test.ts` in node; anything touching the DOM → jsdom
(`// @vitest-environment jsdom`, the real `index.html`); what needs a real
browser (service worker, Cache Storage, layout) → a step in
`scripts/smoke.mjs`.

## Layout

- `src/main.ts` — entry: starts the app with the browser's storage, its
  Cache Storage, fetch and storage persistence for the dictionary, its
  speech and emoji support, the build's version; registers the service
  worker in production.
- `src/app.ts` — reads the saved dictionary, keeps the settings, the
  learner's cards and games and the last search, shows the view of the hash
  route and marks its tab, hides the tabs in a game and the meeting;
  `src/routes.ts` — the routes (`#/`, `#/?q=…`, `#/word/<id>`,
  `#/root/<letters>`, `#/binyan/<binyan>`, `#/models`, `#/models/<pattern>`,
  `#/menorah`, `#/menorah/<binyan>`, `#/cards`, `#/games`, `#/games/meet`,
  `#/games/<game>`, `#/games/progress`, `#/settings`, `#/about`) and the
  five tabs.
- `src/database.ts` — the dictionary file downloaded by the user's click
  (decision 3): progress, a shape check, Cache Storage under a name of its
  own, an older build's file read until updated, the storage asked to
  persist once a file is saved (decision 58).
- `src/dictionary.ts` — the dictionary's types and `parseDictionary` (a
  shape check, so the data is read without casts); `src/models.ts` — the
  closed list of the words' models (mishkalim), their meanings in
  `src/texts.ts`; `src/data/dictionary.json`
  — the data, built by `scripts/build-dictionary.mjs` (10108 words in
  stage 8: 20.0 MB, 3.4 MB gzip; 3000 in stage 7: 6.1 MB, 1 MB).
- `src/search.ts` — the search index and the search (Hebrew by any form and
  after prefixes, a root, Russian, the transliteration); `src/forms.ts` — a
  word's forms with their places and Russian labels; `src/hebrew.ts` — nikud,
  final letters, typed input; `src/binyanim.ts` — the binyanim: Hebrew
  names, the menorah's branches and pairs, the model forms on פ־ע־ל and the
  cards' examples, all without the dictionary (`docs/menorah.md`);
  `src/speech.ts` — the Hebrew voices best first, the chosen one; `src/emoji.ts` — a picture's emoji,
  the canvas check whether the font draws one, the Twemoji copies
  (decision 59); `src/links.ts` — the repository, its issues, a new issue.
- The cards and games (`docs/games.md`): `src/games.ts` — the three games,
  the words they ask (no prefixes, rude words by the setting), translations
  compared, the frequency and cards pools; `src/stats.ts` — a game's
  statistics, learned, weights; `src/selection.ts` — the open words, the
  frontier, a round's words, seeded randomness; `src/meeting.ts` — the
  words to meet; `src/questions.ts` — a task and its distractors;
  `src/round.ts` — a round, its mistakes; `src/answer.ts` — a typed answer;
  `src/progress.ts` — a game's progress, the games a word is learned in.
- `src/views/` — `dictionary.ts` (the download panel, then the search),
  `install.ts` (the offer to install the app), `word.ts` (a word's card:
  the headword's block with the senses, the examples, the root and model
  tiles, the forms; two columns on a desktop), `root.ts` (a root's bush),
  `binyan.ts` (a binyan's verbs), `models.ts` (the models tab and a model's
  page), `menorah.ts` (the menorah and a binyan's card), `items.ts` (a page
  that needs the dictionary, the index, a word's row, a list 50 at a time),
  `listen.ts` (🔊), `picture.ts` (a word's emoji, a copy where the font
  lacks one), `download.ts` (the panel, a new version's offer),
  `settings.ts` (in groups: the view, the voice and its choice, the games
  with their reset, the dictionary with its update), `about.ts` (the sources and licenses, decision 56), `reset.ts`
  (an action asked again under its button); `cards.ts` (my cards), `star.ts` (the star of a
  card), `games.ts` (the games tab), `meeting.ts` and `meet-card.ts` (the
  meeting), `game.ts` (a round and its results), `head.ts` (a game's head),
  `progress.ts` (the progress page), `study.ts` (the games' words, pools
  and open words);
  `context.ts` — what a view gets from the app; `src/dom.ts` — element
  builder, a Hebrew word and the Hebrew runs of a Russian text isolated.
- `src/testing.ts` — what the jsdom tests share: index.html, the real
  dictionary, fakes of the storage, database, speech (`src/fake-speech.ts`,
  also for the node tests) and emoji support, a fixed clock and seeded
  randomness, navigation.
- `src/texts.ts` — every interface text (Russian), Russian plurals, sizes.
- `src/storage.ts` — the versioned, validated state in localStorage
  (version 4: the settings with the chosen voice, the games' source,
  cards, words met and known, statistics, the answer to the offer to
  install; versions 3 and 2 are kept whole, version 1's settings).
- `src/install.ts` — the offer to install the app: Chrome's
  `beforeinstallprompt`, an iPhone's or iPad's way, none in the installed
  app (decision 77); `src/views/install.ts` — its panel on the dictionary
  tab.
- `src/sw-plugin.ts` — Vite plugin emitting `sw.js` that precaches the build
  but the dictionary; `src/pwa.ts` — its registration, an update check on
  every return to the page and a reload when a new version takes control
  (`_conventions/pwa.md`).
- `src/style.css` — mobile first, logical properties, light and dark; the
  tabs a panel at the bottom of a phone, links in the header from 720 px.
- `public/` — manifest, icons (`icon.svg` is the source), `twemoji.json`
  (the emoji copies, `scripts/fetch-emoji.mjs`).
- `scripts/lib/harness.mjs` — Playwright plumbing; `scripts/smoke.mjs` — the
  smoke; `scripts/icons.mjs` — icon rendering.
- `docs/` — user and design docs; `plans/` — plans and reports (Russian).

## Invariants

- **No i18n**: the interface is Russian only, deliberately. Every text lives
  in `src/texts.ts`; `index.html` repeats only what shows before the script
  runs, and a test keeps them equal.
- **The dictionary is downloaded by the user** (decision 3): never precached
  by the service worker (`exclude` in `vite.config.ts`), kept in the cache
  `hebrew-dictionary:dictionary` — not `hebrew-dictionary-…`, which the
  service worker deletes when a new version activates. A new build's
  dictionary has a new file name: the old one is read until the user updates.
- **The menorah needs no dictionary** (plan, 2.6; decision 41): its model
  forms, examples and texts are in the code (`src/binyanim.ts`,
  `src/texts.ts`), and a test keeps the examples equal to the dictionary.
- **The learner's statistics are kept by word id** (decision 50), one per
  (game, word) whichever the source: a word's id must stay stable across
  waves, or its cards and progress are lost.
- **Exactly one option of a task is right as shown** (decision 49): no
  distractor shares a translation (any sense, without brackets, case and ё)
  or the shown spelling with the answer; `src/questions.test.ts` builds a
  task for every word of the games in both spellings.
- Hebrew inside Russian text is isolated (`dir`/`unicode-bidi`), see the RTL
  lessons in `~/projects/CLAUDE.md`: views build a Hebrew word with
  `hebrewWord` and a mixed text with `withHebrew` (`src/dom.ts`).
- Data licences: the dictionary's data is CC BY-SA 4.0 (Wiktionary,
  FrequencyWords, hebrew-verbs), the code GPL-3.0-or-later, the emoji
  copies CC BY 4.0 (Twemoji). Hspell (AGPL), Markin's list (CC BY-NC) and
  the Dicta models are used by build scripts only; nothing of them ships.
  A new source is named on the about page (`src/views/about.ts`) and in
  both READMEs, with its license where its data ships.
- **The emoji copies match the dictionary** (decision 59): a copy for each
  emoji of Emoji 12.0 and later the dictionary shows, none else;
  `src/emoji.test.ts` keeps `public/twemoji.json` and `data/emoji.tsv` equal
  to it.

## Conventions

- Code comments, docs and README in English; plans in Russian.
- **A code change updates the docs in the same commit or branch**, before
  the work is called done: the `docs/` file of what changed, this file
  (layout, routes, commands, the smoke's steps, scripts, invariants,
  timings), the README and the status of the plan. Then check that every
  path the docs name still exists and their numbers match the data.
- Pure logic lives in modules without the DOM; time, randomness, storage,
  Cache Storage, fetch and speech are parameters so tests can replace them.
- The package name in `package.json` is the app id: Vite injects it as
  `__APP_ID__`, the storage key and the caches' prefix. All apps on
  `<user>.github.io` share one origin, so it must be unique. Vite also injects
  the version, the date of the last commit that changed what ships
  (`__APP_DATE__`) and the dictionary's sizes (`__DB__`).
- Do not change the stored format without bumping `VERSION` in
  `src/storage.ts` and a test for the reset or migration.
- No `as` casts in app code; a disabled lint rule carries its reason.
- Scripts import the app's pure modules straight from `src/*.ts` where they
  need them (Node 24 strips the types); such a module keeps to erasable
  TypeScript.
- A helper script that may be needed again goes to `scripts/` with a header
  comment and a line in this file. A new check is a flag on an existing
  script or a step in `scripts/smoke.mjs`, not a new file.
- Stages 0–1 go straight to `main`; from stage 2 on, each stage gets its own
  branch and a pull request.
