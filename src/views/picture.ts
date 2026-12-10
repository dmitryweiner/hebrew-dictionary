// A word's picture (decision 37): its emoji, each one the font lacks
// replaced by its Twemoji copy where there is one (decision 59); without a
// copy the emoji stays as text.

import { h } from '../dom';
import { emojiFile, emojiParts, type EmojiSupport } from '../emoji';

export function picture(emoji: string, support: EmojiSupport): HTMLElement {
  const el = h('span', { class: 'picture', 'aria-hidden': 'true' });
  for (const part of emojiParts(emoji)) {
    const slot = h('span', {}, part);
    el.append(slot);
    if (support.renders(part)) continue;
    support
      .twemoji()
      .then((copies) => {
        const svg = copies[emojiFile(part)];
        if (svg) slot.replaceWith(h('img', { alt: part, src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` }));
      })
      .catch(() => {}); // the emoji as text is the fallback
  }
  return el;
}
