// A word's card for meeting it (decision 48): its picture, the headword with
// its sound, part of speech and gender, the senses (a rude one only when the
// settings let it in, decision 55), the first example with its sound.

import type { Form, Word } from '../dictionary';
import { h, withHebrew } from '../dom';
import { gameSenses } from '../games';
import type { AppContext } from './context';
import { posAndGender } from './items';
import { picture } from './picture';

const hebrew = (text: string) => h('span', { class: 'he', lang: 'he', dir: 'rtl' }, text);

/** `he` shows a form in the spelling of the settings, `listen` gives its 🔊. */
export function meetCard(word: Word, ctx: AppContext, he: (form: Form) => HTMLElement, listen: (text: string) => HTMLElement): HTMLElement {
  const example = word.examples[0];
  return h(
    'div',
    { class: 'task-card meet-card' },
    h(
      'div',
      { class: 'word-card' },
      word.emoji && picture(word.emoji, ctx.emoji),
      h(
        'div',
        { class: 'word-text' },
        h('div', { class: 'big-word' }, he(word.lemma), listen(word.lemma.nikud)),
        h('p', { class: 'word-meta' }, posAndGender(word)),
      ),
    ),
    h(
      'ol',
      { class: 'senses' },
      ...gameSenses(word, ctx.settings().rude).map((s) =>
        h('li', {}, s.ru.join(', '), s.note && h('span', { class: 'sense-note' }, ' — ', ...withHebrew(s.note))),
      ),
    ),
    example &&
      h(
        'div',
        { class: 'meet-example' },
        h('p', { class: 'example-he' }, hebrew(example.he), listen(example.he)),
        h('p', { class: 'example-ru' }, example.ru),
      ),
  );
}
