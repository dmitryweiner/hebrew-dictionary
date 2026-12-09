// A tab whose stage has not come yet: its title and "скоро" (plan, section 6).

import { h } from '../dom';
import { texts } from '../texts';
import type { View } from './context';

export function soonView(title: string): View {
  return (root) => {
    root.replaceChildren(h('h1', {}, title), h('p', { class: 'hint' }, texts.soon));
    return () => {};
  };
}
