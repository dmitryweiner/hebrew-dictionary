// The dictionary's download, started by the user (decision 3): its word
// count and size, the button, a progress bar with megabytes, a failure with
// a retry. The same panel, smaller, offers a new version of the dictionary:
// its word count and the words it adds (decision 57).

import { h } from '../dom';
import { counted, fill, formatNumber, size, texts } from '../texts';
import type { AppContext } from './context';

export function downloadPanel(ctx: AppContext, kind: 'missing' | 'outdated'): HTMLElement {
  const { info } = ctx.db;
  const total = size(info.gzipBytes);
  const button = h('button', { type: 'button', class: 'download primary' }, kind === 'missing' ? texts.db.download : texts.db.update);
  const bar = h('progress', { max: 1, value: 0, hidden: true });
  const status = h('p', { class: 'download-status', 'aria-live': 'polite' });

  button.addEventListener('click', () => {
    button.disabled = true;
    bar.hidden = false;
    status.textContent = '';
    status.classList.remove('error');
    // The bytes counted are unzipped; the user was told the zipped size: show its share.
    ctx.db
      .download((loaded, all) => {
        bar.value = all ? loaded / all : 0;
        status.textContent = fill(texts.db.progress, { done: size((info.gzipBytes * loaded) / Math.max(all, 1)), size: total });
      })
      .catch((error: unknown) => {
        console.warn(error);
        button.disabled = false;
        button.textContent = texts.db.retry;
        bar.hidden = true;
        status.textContent = texts.db.failed;
        status.classList.add('error');
      });
  });

  const words = counted(info.words, texts.words);
  if (kind === 'outdated') {
    const saved = ctx.dictionary()?.words.length ?? 0;
    const what = saved > 0 && info.words > saved ? fill(texts.db.added, { words, added: formatNumber(info.words - saved) }) : words;
    return h(
      'section',
      { class: 'download-panel outdated' },
      h('p', {}, fill(texts.db.outdated, { words: what, size: total })),
      button,
      bar,
      status,
    );
  }
  return h(
    'section',
    { class: 'download-panel' },
    h('h1', {}, texts.db.missing),
    h('p', { class: 'download-size' }, fill(texts.db.size, { words, size: total })),
    h('p', {}, texts.db.explain),
    button,
    bar,
    status,
  );
}
