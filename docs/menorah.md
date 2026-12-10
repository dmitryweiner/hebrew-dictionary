# The menorah of the binyanim

The tab 🕎 Биньяны, after hebrew-verbs (its `docs/menorah.md`, decisions
59–63 there); here decisions 41–45 of
`plans/2026-12-10-stage4-menorah.md`. Routes: `#/menorah` (the menorah
alone, «Нажмите на ветвь…») and `#/menorah/<binyan>` (the menorah with that
binyan's card under it). A binyan's verbs (`#/binyan/<binyan>`) link back
to its branch.

The menorah needs no dictionary: its forms, examples and texts are in the
code (`src/binyanim.ts`, `src/texts.ts`), so it opens before the download
and offline.

## The menorah

`src/views/menorah.ts`. Seven branches, as in the teaching "menorah of the
binyanim": hitpael in the middle; on the right the active binyanim, from
the middle out hifil, piel, paal; on the left their passives mirrored on
the same arc: hufal, pual, nifal (`MENORAH`, `PAIR` in `src/binyanim.ts`).
The order is the menorah's in both directions of text (`direction: ltr` on
the branches).

Each branch is a link: the name in Hebrew (with nikud: the vowels are the
point), in Russian, and a flame in the colour of its kind — action,
passive, reflexive (`BINYAN_KIND`; `--active`, `--passive`, `--reflexive`
in `src/style.css`, light and dark, the same as hebrew-verbs'). The
branches are seven equal columns over an SVG of the arms whose box is 700
wide with the arms 100 apart, so each flame stands on its arm at any width
(the smoke measures it). The chosen branch is marked (`aria-current`), its
arm coloured.

## A binyan's card

Under the menorah: the names, the kind, the meaning, the link to its pair
(«Его страдательный — пуаль», «Страдательный к пиэль»), the features, the
model forms on פ־ע־ל, the examples and the binyan's verbs.

- **Texts** — `texts.menorah.binyanim` in `src/texts.ts`, hebrew-verbs'
  own. Hebrew inside them is plain text; the view isolates every Hebrew run
  (`withHebrew` in `src/dom.ts`). A test (`src/binyanim.test.ts`) finds
  every Hebrew word of them in the dictionary's forms or the model forms,
  in either spelling — prefixes (נִ־), single letters and roots (נ־ג־ע)
  aside — so a typo in the nikud fails. The words the dictionary does not
  have yet are listed in the test, checked against hebrew-verbs; the test
  fails when a wave brings one in, until it leaves the list. Wave 2 brought
  in all the first thousand lacked (בֻּצַּע, הֻזְמַן, סֵרֵב…): the list is empty.
- **Model forms** — the infinitive (none in pual and hufal), the four of
  the present, of the past он, она, я, они, of the future я, он, ты (ж.),
  они: where the stem changes, not the endings every binyan shares.
  `BINYAN_FORMS` holds them as hebrew-verbs' conjugator gives them for
  פ־ע־ל (a test there keeps them equal), the conjugator the dictionary's
  verb forms come from; so the model shows the guttural ע as it is:
  יִפְעַל in paal, no dagesh in piel, and the features say so. The
  transliteration follows the setting.
- **Examples** — `BINYAN_EXAMPLES`, chosen by hand: five frequent verbs
  with a strong root, where the model shows as it is; hitpael's also show
  the swap of ת (הִסְתַּכֵּל). Each holds its headword and first sense as
  the dictionary has them (a test keeps them equal), so the card shows them
  without the download; once the dictionary is downloaded and has the verb,
  the row is a link to its card. The first thousand had no verb of pual or
  hufal: their examples were hebrew-verbs' verbs, rows without links until a
  wave brings them (the same test then checks them). Where the dictionary
  has five verbs of a binyan, a test wants all its examples from it: since
  wave 2, hufal's (הֻפְתַּע, הֻזְמַן, הֻתְקַף, הֻשְׁלַם, הֻטְרַד); pual's four
  (שֻׁחְרַר, פֻּטַּר, בֻּצַּע, תֻּקַּן) are not five yet.
- **The binyan's verbs** — a link to `#/binyan/<binyan>`: «Глаголов этого
  биньяна в словаре: N» once the dictionary is downloaded, «Частые глаголы
  биньяна» before (the page then asks for the download), «В словаре пока
  нет глаголов этого биньяна» when it has none.
