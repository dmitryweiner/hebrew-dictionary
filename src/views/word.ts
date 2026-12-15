// A word's card (plan, section 3; decision 36): its picture, the headword
// with nikud and without, its sound, a verb's dictionary form; part of
// speech, gender and rank; the senses; the root (a link to its bush), the
// binyan (to its verbs), the model (to its page, with what it means); the
// forms in tables with their sound, a noun's possessives folded; the
// examples with their sound. The star adds it to the learner's cards; a word
// marked "Уже знаю" says so, and the mark can be taken off (decision 52). At
// the bottom, links to report a mistake in it on GitHub or by mail
// (decisions 60, 76).

import { BINYAN_HEBREW } from '../binyanim';
import type { Form, Word } from '../dictionary';
import { h, withHebrew } from '../dom';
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

function facts(word: Word, index: SearchIndex): HTMLElement {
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
  return h('dl', { class: 'word-facts' }, ...rows.flatMap(([term, value]) => [h('dt', {}, term), h('dd', {}, value)]));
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
    root.replaceChildren(
      h(
        'article',
        { class: 'card' },
        back,
        h(
          'div',
          { class: 'headword' },
          word.emoji && picture(word.emoji, ctx.emoji),
          h(
            'div',
            { class: 'headword-text' },
            h('h1', {}, he(word.lemma), listen(word.lemma.nikud)),
            // Without nikud the headword is the plene spelling already.
            spellingOf(ctx) === 'nikud' && h('p', { class: 'spelling' }, hebrew(word.lemma.plain, 'he plain')),
            word.dict && h('p', { class: 'dict-form' }, `${texts.card.dictForm}: `, he(word.dict)),
          ),
        ),
        h('p', { class: 'word-meta' }, `${posAndGender(word)} · ${fill(texts.card.rank, { rank: formatNumber(word.rank) })}`),
        h('div', { class: 'card-actions' }, starButton(ctx, word)),
        known && knownMark,
        h(
          'ol',
          { class: 'senses' },
          ...word.senses.map((s) =>
            h('li', {}, s.ru.join(', '), s.note && h('span', { class: 'sense-note' }, ' — ', ...withHebrew(s.note))),
          ),
        ),
        facts(word, index),
        noVoice(),
        ...formGroups(),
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
        report(word),
      ),
    );
    return stop;
  });
}
