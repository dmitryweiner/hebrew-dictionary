// About the app: what it is, offline use, the licenses and the version. The
// sources with their licenses come with the real data (stage 6).

import { h } from '../dom';
import { fill, texts } from '../texts';
import type { AppContext } from './context';

/** 2026-12-09 → 09.12.2026 */
const russianDate = (iso: string) => iso.split('-').toReversed().join('.');

export function aboutView(root: HTMLElement, ctx: AppContext): () => void {
  root.replaceChildren(
    h('h1', {}, texts.about.title),
    h('p', {}, texts.about.intro),
    h('p', {}, texts.about.offline),
    h('p', {}, texts.about.license),
    h('p', { class: 'version' }, fill(texts.about.version, { version: ctx.build.version, date: russianDate(ctx.build.date) })),
  );
  return () => {};
}
