// The dictionary tab: the download panel until the dictionary is saved,
// then the search field — empty, with a hint, until something is typed
// (plan, section 3). The query lives in the hash (#/?q=…); the search itself
// comes with stage 3.

import { h, withHebrew } from '../dom';
import { hashOf } from '../routes';
import { texts } from '../texts';
import type { AppContext } from './context';
import { downloadPanel } from './download';

export function dictionaryView(query: string) {
  return (root: HTMLElement, ctx: AppContext): (() => void) => {
    if (!ctx.dictionary()) {
      root.replaceChildren(downloadPanel(ctx, 'missing'));
      return () => {};
    }
    const input = h('input', {
      type: 'search',
      id: 'search',
      class: 'search',
      lang: 'he ru',
      dir: 'auto',
      autocomplete: 'off',
      spellcheck: false,
      placeholder: texts.search.placeholder,
    });
    input.value = query;
    const onInput = () => history.replaceState(null, '', hashOf({ page: 'dictionary', query: input.value.trim() }));
    input.addEventListener('input', onInput);
    root.replaceChildren(
      ...(ctx.db.status() === 'outdated' ? [downloadPanel(ctx, 'outdated')] : []),
      h('label', { class: 'search-label', for: 'search' }, texts.search.label),
      input,
      h('p', { class: 'hint' }, ...withHebrew(texts.search.hint)),
    );
    return () => input.removeEventListener('input', onInput);
  };
}
