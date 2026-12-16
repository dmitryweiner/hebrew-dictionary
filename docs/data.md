# The dictionary's data

How the dictionary's data is made and how to change it. The decisions behind
it are in the plan (`plans/2026-12-09-hebrew-dictionary.md`) and the plan of
stage 2 (`plans/2026-12-09-stage2-data.md`); the sources were checked in
stage 0 (`plans/2026-12-09-stage0-report.md`).

## Pipeline

```
FrequencyWords + subtitle sample ─lemmatize-sample.py (DictaBERT)─▶ .cache/dicta/
counts + model + Hspell + Wiktionary ─lemma-ranking.mjs─▶ .cache/lemma-ranking.tsv
ranking + a person ─word-list.mjs─▶ data/words.tsv, data/not-words.tsv
hebrew-verbs + Wiktionary ─import-verbs.mjs─▶ data/verbs.json
Wiktionary ─extract-wiktionary.mjs─▶ data/wiktionary.json
batches (subagents, decision 24) ─merge-batch.mjs─▶ data/ru.tsv, examples.tsv, pictures.tsv, roots.tsv, forms.tsv, models.tsv
a person (models of wave 1, decision 32) ─▶ data/models.tsv
all of data/ ─build-dictionary.mjs─▶ src/data/dictionary.json (the app reads only this)
its emoji + Unicode + Twemoji ─fetch-emoji.mjs─▶ data/emoji.tsv, public/twemoji.json
```

The first three steps need `.cache/` (`scripts/fetch-sources.sh`); the build
runs from `data/` alone.

## Files

