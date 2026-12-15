// The star that adds a word to the learner's cards and takes it back
// (decision 51): on a word's card, in the meeting, in a round's results and
// in the list of cards.

import type { Word } from '../dictionary';
import { h } from '../dom';
import { texts } from '../texts';
import type { AppContext } from './context';

/** `compact`: the star alone, its words for a screen reader and a hint (a list's row, a card's corner). */
export function starButton(
  ctx: AppContext,
  word: Word,
  { compact = false, onChange }: { compact?: boolean; onChange?: (on: boolean) => void } = {},
) {
  const button = h('button', { type: 'button', class: compact ? 'star compact' : 'star' });
  const show = () => {
    const on = ctx.learner.cards().includes(word.id);
    button.setAttribute('aria-pressed', String(on));
    button.textContent = compact ? (on ? '★' : '☆') : on ? texts.cards.added : texts.cards.add;
    if (compact) {
      button.setAttribute('aria-label', on ? texts.cards.remove : texts.cards.add);
      button.setAttribute('title', on ? texts.cards.remove : texts.cards.add);
    }
  };
  button.addEventListener('click', () => {
    const on = !ctx.learner.cards().includes(word.id);
    ctx.learner.setCard(word.id, on);
    show();
    onChange?.(on);
  });
  show();
  return button;
}
