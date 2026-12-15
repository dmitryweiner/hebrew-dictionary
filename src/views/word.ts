// A word's card (plan, section 3; decisions 36, 72): the headword's block —
// the word with nikud and its sound, its transliteration and plene spelling
// in one line, a verb's dictionary form, part of speech, gender and rank,
// the picture and the star at its end, and under a line the senses large,
// numbered when there are several; the examples with their sound; the root (a link to its
// bush), the binyan (to its verbs) and the model (to its page, with what it
// means) as tiles; the forms in tables with their sound, a noun's
// possessives folded — a column of their own on a desktop. A word marked
// "Уже знаю" says so, and the mark can be taken off (decision 52). At the
// bottom, links to report a mistake in it on GitHub or by mail (decisions
// 60, 76).

import { BINYAN_HEBREW } from '../binyanim';
import type { Form, Word } from '../dictionary';
import { h, hebrewWord, withHebrew } from '../dom';
import { formsOf, slotLabel, type Placed, type Table } from '../forms';
import { newIssue, newLetter } from '../links';
import { MODELS } from '../models';
import type { SearchIndex } from '../search';
import { hashOf } from '../routes';
import { counted, fill, formatNumber, texts } from '../texts';
import type { AppContext } from './context';
import { heOf, needsDictionary, posAndGender, spellingOf } from './items';
import { listening } from './listen';
import { picture } from './picture';
import { starButton } from './star';

const hebrew = (text: string, cls = 'he') => h('span', { class: cls, lang: 'he', dir: 'rtl' }, text);
const table = (rows: HTMLElement[], caption?: string) =>
  h('table', { class: 'forms' }, caption && h('caption', {}, caption), h('tbody', {}, ...rows));
const group = (title: string, ...content: HTMLElement[]) => h('section', { class: 'forms-group' }, h('h2', {}, title), ...content);
/** A group of one table, none without rows. */
const groupOf = (title: string, rows: HTMLElement[]) => (rows.length ? [group(title, table(rows))] : []);

/** A new GitHub issue, or a letter, about the word: its headword and id in the title, this card's address in the text. */
function report(word: Word): HTMLElement {
  const title = fill(texts.card.reportTitle, { word: word.lemma.nikud, id: word.id });
  const body = fill(texts.card.reportBody, { url: window.location.href });
  const { lead, github, or, mail } = texts.card.report;
  return h(
    'p',
    { class: 'report' },
    lead,
    h('a', { class: 'issue', href: newIssue(title, body) }, github),
    or,
    h('a', { class: 'mail', href: newLetter(title, body) }, mail),
  );
}

/** The root, the binyan and the model: a tile each, its name above its link. */
function links(word: Word, index: SearchIndex): HTMLElement | false {
  const rows: [string, HTMLElement][] = [];
  if (word.root) {
    const letters = word.root.join('');
    const others = (index.roots.get(letters)?.length ?? 1) - 1;
    rows.push([
      texts.card.root,
      h(
        'a',
        { class: 'root', href: hashOf({ page: 'root', root: letters }) },
        hebrew(word.root.join('־')),
        others > 0 && ` · ${fill(texts.card.rootMore, { words: counted(others, texts.words) })}`,
      ),
    ]);
  }
  if (word.binyan)
    rows.push([
      texts.card.binyan,
      h(
        'a',
        { class: 'binyan', href: hashOf({ page: 'binyan', binyan: word.binyan }) },
        `${texts.binyanim[word.binyan]} `,
        hebrew(BINYAN_HEBREW[word.binyan]),
      ),
    ]);
  const model = MODELS.find((m) => m.pattern === word.model);
  if (model)
    rows.push([
      texts.card.model,
      h(
        'div',
        {},
        h('a', { class: 'model', href: hashOf({ page: 'model', model: model.pattern }) }, hebrew(model.pattern), ` · ${model.translit}`),
        h('p', { class: 'model-meaning' }, ...withHebrew(texts.models.meanings[model.pattern] ?? '')),
      ),
    ]);
  return (
    rows.length > 0 &&
    h(
      'div',
      { class: 'word-links' },
      ...rows.map(([name, value]) => h('div', { class: 'word-link' }, h('p', { class: 'word-link-name' }, name), value)),
    )
  );
}