| File                   | What                                                                                                                                | Made by                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `data/words.tsv`       | the words by frequency: rank, id, part of speech, citation form, ranking keys, note                                                 | `word-list.mjs`, then a person |
| `data/not-words.tsv`   | ranking keys that are no words of their own: dropped or merged, with the reason                                                     | a person                       |
| `data/verbs.json`      | the verbs' binyan, root, forms and Russian (hebrew-verbs), the imperative                                                           | `import-verbs.mjs`             |
| `data/wiktionary.json` | Wiktionary's headword, transcription, gender, root, forms, glosses for the list                                                     | `extract-wiktionary.mjs`       |
| `data/ru.tsv`          | senses: id, number, up to three Russian words, a note                                                                               | batches                        |
| `data/examples.tsv`    | examples: id, Hebrew with nikud, Russian                                                                                            | batches                        |
| `data/pictures.tsv`    | a word's emoji (up to three) or `none`                                                                                              | batches                        |
| `data/roots.tsv`       | the roots Wiktionary does not give: id, letters or `-` (none); a verb no source conjugates: its binyan (and the conjugator's flags) | batches, a person              |
| `data/forms.tsv`       | what Wiktionary lacks: id, slot, value — `sg3ms`, `pl`, `cons`, `plcons`, `fs`, `mp`, `fp`, `gender`, `stress`; `wiktionary other`  | batches, a person              |
| `data/review.tsv`      | the user's review of a sample: id, `ok` or `fix`, comment                                                                           | `review-words.mjs`             |
| `data/models.tsv`      | a word's model: id, a pattern of `src/models.ts` or `-` (none), a note on one the strict check refutes                              | a person (wave 1), batches     |
| `data/emoji.tsv`       | every emoji the dictionary shows and the Emoji version it came with (Unicode's `emoji-test.txt`)                                    | `fetch-emoji.mjs`              |
| `public/twemoji.json`  | the Twemoji copies of the emoji of Emoji 12.0 and later: file name → SVG                                                            | `fetch-emoji.mjs`              |

A row of `data/words.tsv` whose note starts with `by hand:` or `checked:` is
a person's decision: `word-list.mjs` keeps it.

## A new wave's list

`node scripts/word-list.mjs --count 3000 --pool 0` drafts the list from the
whole ranking (`--pool 0`: merges move counts, so a wave draws from all
keys). One word spelled two ways — Wiktionary's שיכנע, hebrew-verbs' שכנע,
both שִׁכְנֵעַ — is one row: keys of one part of speech with the same headword
join the key of hebrew-verbs, else the biggest. The words of earlier waves
keep their ids and headwords (statistics are kept by id, decision 50); their
ranks move a little.

`--todo 1001` prints the new rows in one short line each for a person's
pass: notes (`nikud?`, `pos?`, `homographs:`), `verb?` for a verb
hebrew-verbs lacks, the ranking's sources and the tokens that give the row
the most. What the pass finds, in wave 2 (2000 rows, ~340 decisions):

- forms of another word: participles that speech uses as adjectives
  (מְעֹרָב, מְאֻשָּׁר, מוּבָן, מְחֻבָּר), another verb's forms (תִּתְּנִי of
  נָתַן, תֵּהָנֶה of נֶהֱנָה), a feminine or a plural (סוֹכֶנֶת, גֶּרְמָנִים), a
  prefix plus a word (לְכִי, הָאָח);
- fragments (ז, ק, ונגל — of ג׳ק, ג׳נטלמן…), names (Don, Kat), hesitation
  sounds (אממ, הממ), subtitle credits and stage directions (סנכרון, נאנח);
- a rarer homograph's headword (מָטָר for מֶטֶר, פֶּרֶס for פְּרָס) and the
  headwords Wiktionary lacks.

`--decide <file>` writes the pass into `data/words.tsv` (rows `by hand:`)
and `data/not-words.tsv`, a line a decision (the header of
`scripts/word-list.mjs` has the forms): `fix` a headword, `pos` and
headword, `row` — another word takes the row's keys, `split` — two
homographs share them, `not` — the row's keys merge into a key or drop,
`notkey` — one ranking key. A new row's id must not be an earlier wave's
word: the script refuses it. Then `--todo` again for the rows that came in
at the list's end.

## The batches

A batch is 100 words: `node scripts/batch-input.mjs --from 1 --to 100` (or
`--next 100`, the next words without examples) writes its input to
`.cache/batches/batch-0001.txt`, a line a word — rank, id, part
of speech, headword, gender, root, Wiktionary's English glosses, what a verb
already has from hebrew-verbs (`keep`), its forms with nikud (`forms:`),
Wiktionary's model where it is a question (`model?`) and `need:` — what to
write, with what neither Wiktionary nor `data/forms.tsv` gives with nikud (a noun's
gender, plural and constructs, an adjective's forms, the headword's stress); when a word needs a model, the first line (`# models:`) lists the
models to choose from, each with the dictionary's words of it. The writer
answers in plain text,
`.cache/batches/batch-0001.answer.txt` — no quotes or escapes to get wrong
(`scripts/lib/batch-answer.mjs` reads it; fields beyond the word's `need:`
are dropped, the text is normalized to NFC):

```
@ספר
ru: книга
ru: том | книжн.
ex: קָרָאתִי סֵפֶר מְעַנְיֵן. = Я прочитал интересную книгу.
ex: יֵשׁ לָנוּ הַרְבֵּה סְפָרִים בַּבַּיִת. = У нас дома много книг.
emoji: 📖
sg3ms: סִפְרוֹ
model: קֵטֶל

@קלטת
gender: f
pl: קַלָּטוֹת
cons: קַלֶּטֶת
plcons: קַלְּטוֹת
stress: кале́тет
```

A word starts with `@` and its id; a `ru:` line is a sense (Russian words by
commas, a note after `|`), an `ex:` line an example (Hebrew `=`
Russian); `emoji:` may be empty. JSON lines (`*.jsonl`, the fields below)
are read too.

- `senses` — one to three senses, the most frequent in speech first; each one
  to three Russian words or short phrases, the most usual first (the first
  word of the first sense is what the games ask). `note`: a register label
  (`разг.`, `сленг`, `груб.`, `высок.`, `книжн.`) or a short clarification
  (`о времени`). Swear words and slang are words like any other: translate
  them as they are said, with the label.
- `examples` — exactly two short everyday sentences (3–8 words) of today's
  spoken Hebrew, the writer's own (no quotes from films or books), with full
  classical nikud on the defective spelling as the headwords have it
  (הַיֶּלֶד קָרָא סֵפֶר); the word in each, the second preferably in another
  form (plural, construct, past); a natural Russian translation. A prefix's
  examples show the prefix (בַּבַּיִת).
- `emoji` — one to three emoji that show the word, or `""` where none does
  (function words, abstract words); a heavy theme gets a soft emoji, no scene.
- `root` — the root's letters without separators (`כתב`), or `-` for a word
  without one (loanwords, most function words).
- `sg3ms` — a noun's "his …" with nikud (סִפְרוֹ, כַּלְבּוֹ, מַלְכָּתוֹ): the
  stem the possessive forms are built on (`scripts/lib/nouns.mjs`).
- `model` — a noun's or adjective's model (mishkal, decisions 27–29): a
  pattern of the `# models:` line, copied with its nikud, or `-`. Only where
  a learner sees it: the root put into the pattern gives the word, with the
  usual changes — a guttural's patah or hataf (מַעֲבָר — מִקְטָל, נַעַר —
  קֶטֶל), an assimilated נ (מַצָּב — מַקְטָל), a root's last ה as ־ֶה (מִקְרֶה —
  מִקְטָל, חוֹלֶה — קוֹטֵל) — and the pattern's stressed syllable stays. `-`
  where a contraction hides it (בַּיִת, יוֹם, מָקוֹם), for a monosyllable (לֵב,
  יָם), a primary word (אָב, אִישׁ), a loanword. A participle takes the
  participle's model (מְנַהֵל — מְקַטֵּל, מְסֻכָּן — מְקֻטָּל); a base or a root
  plus a suffix, the suffix (אִישִׁי — ־ִי, זְכוּת — ־וּת, מְכוֹנִית — ־ִית);
  the whole word in one pattern wins over a suffix (שַׂחְקָן — קַטְלָן).
  `model?` is Wiktionary's: often right, at times only historical (בַּיִת —
  קֶטֶל). A model the list lacks: `-`, and name it in the report.
