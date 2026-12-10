// The models tab (decision 31): what a model is, a link to the binyanim
// (the verbs' models), the models that have words in groups — patterns,
// participles, suffixes — each with its transliteration, meaning, word count
// and two examples; and a model's page with its words by frequency.

import { BINYAN_HEBREW } from '../binyanim';
import { h, withHebrew } from '../dom';
import { MODELS, type Model, type ModelKind } from '../models';
import { hashOf } from '../routes';
import { counted, texts } from '../texts';
import type { AppContext } from './context';
import { heOf, needsDictionary, pagedList, wordItem } from './items';

const KINDS: readonly ModelKind[] = ['pattern', 'participle', 'suffix'];
const EXAMPLES = 2;
const hebrew = (text: string) => h('span', { class: 'he', lang: 'he', dir: 'rtl' }, text);
const meaning = (model: Model) => h('p', { class: 'model-meaning' }, ...withHebrew(texts.models.meanings[model.pattern] ?? ''));

export const modelsView = needsDictionary((root, _ctx: AppContext, { index }) => {
  const groups = KINDS.map((kind) => {
    const items = MODELS.filter((m) => m.kind === kind).flatMap((model) => {
      const words = index.words.filter((w) => w.model === model.pattern);
      if (words.length === 0) return [];
      return [
        h(
          'li',
          {},
          h(
            'a',
            { class: 'model-item', href: hashOf({ page: 'model', model: model.pattern }) },
            h(
              'span',
              { class: 'model-head' },
              h('span', { class: 'model-pattern he', lang: 'he', dir: 'rtl' }, model.pattern),
              ` ${model.translit} · `,
              h('span', { class: 'model-count' }, counted(words.length, texts.words)),
            ),
            meaning(model),
            h(
              'span',
              { class: 'model-examples' },
              ...words.slice(0, EXAMPLES).flatMap((w, i) => [i > 0 ? ', ' : '', hebrew(w.lemma.nikud)]),
            ),
          ),
        ),
      ];
    });
    return items.length ? [h('h2', {}, texts.models.kinds[kind]), h('ul', { class: 'model-list' }, ...items)] : [];
  });
  root.replaceChildren(
    h('h1', {}, texts.models.title),
    h('p', {}, ...withHebrew(texts.models.intro)),
    h('p', {}, h('a', { class: 'menorah-link', href: hashOf({ page: 'menorah' }) }, texts.models.verbs)),
    h('div', { class: 'models' }, ...groups.flat()),
  );
  return () => {};
});

export function modelView(pattern: string) {
  return needsDictionary((root, ctx: AppContext, { index }) => {
    const model = MODELS.find((m) => m.pattern === pattern);
    const back = h('a', { class: 'back', href: hashOf({ page: 'models' }) }, texts.models.back);
    if (!model) {
      root.replaceChildren(back);
      return () => {};
    }
    const he = heOf(ctx);
    const words = index.words.filter((w) => w.model === model.pattern);
    root.replaceChildren(
      back,
      h('h1', { class: 'model-title' }, hebrew(model.pattern), h('span', { class: 'translit' }, model.translit)),
      meaning(model),
      ...(model.binyan
        ? [
            h(
              'p',
              {},
              `${texts.models.binyan}: `,
              h(
                'a',
                { class: 'binyan', href: hashOf({ page: 'binyan', binyan: model.binyan }) },
                `${texts.binyanim[model.binyan]} `,
                hebrew(BINYAN_HEBREW[model.binyan]),
              ),
            ),
          ]
        : []),
      h('h2', {}, `${texts.models.words} · ${counted(words.length, texts.words)}`),
      pagedList(words, (w) => wordItem(w, he)),
    );
    return () => {};
  });
}