export function wordView(id: string) {
  return needsDictionary((root, ctx: AppContext, { dictionary, index }) => {
    const back = h('a', { class: 'back', href: ctx.lastSearch() }, texts.card.back);
    const found = dictionary.words.find((w) => w.id === id);
    if (!found) {
      root.replaceChildren(back, h('p', { class: 'not-found' }, texts.card.notFound));
      return () => {};
    }
    const word: Word = found; // narrowed for the functions below
    const he = heOf(ctx);
    const { listen, noVoice, stop } = listening(ctx);
    const placed = formsOf(word);
    const of = (wanted: Table) => placed.filter((p) => p.place.table === wanted);

    const row = (label: string, form: Form, ...extra: (Node | false | undefined)[]) =>
      h('tr', {}, h('th', { scope: 'row' }, label), h('td', {}, he(form), ...extra), h('td', {}, listen(form.nikud)));
    const labelled = ({ place, form }: Placed) =>
      row(place.slot ? (slotLabel(place) ?? '') : (texts.forms.tables[place.table] ?? ''), form);

    function formGroups(): HTMLElement[] {
      const kind = word.forms?.kind;
      const { groups } = texts.card;
      if (kind === 'verb') {
        const literary = of('futureLiterary');
        const future = of('future').map(({ place, form }) => {
          const book = literary.find((l) => l.place.slot === place.slot);
          return row(slotLabel(place) ?? '', form, book && h('span', { class: 'literary' }, `${texts.card.literary} `, he(book.form)));
        });
        return [
          ...groupOf(groups.present, of('present').map(labelled)),
          ...groupOf(groups.past, of('past').map(labelled)),
          ...groupOf(groups.future, future),
          ...groupOf(groups.imperative, of('imperative').map(labelled)),
        ];
      }
      if (kind === 'noun') {
        // Its numbers and constructs: the forms without a person.
        const numbers = [row(texts.card.singular, word.lemma), ...placed.filter((p) => p.place.slot === undefined).map(labelled)];
        const sg = of('possSg').map(labelled);
        const pl = of('possPl').map(labelled);
        return [
          group(groups.forms, table(numbers)),
          ...(sg.length || pl.length
            ? [
                h(
                  'details',
                  { class: 'possessives' },
                  h('summary', {}, texts.card.possessives),
                  h('p', { class: 'note' }, ...withHebrew(texts.card.possessivesNote)),
                  h(
                    'div',
                    { class: 'forms-pair' },
                    sg.length > 0 && table(sg, texts.card.singular),
                    pl.length > 0 && table(pl, texts.card.plural),
                  ),
                ),
              ]
            : []),
        ];
      }
      if (kind === 'adj') return [group(groups.forms, table([row(texts.card.masculine, word.lemma), ...placed.map(labelled)]))];
      if (kind === 'table') return groupOf(groups.persons, placed.map(labelled));
      return [];
    }

    const known = ctx.learner.known().has(word.id);
    const knownMark = h('p', { class: 'known-mark' }, `${texts.known.mark} `);
    const undo = h('button', { type: 'button', class: 'known-undo' }, texts.known.undo);
    undo.addEventListener('click', () => {
      ctx.learner.setKnown(word.id, false);
      knownMark.remove();
    });
    knownMark.append(undo);
    const spelling = spellingOf(ctx);
    // «се́фер · ספר»: the sound as set, the plene spelling where the headword has nikud.
    const sub = [
      ctx.settings().translit && h('span', { class: 'translit' }, word.lemma.translit),
      spelling === 'nikud' && hebrew(word.lemma.plain, 'he plain'),
    ].filter((x): x is HTMLElement => x instanceof HTMLElement);
    const several = word.senses.length > 1;
    root.replaceChildren(
      h(
        'article',
        { class: 'card' },
        back,
        h(
          'div',
          { class: 'card-main' },
          h(
            'section',
            { class: 'headword' },
            h(
              'div',
              { class: 'word-head-text' },
              h('h1', {}, hebrewWord(word.lemma, spelling, false), listen(word.lemma.nikud)),
              sub.length > 0 && h('p', { class: 'word-sub' }, ...sub.flatMap((x, i) => (i > 0 ? [' · ', x] : [x]))),
              word.dict &&
                h(
                  'p',
                  { class: 'dict-form' },
                  `${texts.card.dictForm}: `,
                  hebrewWord(word.dict, spelling, false),
                  ctx.settings().translit && h('span', { class: 'translit' }, ` · ${word.dict.translit}`),
                ),
              h('p', { class: 'word-meta' }, `${posAndGender(word)} · ${fill(texts.card.rank, { rank: formatNumber(word.rank) })}`),
            ),
            h('div', { class: 'word-head-side' }, starButton(ctx, word, { compact: true }), word.emoji && picture(word.emoji, ctx.emoji)),
            known && knownMark,
            h(
              'ol',
              { class: several ? 'senses' : 'senses single' },
              ...word.senses.map((s) =>
                h('li', {}, s.ru.join(', '), s.note && h('span', { class: 'sense-note' }, ' — ', ...withHebrew(s.note))),
              ),
            ),
          ),
          noVoice(),
          word.examples.length > 0 &&
            h(
              'section',
              { class: 'examples' },
              h('h2', {}, texts.card.examples),
              h(
                'ul',
                {},
                ...word.examples.map((e) =>
                  h('li', {}, h('p', { class: 'example-he' }, hebrew(e.he), listen(e.he)), h('p', { class: 'example-ru' }, e.ru)),
                ),
              ),
            ),
          links(word, index),
        ),
        h('div', { class: 'card-forms' }, ...formGroups()),
        report(word),
      ),
    );
    return stop;
  });
}
