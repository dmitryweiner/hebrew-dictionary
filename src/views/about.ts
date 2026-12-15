// The about page (decision 56): what the app is and how many words it has,
// how the dictionary was made — who wrote what and how it was checked —, the
// sources with what each gave and the licenses of those whose data ships
// (the attribution CC BY-SA and CC BY ask for), the licenses of the data and
// the code, the source code, where to report a mistake, the build's version.

import { h } from '../dom';
import { ISSUES, MAIL, REPO } from '../links';
import { counted, fill, formatNumber, texts } from '../texts';
import type { AppContext } from './context';

interface License {
  name: string;
  url: string;
}

const CC_BY_SA: License = { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const CC_BY: License = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' };
const GPL: License = { name: 'GPL-3.0-or-later', url: 'https://www.gnu.org/licenses/gpl-3.0.html' };

/** The dictionary's size when all its waves are out (plan, section 1). */
const GOAL = 10_000;

/** The sources by their own names; a build-only one ships nothing, so it has no license here. */
const SOURCES: { id: keyof typeof texts.about.sources; name: string; url: string; license?: License }[] = [
  { id: 'frequencyWords', name: 'FrequencyWords', url: 'https://github.com/hermitdave/FrequencyWords', license: CC_BY_SA },
  { id: 'wiktionary', name: 'Wiktionary', url: 'https://en.wiktionary.org/', license: CC_BY_SA },
  { id: 'hebrewVerbs', name: texts.about.hebrewVerbs, url: 'https://dmitryweiner.github.io/hebrew-verbs/', license: CC_BY_SA },
  { id: 'twemoji', name: 'Twemoji', url: 'https://github.com/jdecked/twemoji', license: CC_BY },
  { id: 'dicta', name: 'Dicta', url: 'https://dicta.org.il/' },
  { id: 'hspell', name: 'Hspell', url: 'http://hspell.ivrix.org.il/' },
  { id: 'markin', name: texts.about.markin, url: 'https://github.com/igor-markin/hebrew-frequency-list-2026' },
];

const licenseLink = ({ name, url }: License) => h('a', { class: 'license', href: url }, name);

/** A web address without its scheme, a line break allowed after each slash: github.com/<wbr>dmitryweiner/<wbr>… */
const address = (url: string) =>
  url
    .replace(/^https?:\/\//u, '')
    .split('/')
    .flatMap((part, i) => (i === 0 ? [part] : ['/', h('wbr'), part]));

/** 2026-12-09 → 09.12.2026 */
const russianDate = (iso: string) => iso.split('-').toReversed().join('.');

export function aboutView(root: HTMLElement, ctx: AppContext): () => void {
  const { words } = ctx.db.info;
  root.replaceChildren(
    h('h1', {}, texts.about.title),
    h('p', {}, texts.about.intro),
    h(
      'p',
      { class: 'about-words' },
      fill(words < GOAL ? texts.about.wordsGrowing : texts.about.words, { words: counted(words, texts.words), goal: formatNumber(GOAL) }),
    ),
    h('p', {}, texts.about.offline),
    h('p', {}, texts.about.storage),
    h('h2', {}, texts.about.sourcesHeading),
    h('p', { class: 'about-made' }, texts.about.made),
    h(
      'ul',
      { class: 'sources' },
      ...SOURCES.map(({ id, name, url, license }) =>
        h(
          'li',
          { 'data-source': id },
          h('a', { class: 'source-name', href: url }, name),
          ' — ',
          h('span', { class: 'what' }, texts.about.sources[id]),
          ' · ',
          license ? licenseLink(license) : h('span', { class: 'build-only' }, texts.about.buildOnly),
        ),
      ),
    ),
    h('h2', {}, texts.about.licensesHeading),
    h(
      'dl',
      { class: 'about-meta' },
      h('dt', {}, texts.about.data),
      h('dd', {}, licenseLink(CC_BY_SA)),
      h('dt', {}, texts.about.code),
      h('dd', {}, licenseLink(GPL)),
      h('dt', {}, texts.about.repo),
      h('dd', {}, h('a', { href: REPO }, ...address(REPO))),
      h('dt', {}, texts.about.mistake),
      h('dd', {}, h('a', { href: ISSUES }, texts.about.issues), texts.about.orMail, h('a', { href: `mailto:${MAIL}` }, MAIL)),
      h('dt', {}, texts.about.version),
      h('dd', { class: 'version' }, fill(texts.about.versionOf, { version: ctx.build.version, date: russianDate(ctx.build.date) })),
    ),
  );
  return () => {};
}
