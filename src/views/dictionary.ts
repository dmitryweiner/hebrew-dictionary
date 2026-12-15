// The dictionary tab: the download panel until the dictionary is saved,
// then the search (decisions 33–35, 74–75): the field, the words found as
// one types, each a link to its card; the offer to install the app
// (decision 77). Empty, with a hint, until a query is
// given. The query stays in the hash (#/?q=…) without a redraw.

import { h, withHebrew } from '../dom';
import { hashOf } from '../routes';
import { describeHits, search, type Found } from '../search';
import { counted, fill, texts } from '../texts';
import type { AppContext, View } from './context';
import { downloadPanel } from './download';
import { installOffer } from './install';
import { heOf, needsDictionary, pagedList, spellingOf, wordItem } from './items';

function searchView(query: string) {
  return needsDictionary((root, ctx: AppContext, { index }) => {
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
      ctx.setLastSearch(hashOf({ page: 'dictionary', query: q }));
      if (q === '') {
        results.replaceChildren(h('p', { class: 'hint' }, ...withHebrew(texts.search.hint)));
        return;
      }
      const found = search(index, q);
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
    const form = h(
      'form',
      { class: 'search-form', role: 'search' },
      h('label', { class: 'search-label', for: 'search' }, texts.search.label),
      input,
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

/** The tab: the search (or the download panel) and the offer to install the app, under the panel or above the search. */
export function dictionaryView(query: string): View {
  const searchPage = searchView(query);
  return (root, ctx) => {
    const stopSearch = searchPage(root, ctx);
    const stopOffer = installOffer(ctx, (offer) => (ctx.dictionary() ? root.prepend(offer) : root.append(offer)));
    return () => {
      stopSearch();
      stopOffer();
    };
  };
}
