// The dictionary tab: the download panel until the dictionary is saved,
// then the search (decisions 33–35): the field and the model under it, the
// words found as one types, each a link to its card. Empty, with a hint,
// until a query or a model is given. The query and the model stay in the
// hash (#/?q=…&model=…) without a redraw.

import { BINYAN_HEBREW } from '../binyanim';
import { BINYANIM, type Word } from '../dictionary';
import { h, withHebrew } from '../dom';
import { MODELS, type ModelKind } from '../models';
import { hashOf } from '../routes';
import { describeHits, ofModel, search, type Found } from '../search';
import { counted, fill, texts } from '../texts';
import type { AppContext } from './context';
import { downloadPanel } from './download';
import { heOf, needsDictionary, pagedList, spellingOf, wordItem } from './items';

const KINDS: readonly ModelKind[] = ['pattern', 'participle', 'suffix'];

/** The model's choice: all words, the binyanim, then the models that have words, each with its count. */
function modelSelect(words: readonly Word[], model: string): HTMLSelectElement {
  const count = (m: string) => words.filter((w) => ofModel(w, m)).length;
  const select = h(
    'select',
    { id: 'model', class: 'model-select' },
    h('option', { value: '' }, texts.search.allWords),
    h(
      'optgroup',
      { label: texts.search.binyanim },
      ...BINYANIM.map((b) => h('option', { value: b }, `${texts.binyanim[b]} — ${BINYAN_HEBREW[b]} (${count(b)})`)),
    ),
    ...KINDS.map((kind) =>
      h(
        'optgroup',
        { label: texts.models.kinds[kind] },
        ...MODELS.filter((m) => m.kind === kind).flatMap((m) => {
          const n = count(m.pattern);
          return n === 0 ? [] : [h('option', { value: m.pattern }, `${m.translit} — ${m.pattern} (${n})`)];
        }),
      ),
    ),
  );
  select.value = model;
  return select;
}

export function dictionaryView(query: string, model: string) {
  return needsDictionary((root, ctx: AppContext, { dictionary, index }) => {
    const he = heOf(ctx);
    const spelling = spellingOf(ctx);
    const input = h('input', {
      type: 'search',
      id: 'search',
      class: 'search',
      lang: 'he ru',
      dir: 'auto', // Hebrew types right to left, Russian left to right
      enterkeyhint: 'search',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: false,
      placeholder: texts.search.placeholder,
    });
    input.value = query;
    const select = modelSelect(dictionary.words, model);
    const results = h('div', { class: 'search-results', 'aria-live': 'polite' });

    const item = ({ word, prefix, hits }: Found) => {
      const described = describeHits(hits);
      const shown = prefix && described.length === 0 ? [{ form: word.lemma, label: '' }] : described;
      return wordItem(
        word,
        he,
        ...shown.map(({ form, label }) =>
          h(
            'span',
            { class: 'hit' },
            prefix && `${prefix}־ + `,
            h('span', { class: 'he', lang: 'he', dir: 'rtl' }, form[spelling]),
            label && ` · ${label}`,
          ),
        ),
      );
    };

    function show() {
      const q = input.value.trim();
      ctx.setLastSearch(hashOf({ page: 'dictionary', query: q, model: select.value }));
      if (q === '' && select.value === '') {
        results.replaceChildren(h('p', { class: 'hint' }, ...withHebrew(texts.search.hint)));
        return;
      }
      const found = search(index, q, select.value);
      results.replaceChildren(
        h(
          'p',
          { class: 'found' },
          found.length ? fill(texts.search.found, { words: counted(found.length, texts.words) }) : texts.search.nothing,
        ),
        ...(found.length ? [pagedList(found, item)] : []),
      );
    }

    const update = () => {
      show();
      // replaceState fires no hashchange: the view stays, the field keeps its focus.
      history.replaceState(history.state, '', ctx.lastSearch());
    };
    input.addEventListener('input', update);
    select.addEventListener('change', update);
    const form = h(
      'form',
      { class: 'search-form', role: 'search' },
      h('label', { class: 'search-label', for: 'search' }, texts.search.label),
      input,
      h('label', { class: 'model-label' }, h('span', {}, texts.search.model), select),
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      input.blur(); // closes a phone's keyboard over the list
    });

    root.replaceChildren(...(ctx.db.status() === 'outdated' ? [downloadPanel(ctx, 'outdated')] : []), form, results);
    show();
    return () => {};
  });
}
