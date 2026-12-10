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
batches (subagents, decision 24) ─merge-batch.mjs─▶ data/ru.tsv, examples.tsv, pictures.tsv, roots.tsv, forms.tsv
all of data/ ─build-dictionary.mjs─▶ src/data/dictionary.json (the app reads only this)
```

The first three steps need `.cache/` (`scripts/fetch-sources.sh`); the build
runs from `data/` alone.

## Files

| File                   | What                                                                                | Made by                        |
| ---------------------- | ----------------------------------------------------------------------------------- | ------------------------------ |
| `data/words.tsv`       | the words by frequency: rank, id, part of speech, citation form, ranking keys, note | `word-list.mjs`, then a person |
| `data/not-words.tsv`   | ranking keys that are no words of their own: dropped or merged, with the reason     | a person                       |
| `data/verbs.json`      | the verbs' binyan, root, forms and Russian (hebrew-verbs), the imperative           | `import-verbs.mjs`             |
| `data/wiktionary.json` | Wiktionary's headword, transcription, gender, root, forms, glosses for the list     | `extract-wiktionary.mjs`       |
| `data/ru.tsv`          | senses: id, number, up to three Russian words, a note                               | batches                        |
| `data/examples.tsv`    | examples: id, Hebrew with nikud, Russian                                            | batches                        |
| `data/pictures.tsv`    | a word's emoji (up to three) or `none`                                              | batches                        |
| `data/roots.tsv`       | the roots Wiktionary does not give: id, letters or `-` (none)                       | batches                        |
| `data/forms.tsv`       | key forms the generator needs: id, slot (`sg3ms`), nikud                            | batches                        |

A row of `data/words.tsv` whose note starts with `by hand:` or `checked:` is
a person's decision: `word-list.mjs` keeps it.

## The batches

A batch is 100 words: `node scripts/batch-input.mjs --from 1 --to 100` writes
its input to `.cache/batches/batch-0001.txt`, a line a word — rank, id, part
of speech, headword, gender, root, Wiktionary's English glosses, what a verb
already has from hebrew-verbs (`keep`), its forms with nikud (`forms:`)
and `need:` — what to write. The writer answers in plain text,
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

`node scripts/merge-batch.mjs .cache/batches/batch-0001.answer.txt` checks a batch
(shape, nikud in examples, the root's letters in the word, the "his" form's
spelling against Hspell) and writes it into `data/`, replacing the batch's
words' earlier lines; then `node scripts/build-dictionary.mjs`.

The writer gets the word's forms with nikud in its input (`forms:` — a
verb's tenses, a noun's plural and constructs, a preposition's table) and
needs no other file. `--dry --words` is the writer's one check: it also
lists the examples' words whose nikud no source knows (Wiktionary,
`data/verbs.json`, the built dictionary, the examples merged before, after
up to three prefixes) — each a question to look at, not an error.
