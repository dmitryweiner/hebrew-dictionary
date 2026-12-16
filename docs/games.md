# Cards and games

The learner's own cards, the meeting with the words, the three games and
their progress: the rules as the core (`src/`, no DOM) implements them, then
how the app shows them. The decisions behind them are in
`plans/2026-12-10-stage5-games.md` (46–55) and the app plan, section 4; the
code comes from `hebrew-verbs` (its `docs/games.md`), cut down to three
games and opened to every part of speech.

## The words of the games

`src/games.ts`. The games ask every word of the dictionary but:

- the prefixes (הַ־, וְ־, לְ־…): their translation is grammar, and nobody
  writes them alone;
- a word whose first sense is only an explanation in brackets (אֵת —
  «(вин. падеж)»);
- a rude word, unless the settings let it in (decision 55): its first sense
  is marked «груб.», or most of its senses are — 32 of the 10 108: the
  first thousand's 7 (חָרָא, זוֹנָה, תַּחַת, לְהִזְדַּיֵּן, זַיִן, לְזַיֵּן,
  מְזֻיָּן), wave 2's 11 (מַמְזֵר, שְׁמוֹק, מַנְיָאק, כּוּסִית…) and wave 3's
  14 (דֶּבִּיל, פְּרוּצָה, שַׁרְמוּטָה, זַנְזוֹנֶת…). A word with one
  rude sense among others (כֶּלֶב — «собака» and «сволочь», בֵּיצָה,
  כַּלְבָּה) stays; its rude sense is not shown in the games and the meeting
  (`gameSenses`). The dictionary shows everything.

10 093 of the 10 108 words with rude words, 10 061 without (992 and 985
of the first thousand). A word's
translation in a game is its first sense, «есть, имеется». Translations are
compared without an explanation in brackets, case and ё, over every sense:
«знать (кого-то)» of לְהַכִּיר is «знать» of לָדַעַת.

## Where the words come from

One switch on the games tab for all three games, saved (decision 47):

- **By frequency** — the words of the games without those the learner
  marked «Уже знаю», most frequent first (`frequencyPool`). 20 are open at
  the start; when 80 % of the open ones are learned, 10 more open
  (`advance`). Nothing is asked before it is met.
- **My cards** — the cards that are words of the games, the newest first
  (`cardsPool`); all of them open, no meeting (the learner saw the word
  when adding it). A round has as many tasks as there are cards, up to 10.
  Without cards the switch cannot be set; with the cards all removed the
  games go back to frequency.

## Statistics

`src/stats.ts`, `src/selection.ts`, as in the verbs. Every game keeps
`open` (the frequency frontier) and per word id `shown`, `correct`,
`wrong`, `streak`, `lastSeen` — one statistic per (game, word) whichever
the source (decision 50). A word is learned at a streak of 3, a mistake
unlearns it. Every answer, a card's too, moves the frontier.

A round (`pickRound`) has up to 10 tasks, all different words: at most 3
never seen in the game, the first of them, unless fewer than 7 are seen;
the rest are seen words, weighted `1 + 4 · error rate + 3 · staleness`.
Fewer open words than 10 make a shorter round, without repeats.

## The meeting

`src/meeting.ts`, `#/games/meet` (decision 48). It shows the next words of
the frequency pool not met: ten the first time, then five. A card: the
picture, the headword with 🔊, part of speech and gender, the senses, the
first example with 🔊 and its Russian; under it:

- «Понятно» — the word is met, the games may ask it;
- «Уже знаю» — the word leaves the frequency pool (the mark comes off on
  the word's card);
- the star — into my cards;
- «← Назад», from the second word — the word before again (decision 73);
  a new answer replaces the one it had: «Понятно» takes the mark «Уже
  знаю» off, «Уже знаю» takes the word out of the met.

A round by frequency first shows the cards of its words not met yet («Новое
слово · 1 из 3»). If one of them is marked «Уже знаю», the meeting goes on,
then the round is picked again (and meets its new words).

## Tasks

`src/questions.ts`, `makeQuestion(game, word, words, spelling, rng)`.

| Game                     | Shows                                 | Answer             |
| ------------------------ | ------------------------------------- | ------------------ |
| `he-ru` Иврит → русский  | the headword with 🔊                  | 4 translations     |
| `ru-he` Русский → иврит  | the translation, part of speech, note | 4 headwords        |
| `write` Напиши на иврите | the same                              | the headword typed |

- Distractors: of the word's part of speech where possible, at random from
  the 20 nearest in frequency; none shares a translation with the word or
  another distractor, none is spelled like it in the spelling shown. The
  whole-data test builds a task for every word in both spellings.
- The note under a translation is the part of speech and the note of the
  sense, «ты · мест. · к женщине»; a note with Hebrew is left out, it would
  show the answer (`promptNote`).
- `write` (`src/answer.ts`): every word of the games meaning one of the
  translations shown is right, the asked one first; plene or defective
  spelling, without nikud; a regular letter for a final one is right with a
  remark, so is another word with the translation.

## In the app

- **A word's card**: «☆ В мои карточки» / «★ В карточках»; a word marked
  «Уже знаю» says so, with «Снять».
- **Карточки** `#/cards`: how many cards, how many learned in all three
  games; the list, newest first — the word (a link to its card), three dots
  for the games it is learned in (or «не в играх» for a prefix, a rude
  word), ★ to remove it; «Играть с моими карточками» sets the source.
- **Игры** `#/games`: the source switch, the meeting with «знакомо N», each
  game with «выучено N из M» (of its open words), the progress link.
- **A game** `#/games/<game>` (`src/views/game.ts`) and the meeting hide the
  tabs and the settings (`body.exercise`). As in the verbs: the answer's
  card (picture, headword, 🔊, the senses) takes the right option's place,
  alone after a right answer; after a mistake the options stay, the wrong
  one red, each with its other side. «Дальше», or after 1.5 s with the
  «Автопереход» setting; keys 1–4 pick an option. The results: every task
  ✓/✗ with its word (a link), its translation and a star; «Повторить
  ошибки», «Ещё раунд», «К играм».
- **Прогресс** `#/games/progress` (`src/progress.ts`): the meeting (met of
  the frequency pool, how many known), each game's tiles — learned of open,
  open of the pool, the share of right answers, the answers — and its five
  hardest words, «Сбросить статистику игры» asked under the button.
- **Settings** (the group «Игры»; «Огласовки» is in «Вид»): «Огласовки» (the
  whole app: lists, the card, the forms, the games; without them the plene
  spelling; the examples and the menorah keep their nikud), «Сразу к
  следующему заданию», «Грубые слова» (off), the progress page,
  «Сбросить прогресс игр» (the statistics, the words met and known; the
  cards stay).

## Storage

`src/storage.ts`, one key `hebrew-dictionary`, version 4: `settings`
(`translit`, `nikud`, `autoNext`, `rude`, `voice` — the chosen voice's id,
null for the best), `source`, `cards`, `met`,
`known` (word ids, in the order added), `stats` (by game), `install` (the
answer to the offer to install the app: `dismissed`, `installed` or null;
`docs/app.md`). Every field is checked on load and replaced alone when bad:
a stat whose counts do not add up, an unknown game, a repeated or
non-string id. Versions 3 (without `voice`) and 2 (without `install` too)
are kept whole, version 1 (the settings only) keeps its settings.