- What Wiktionary lacks, where `need:` asks it: `gender` — a noun's `m`,
  `f` or `mf`; `pl`, `cons`, `plcons` — a noun's plural, construct and
  plural construct with nikud, one form each, empty where speech has none
  (an abstract noun without a plural); `fs`, `mp`, `fp` — an adjective's
  forms; `stress` — the headword in Cyrillic as it is said, with the stress
  mark (ципо́р, кале́тет): the build puts that stress on its own
  transliteration, counting vowels from the end. They go to
  `data/forms.tsv`, which wins over Wiktionary in the build.

`node scripts/merge-batch.mjs .cache/batches/batch-0001.answer.txt` checks a batch
(shape, nikud in examples, the root's letters in the word, the "his" form's
and the other key forms' spelling against Hspell, a gender m, f or mf, the
stress with one mark — a doubt where its vowels are not the rules' count, a
model of the list — a doubt where the strict check of "The models" refutes
it, emoji of Unicode's list — a symbol such as ☭ is rejected, a form slot
left empty — a doubt where Wiktionary has it without nikud, as קוצרי) and
writes it into `data/`, replacing a
word's earlier lines of the fields it writes (in `forms.tsv` only the same
id and slot, so a person's other forms of the word stay; a person's model
the input did not ask for stays); then `node scripts/build-dictionary.mjs`.

The writer gets the word's forms with nikud in its input (`forms:` — a
verb's tenses, a noun's plural and constructs, a preposition's table) and
needs no other file. `--dry --words` is the writer's one check: it also
lists the examples' words whose nikud no source knows (Wiktionary,
`data/verbs.json`, the built dictionary, the examples merged before, after
up to three prefixes) — each a question to look at, not an error.

### Running a batch

Each batch starts only with the user's permission (decision 24), in the lean
mode (decision 25): the writer reads this section and its input only, writes
the answer with one Write and runs one check; the scripts do the rest. Wave 1
took ten batches; a lean one costs a subagent ~7–8 min and ~105–130k tokens,
in wave 2 (with the forms Wiktionary lacks) ~8–10 min and ~130–140k on Opus.
On 30 words (ranks 3001–3030, the same input) Sonnet took 68 s and 68k
tokens but made four nikud errors in examples (הָאֲחֲרוֹנוֹת, וְחָיַךְ,
הַמְּשִׁימוֹת, לַחֶדֶר כֹּשֶׁר); Codex (gpt-6.2-sol, medium effort) took 195 s
and none were found (plan of stage 8).

