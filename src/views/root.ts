// A root's bush (decision 38): the root large, its words grouped — verbs by
// binyan (פָּעַל … הִתְפַּעֵל), nouns, adjectives, adverbs, the rest — each
// group by frequency, each word a link to its card.

import { BINYANIM, type Word } from '../dictionary';
import { h } from '../dom';
import { counted, fill, texts } from '../texts';
import type { AppContext } from './context';
import { heOf, needsDictionary, wordItem } from './items';

type Group = keyof typeof texts.root.groups;
const GROUPS: readonly Group[] = ['verb', 'noun', 'adj', 'adv', 'other'];
const groupOf = (word: Word): Group =>
  word.pos === 'verb' || word.pos === 'noun' || word.pos === 'adj' || word.pos === 'adv' ? word.pos : 'other';
const binyanOrder = (word: Word) => (word.binyan ? BINYANIM.indexOf(word.binyan) : 0);

export function rootView(letters: string) {
  return needsDictionary((root, ctx: AppContext, { index }) => {
    const he = heOf(ctx);
    const words = index.roots.get(letters) ?? [];
    const title = h('h1', { class: 'root-title' }, h('span', { class: 'he', lang: 'he', dir: 'rtl' }, letters.split('').join('־')));
    if (words.length === 0) {
      root.replaceChildren(title, h('p', { class: 'hint' }, texts.root.none));
      return () => {};
    }
    const groups = GROUPS.flatMap((group) => {
      const own = words.filter((w) => groupOf(w) === group).toSorted((a, b) => binyanOrder(a) - binyanOrder(b) || a.rank - b.rank);
      if (own.length === 0) return [];
      return [
        h('h2', {}, texts.root.groups[group]),
        h(
          'ul',
          { class: 'results' },
          ...own.map((w) => wordItem(w, he, w.binyan ? h('span', { class: 'binyan-name' }, texts.binyanim[w.binyan]) : null)),
        ),
      ];
    });
    root.replaceChildren(
      title,
      h('p', { class: 'root-count' }, fill(texts.root.count, { words: counted(words.length, texts.words) })),
      h('div', { class: 'bush' }, ...groups),
    );
    return () => {};
  });
}
