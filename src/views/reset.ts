// A destructive action asked again right under its button (as in
// hebrew-verbs, not confirm()): the question with its yes and "Отмена", then
// a line telling it is done. The settings remove the dictionary and reset
// the games with it, the progress page one game.

import { h } from '../dom';
import { texts } from '../texts';

export interface ResetOptions {
  label: string;
  question: string;
  done: string;
  /** The answer that does it: «Удалить» unless told. */
  yes?: string;
  /** A class of the box, to tell it from another on the page. */
  name?: string;
  disabled?: boolean;
  onReset: () => void;
}

export function resetBox({
  label,
  question,
  done,
  yes: yesLabel = texts.settings.confirm,
  name,
  disabled = false,
  onReset,
}: ResetOptions): HTMLElement {
  const reset = h('button', { type: 'button', class: 'reset', disabled }, label);
  const yes = h('button', { type: 'button', class: 'reset-yes danger' }, yesLabel);
  const cancel = h('button', { type: 'button', class: 'reset-cancel' }, texts.settings.cancel);
  const confirm = h('div', { class: 'reset-confirm', hidden: true }, h('p', {}, question), h('div', { class: 'actions' }, yes, cancel));
  const status = h('p', { class: 'reset-status', 'aria-live': 'polite' });
  reset.addEventListener('click', () => {
    confirm.hidden = false;
    status.textContent = '';
    cancel.focus();
  });
  cancel.addEventListener('click', () => {
    confirm.hidden = true;
    reset.focus();
  });
  yes.addEventListener('click', () => {
    onReset();
    confirm.hidden = true;
    reset.disabled = true;
    status.textContent = done;
  });
  return h('div', { class: name ? `reset-box ${name}` : 'reset-box' }, reset, confirm, status);
}
