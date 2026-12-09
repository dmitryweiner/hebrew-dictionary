// Settings: the transliteration, the downloaded dictionary (its word count,
// its removal asked again under the button) and a link to the about page.

import { h } from '../dom';
import { hashOf } from '../routes';
import { counted, fill, texts } from '../texts';
import type { AppContext } from './context';
import { resetBox } from './reset';

export function settingsView(root: HTMLElement, ctx: AppContext): () => void {
  const translit = h('input', { type: 'checkbox', name: 'translit' });
  translit.checked = ctx.settings().translit;
  translit.addEventListener('change', () => ctx.saveSettings({ ...ctx.settings(), translit: translit.checked }));

  const dictionary = ctx.dictionary();
  root.replaceChildren(
    h('h1', {}, texts.settings.title),
    h('label', { class: 'toggle' }, translit, h('span', {}, texts.settings.translit)),
    h('h2', {}, texts.settings.db),
    h(
      'p',
      { class: 'db-info' },
      dictionary ? fill(texts.settings.dbInfo, { words: counted(dictionary.words.length, texts.words) }) : texts.settings.dbMissing,
    ),
    resetBox({
      label: texts.settings.remove,
      question: texts.settings.removeAsk,
      done: '',
      disabled: !dictionary,
      onReset: () => void ctx.db.remove(),
    }),
    h('p', {}, h('a', { class: 'about-link', href: hashOf({ page: 'about' }) }, texts.settings.about)),
  );
  return () => {};
}