1. `node scripts/batch-input.mjs --next 100` — prints the input's file
   (`.cache/batches/batch-<rank>.txt`); the answer goes next to it as
   `batch-<rank>.answer.txt`. Batches run side by side: `--next 100 --skip
100` gives the next hundred while the first is not merged yet; merge
   them one by one.
2. A writer with the prompt below. Since wave 3 (decision 80) it is Codex,
   OpenAI's CLI, whose quota is not Claude's:
   `sh scripts/codex-batches.sh <input>...` runs the inputs one after
   another (two such runs side by side), skips an input whose answer
   exists and logs each run's time and tokens to `.cache/batches/codex.log`.
   A Claude subagent with the same prompt is the other way.
3. Its report: a homograph that brought a word's count (decision 26), a wrong
   headword or form becomes a person's row — `by hand:` in `data/words.tsv`,
   a slot in `data/forms.tsv`; a model the list lacks — a person adds it to
   `src/models.ts` (its meaning in `src/texts.ts`) and the word's row to
   `data/models.tsv`, or leaves `-`.
4. `node scripts/merge-batch.mjs <answer> --words`, then the nikud against
   Dicta's model (`scripts/check-examples.mjs --prepare <answer>`,
   `scripts/vocalize.py`, `--compare`); the model often misreads prefixes
   and the article, so a difference is a question: fix the real errors in
   `data/examples.tsv`.
5. `word-list.mjs` if `data/words.tsv` changed, then `import-verbs.mjs`,
   `extract-wiktionary.mjs`, `build-dictionary.mjs --models` (nothing left
   to decide); `npm run check`; commit.

The prompt (`<N>`, `<input>`, `<answer>` filled in; run from the project's
root):

```
You write senses, examples, emoji, roots, noun forms and models for <N>
Hebrew words of a Hebrew–Russian frequency dictionary. Work lean: the scripts do the
bookkeeping and the checking.

1. Read only the section "The batches" of docs/data.md (the rules and the
   plain-text answer format), and the input <input>: its first line
   "# models:" (the models to choose from, if any word needs one), then a
   line a word (rank | id | pos | headword | person: a person's note on
   which word it is | gender | root | en glosses
   (reference only) | forms: the word's own forms with nikud | "keep"
   fields a verb already has | model? Wiktionary's model, a hint | need:
   what to write).
2. Do NOT read or search any other file (no kaikki-he.jsonl, no
   verbs.json): the word's forms with nikud are in its input line; for
   other words of your sentences use your own knowledge, carefully. Do NOT
   write scripts or scratch files.
3. Write the whole answer with ONE Write call to <answer> in the plain-text
   format of docs/data.md (@id, ru:, ex:, emoji:, sg3ms:, root:, model:,
   gender:, pl:, cons:, plcons:, fs:, mp:, fp:, stress:), one block
   per input line, ids exactly as given (with ~2 suffixes). Leave out
   fields the word does not need.
   - senses: 1–3 "ru:" lines, most frequent spoken sense first, each 1–3
     Russian words; a note after " | " for a register label (разг., сленг,
     груб., высок., книжн.) or a short clarification. Swear words and slang
     as they are said, with the label.
   - exactly two "ex:" lines: short everyday sentences (3–8 words) of
     today's spoken Hebrew, your own, with FULL classical nikud on the
     defective spelling (הַיֶּלֶד קָרָא סֵפֶר; עַכְשָׁו, not עַכְשָׁיו; אֵלּוּ
     "these", not אֵילוּ, which is "which"; רַעֲיוֹן); the word in each, the
     second in another form where it can be; a kamatz katan written ׇ
     (כׇּל — never כָּל, תׇּכְנִית); a loanword as Hebrew writes it (פָּארְק); natural
     Russian matching the Hebrew's gender and number. Where the word itself
     appears, use its forms as the input gives them.
   - emoji: 1–3 emoji that show the word, or empty for function and
     abstract words.
   - root: plain letters ("כתב", a doubled root "סבב") or "-" (loanwords,
     most function words).
   - sg3ms: a noun's "his …" with nikud (סִפְרוֹ, מַלְכָּתוֹ), or empty where
     speech says only "… שֶׁלּוֹ".
   - model: a pattern copied from the "# models:" line, or "-", by the
     rules of "model" in docs/data.md (only where a learner sees it).
   - gender: m, f or mf; pl:, cons:, plcons: a noun's plural, construct
     and plural construct with full nikud, one form each, empty where
     speech has none; fs:, mp:, fp: an adjective's forms with nikud.
   - stress: the headword in Cyrillic as said, one stress mark (ципо́р).
   - A "person:" field is a person's decision on which word the line
     is: write that word, never another reading of the spelling.
   - If the input's headword is clearly not the frequent word of that
     spelling (a rare homograph: e.g. מָנֶה "mina" where מָנָה "portion" is
     meant), write the frequent word's senses and examples and say so in
     the report.
4. Run once: `node scripts/merge-batch.mjs <answer> --dry --words`. Fix the
   lines it rejects; look at each word under "words no source knows" and at
   each "doubt" — the input word's own forms there must be spelled as its
   input line gives them (אָמֶרִיקָאִי, not אֲמֶרִיקָאִי); fix a word only if its nikud is wrong (Hspell's older
   spellings and the plene converter's dropped letters, as ניסיונו,
   כוונתו, are not errors); a model's doubt — keep the model only if one of
   the rules' changes explains it, else "-". Edit the file with Edit calls for those lines
   only, and rerun the check at most twice. NEVER run merge-batch.mjs
   without --dry.
5. Report in at most 15 lines: words written, the check's last result, the
   unknown words you left as they are (a word or two why), and any input
   word that looks like an artifact of the frequency ranking (its count
   probably from a more common word of the same spelling, a prefix plus a
   word) or has a wrong input root or headword, and the words whose model
   the list lacks (the model).
```

