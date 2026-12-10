// The menorah of the binyanim (plans/2026-12-10-stage4-menorah.md, after
// hebrew-verbs): seven branches, hitpael in the middle, each active binyan
// on the right and its passive mirrored on the left, on one arc. A branch
// opens its binyan's card under the menorah: the meaning, the features, the
// model forms on פ־ע־ל, examples and the binyan's verbs. It needs no
// dictionary; once one is downloaded, the examples link their cards.

import {
  BINYAN_EXAMPLES,
  BINYAN_FORMS,
  BINYAN_HEBREW,
  BINYAN_KIND,
  MENORAH,
  PAIR,
  type BinyanExample,
  type BinyanForms,
  type BinyanKind,
} from '../binyanim';
import type { Binyan, Form } from '../dictionary';
import { h, withHebrew } from '../dom';
import { hashOf } from '../routes';
import { fill, texts } from '../texts';
import type { View } from './context';
import { heOf } from './items';

const SVG = 'http://www.w3.org/2000/svg';
const TENSES = ['present', 'past', 'future'] as const;

function svg(tag: string, attrs: Record<string, string | number>): SVGElement {
  const el = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  return el;
}

/**
 * The arms under the branches, in a box 700 wide: the branches' centres are
 * 100 apart, like the seven columns above. A pair's arms are the two halves
 * of one arc meeting the stem; the selected binyan's arm is coloured.
 */
function arms(selected: Binyan | undefined): SVGElement {
  const box = svg('svg', { class: 'menorah-arms', viewBox: '0 0 700 380', 'aria-hidden': 'true' });
  const arm = (binyan: Binyan, d: string) => {
    const kind = binyan === selected ? ` arm-selected kind-${BINYAN_KIND[binyan]}` : '';
    box.append(svg('path', { class: `arm${kind}`, d }));
  };
  box.append(
    svg('path', { class: 'arm', d: 'M 350 300 V 345' }),
    svg('path', { class: 'menorah-base', d: 'M 270 375 L 300 345 H 400 L 430 375 Z' }),
  );
  MENORAH.forEach((binyan, i) => {
    const r = Math.abs(i - 3) * 100;
    const x = 50 + i * 100;
    arm(binyan, r === 0 ? 'M 350 0 V 300' : `M ${x} 0 A ${r} ${r} 0 0 ${i < 3 ? 0 : 1} 350 ${r}`);
  });
  return box;
}

/** A binyan named in Russian and in Hebrew: "пиэль פִּעֵל". */
const nameOf = (b: Binyan) => [`${texts.binyanim[b]} `, h('span', { class: 'he', lang: 'he', dir: 'rtl' }, BINYAN_HEBREW[b])];

export function menorahView(binyan: Binyan | undefined): View {
  return (root, ctx) => {
    // The menorah's nikud is the point of its models: shown whatever the setting (decision 54).
    const he = heOf(ctx, 'nikud');
    const dictionary = ctx.dictionary();

    const branches = MENORAH.map((b) =>
      h(
        'a',
        { class: `branch branch-${BINYAN_KIND[b]}`, href: hashOf({ page: 'menorah', binyan: b }), 'aria-current': b === binyan && 'page' },
        h('span', { class: 'he', lang: 'he', dir: 'rtl' }, BINYAN_HEBREW[b]),
        h('span', { class: 'name' }, texts.binyanim[b]),
        h('span', { class: 'flame', 'aria-hidden': 'true' }),
      ),
    );
    const legend = h(
      'ul',
      { class: 'menorah-legend' },
      ...(['active', 'passive', 'reflexive'] satisfies BinyanKind[]).map((kind) =>
        h('li', {}, h('span', { class: `dot kind-${kind}`, 'aria-hidden': 'true' }), texts.menorah.kinds[kind]),
      ),
    );

    function formRows(forms: BinyanForms): HTMLElement[] {
      const formOf = (person: string, form: Form) => h('span', { class: 'binyan-form' }, h('span', { class: 'person' }, person), he(form));
      const infinitive = h(
        'tr',
        {},
        h('th', { scope: 'row' }, texts.menorah.infinitive),
        h('td', {}, forms.infinitive ? h('span', { class: 'binyan-form' }, he(forms.infinitive)) : texts.menorah.noInfinitive),
      );
      const tenses = TENSES.map((t) => {
        const persons: Readonly<Record<string, string>> = texts.menorah.persons[t];
        return h(
          'tr',
          {},
          h('th', { scope: 'row' }, texts.menorah.tenses[t]),
          h('td', {}, ...Object.entries(forms[t]).map(([slot, form]) => formOf(persons[slot] ?? '', form))),
        );
      });
      return [infinitive, ...tenses];
    }

    /** An example's row; a link to its card when the downloaded dictionary has it. */
    function exampleItem({ id, lemma, ru }: BinyanExample): HTMLElement {
      const content = [he(lemma), h('span', { class: 'word-info' }, h('span', { class: 'ru' }, ru))];
      const linked = dictionary?.words.some((w) => w.id === id) ?? false;
      return h(
        'li',
        {},
        linked
          ? h('a', { class: 'word-item', href: hashOf({ page: 'word', id }) }, ...content)
          : h('span', { class: 'word-item' }, ...content),
      );
    }

    /** The link to the binyan's verbs (decision 43): with their count once the dictionary is downloaded. */
    function verbs(b: Binyan): HTMLElement {
      const count = dictionary?.words.filter((w) => w.pos === 'verb' && w.binyan === b).length;
      const label = count === undefined ? texts.menorah.verbs : fill(texts.menorah.count, { n: count });
      return h(
        'p',
        { class: 'binyan-verbs' },
        count === 0 ? texts.menorah.none : h('a', { href: hashOf({ page: 'binyan', binyan: b }) }, label),
      );
    }

    function card(b: Binyan): HTMLElement {
      const kind = BINYAN_KIND[b];
      const pair = PAIR[b];
      const { meaning, features } = texts.menorah.binyanim[b];
      return h(
        'article',
        { class: `binyan-card kind-${kind}` },
        h('h2', {}, ...nameOf(b)),
        h('p', { class: 'kind' }, texts.menorah.kinds[kind]),
        h('p', { class: 'meaning' }, ...withHebrew(meaning)),
        pair &&
          h(
            'p',
            { class: 'pair' },
            `${kind === 'active' ? texts.menorah.passiveIs : texts.menorah.passiveOf} `,
            h('a', { href: hashOf({ page: 'menorah', binyan: pair }) }, ...nameOf(pair)),
          ),
        h('ul', { class: 'features' }, ...features.map((f) => h('li', {}, ...withHebrew(f)))),
        h('h3', {}, ...withHebrew(texts.menorah.model)),
        h('table', { class: 'binyan-forms' }, h('tbody', {}, ...formRows(BINYAN_FORMS[b]))),
        h('h3', {}, texts.menorah.examples),
        h('ul', { class: 'results binyan-examples' }, ...BINYAN_EXAMPLES[b].map(exampleItem)),
        verbs(b),
      );
    }

    root.replaceChildren(
      h(
        'section',
        { class: 'menorah-page' },
        h('h1', {}, texts.menorah.heading),
        h('p', { class: 'intro' }, texts.menorah.intro),
        h('nav', { class: 'menorah', 'aria-label': texts.menorah.branches }, h('div', { class: 'branches' }, ...branches), arms(binyan)),
        legend,
        binyan ? card(binyan) : h('p', { class: 'hint' }, texts.menorah.choose),
      ),
    );
    return () => {};
  };
}
