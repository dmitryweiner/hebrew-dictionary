// What the dictionary's pages share: a page that needs the downloaded
// dictionary, its search index built once, a word's row in a list (a link
// to its card) and a list shown 50 rows at a time.

import type { Dictionary, Form, Word } from '../dictionary';
import { h, hebrewWord } from '../dom';
import { hashOf } from '../routes';
import { searchIndex, type SearchIndex } from '../search';
import { texts } from '../texts';
import type { AppContext, View } from './context';
import { downloadPanel } from './download';

export interface Data {
  dictionary: Dictionary;
  index: SearchIndex;
}

/** Built once per downloaded dictionary (~25 ms for 1000 words), on the first page that needs it. */
const indexes = new WeakMap<Dictionary, SearchIndex>();
function indexOf(dictionary: Dictionary): SearchIndex {
  let index = indexes.get(dictionary);
  if (!index) {
    index = searchIndex(dictionary.words);
    indexes.set(dictionary, index);
  }
  return index;
}

/** A page of the dictionary: the download panel until it is saved. */
export function needsDictionary(view: (root: HTMLElement, ctx: AppContext, data: Data) => () => void): View {
  return (root, ctx) => {
    const dictionary = ctx.dictionary();
    if (!dictionary) {
      root.replaceChildren(downloadPanel(ctx, 'missing'));
      return () => {};
    }
    return view(root, ctx, { dictionary, index: indexOf(dictionary) });
  };
}

/** A Hebrew form in the nikud spelling, its transliteration as set. */
export function heOf(ctx: AppContext): (form: Form) => HTMLElement {
  const { translit } = ctx.settings();
  return (form) => hebrewWord(form, 'nikud', translit);
}

/** A word's row: the headword, its part of speech and first sense, anything else under them; a link to the card. */
export function wordItem(word: Word, he: (form: Form) => HTMLElement, ...extra: (Node | null | false)[]): HTMLElement {
  return h(
    'li',
    {},
    h(
      'a',
      { class: 'word-item', href: hashOf({ page: 'word', id: word.id }) },
      he(word.lemma),
      h(
        'span',
        { class: 'word-info' },
        h('span', { class: 'pos' }, texts.posShort[word.pos]),
        ' ',
        h('span', { class: 'ru' }, word.senses[0]?.ru.join(', ') ?? ''),
        ...extra,
      ),
    ),
  );
}

const PAGE = 50;

/** A list of rows shown PAGE at a time, "Показать ещё" adding the next ones. */
export function pagedList<T>(rows: readonly T[], row: (item: T) => HTMLElement): HTMLElement {
  const list = h('ul', { class: 'results' });
  const more = h('button', { type: 'button', class: 'more' }, texts.search.more);
  const box = h('div', {}, list, more);
  let shown = 0;
  const next = () => {
    list.append(...rows.slice(shown, shown + PAGE).map(row));
    shown = Math.min(rows.length, shown + PAGE);
    more.hidden = shown >= rows.length;
  };
  more.addEventListener('click', next);
  next();
  return box;
}