## The build

`node scripts/build-dictionary.mjs` makes `src/data/dictionary.json` from
`data/` alone:

- only the words with senses go in;
- a root of `data/roots.tsv` wins over Wiktionary's; a root's letters are
  normalized (no dot over ש, no final letters);
- a key form of `data/forms.tsv` wins over Wiktionary's, for any slot
  (אֱנוֹשִׁיִּים over its אֱנוֹשִׁים). Wiktionary gives some constructs
  without nikud (מילת, סיבות): 219 of them have theirs in `data/forms.tsv`
  (Dicta's nikud in a phrase, checked by hand), a batch is asked for such a
  form as for a missing one, and a test of `build-dictionary.test.mjs`
  fails on any form of the dictionary without nikud — its transliteration
  would read the bare letters (מילת — «мйльт»);
- a noun's gender and the headword's stress of `data/forms.tsv` (a batch's,
  where Wiktionary has none) win over Wiktionary's; a test of
  `build-dictionary.test.mjs` checks that every gender and key form of
  `data/forms.tsv` reaches the dictionary;
- a word whose spelling's Wiktionary entry is another word (מַפְרֵט «a
  pick» for מִפְרָט «a specification»; `extract-wiktionary.mjs` takes the
  entry with the list's headword, else the first) gets the line
  `id wiktionary other` in `data/forms.tsv`: no entry is taken, and its
  gender, stress, "his …" and constructs go in `data/forms.tsv`;
- a noun without Wiktionary's possessive table gets one built from its
  "his …" (`scripts/lib/nouns.mjs`) on its plural (of `data/forms.tsv`, else
  Wiktionary's), not its dual; "my …s" and
  "your (f.) …s" are written with a double yod (ספריי, ספרייך). Hspell knows
  82.5 % of the built forms' spellings (92 % of Wiktionary's tables');
- the headword's stress comes from Wiktionary's transcription, an
  infinitive's by rule;
- a model (see "The models"): a person's of `data/models.tsv`, else
  Wiktionary's where the strict check confirms it;
- a picture: the emoji of `data/pictures.tsv` as the word's `emoji`, none
  for `none` (decision 37: no file of its own, as hebrew-verbs had for its
  drawings);
- the result passes the app's own `parseDictionary`; `--check` (part of
  `npm test`) fails when the file is stale.

## The emoji copies

Phones whose font lacks an emoji see its Twemoji copy (decision 59). Only
the emoji of Emoji 12.0 (2019) and later get copies: Android 9, iOS 13.1 and
older lack them, every phone has the older ones. With 10 108 words that
is 144 of the 1111 emoji the dictionary shows (🪟 🪜 🪙 🫡 🩺 🫀 🛟 🥷 …),
363 KB in `public/twemoji.json`, ~126 KB over the network, precached with
the app (3000 words: 72 of 721, 191 KB; wave 1: 18 of 341, 44 KB). After
a build that changes the dictionary's emoji, `node scripts/fetch-emoji.mjs`
writes `data/emoji.tsv` (every emoji with its version, from Unicode's
`emoji-test.txt` 15.1) and the copies (Twemoji 15.1.0, CC BY 4.0), and drops
the ones no word shows; `src/emoji.test.ts` fails until then. An emoji newer
than Emoji 15.1 is not in the table: the script says so and stops.

## The models

A noun's or adjective's model (mishkal) is a pattern on ק־ט־ל from the
closed list of `src/models.ts` (what each means — `src/texts.ts`), a
participle's or a verbal noun's with its binyan, or a suffix (־ִי, ־וּת,
־ִית); a verb's model is its binyan. The plan and its decisions 27–32:
`plans/2026-12-10-models.md`.

A word gets a model only where a learner sees it (decision 28): the root
put into the pattern gives the word, with the usual changes of a guttural
(מַעֲבָר — מִקְטָל, נַעַר — קֶטֶל), an assimilated נ (מַצָּב — מַקְטָל), a
root's last ה turned ־ֶה (מִקְרֶה — מִקְטָל, חוֹלֶה — קוֹטֵל), and the stressed
syllable of the pattern stays. Not: a contraction that hides it (בַּיִת,
יוֹם — no קֶטֶל; מָקוֹם, מָלוֹן — no מַקְטָל), a monosyllable of a doubled root
(לֵב, יָם), a primary word without a pattern (אָב, אִישׁ), a loanword, a
function word. A suffix is a model where the word is a base or a root plus
it: אִישִׁי (־ִי), אֶפְשָׁרוּת and זְכוּת (־וּת), מְכוֹנִית (־ִית). A word has one
model: the pattern where the whole word is the root in one (קַטְלָן), else
the suffix.

`scripts/lib/models.mjs` checks a model strictly where every root letter
is strong (no א ה ח ע ר ו י נ, no doubled or four-letter root): the root in
the pattern must be the word, vowel by vowel; elsewhere a person decides.
The build takes a person's row of `data/models.tsv` first, else
Wiktionary's model if the check confirms it; `node
scripts/build-dictionary.mjs --models` lists what a person still decides:
Wiktionary's models the check left open, nouns and adjectives without a
row or a confirmed model, a person's model the check refutes without a
note.

Wave 1: 307 of the 1000 words have a model, in 50 models; 475 rows of
`data/models.tsv` are a person's, 26 models are Wiktionary's confirmed by
the check; 17 loanwords without a root have `-`. With wave 2: 1236 of the
3000 words, still in the same 50 models; the batches wrote `-` where the
list lacks a model and named it (~60 such models, the plan of stage 7).
With wave 3: 4215 of the 10 108 words, the list unchanged. A new model enters the list
with its words, its translit and its meaning (a test keeps every model's
text). The batches write `model:` (see "The batches"): a batch's input
asks it of a noun or adjective with no row and no confirmed model, the
same words `--models` lists.

## The review

`node scripts/review-words.mjs [--seed 1] [--count 100] [--since main]`
serves a random sample of the built words, the same for a seed (with
`--since`, only those the dictionary of that git ref lacks: a new wave's),
on http://localhost:5401/: a card each, "хорошо" or "исправить" with a
comment, written to `data/review.tsv` at once (decision 23). Wave 1: 100 of
100 "хорошо".
