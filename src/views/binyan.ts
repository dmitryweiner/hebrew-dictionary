// A binyan's frequent verbs (decision 39): its name, how many verbs of it
// the dictionary has, the first 100 by frequency, and a link to its branch
// of the menorah, which tells about the binyan (decision 43).

import { BINYAN_HEBREW } from '../binyanim';
import type { Binyan } from '../dictionary';
import { h } from '../dom';
import { hashOf } from '../routes';
import { fill, texts } from '../texts';
import type { AppContext } from './context';
import { heOf, needsDictionary, wordItem } from './items';

const SHOWN = 100;

export function binyanView(binyan: Binyan) {
  return needsDictionary((root, ctx: AppContext, { index }) => {
    const he = heOf(ctx);
    const verbs = index.words.filter((w) => w.pos === 'verb' && w.binyan === binyan);
    root.replaceChildren(
      h('h1', {}, `${texts.binyanim[binyan]} · `, h('span', { class: 'he', lang: 'he', dir: 'rtl' }, BINYAN_HEBREW[binyan])),
      h('p', { class: 'binyan-count' }, fill(texts.binyan.count, { n: verbs.length })),
      h('p', {}, h('a', { class: 'menorah-link', href: hashOf({ page: 'menorah', binyan }) }, texts.binyan.menorah)),
      h('ul', { class: 'results' }, ...verbs.slice(0, SHOWN).map((w) => wordItem(w, he))),
    );
    return () => {};
  });
}
