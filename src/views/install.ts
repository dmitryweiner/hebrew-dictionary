// The offer to install the app (decision 77), on the dictionary tab: under
// the download panel, then above the search. Chrome's prompt on «Установить»,
// on an iPhone or iPad how to add it to the home screen; «Не сейчас» (or
// «Понятно») and an install end it for good. It shows itself when the
// browser's prompt comes later, and goes when answered.

import { h } from '../dom';
import { texts } from '../texts';
import type { AppContext } from './context';

/** The offer, put in its place by `place` whenever there is a way to install; returns its unsubscription. */
export function installOffer(ctx: AppContext, place: (offer: HTMLElement) => void): () => void {
  const offer = h('section', { class: 'install-offer', 'aria-label': texts.install.label });
  function draw() {
    const way = ctx.install.way();
    if (!way) {
      offer.remove();
      return;
    }
    const later = h('button', { type: 'button', class: 'later' }, way === 'ios' ? texts.install.understood : texts.install.later);
    later.addEventListener('click', () => ctx.install.dismiss());
    let install: HTMLButtonElement | null = null;
    if (way === 'prompt') {
      install = h('button', { type: 'button', class: 'install primary' }, texts.install.button);
      install.addEventListener('click', () => void ctx.install.prompt());
    }
    offer.replaceChildren(
      h('img', { class: 'install-icon', src: 'icon.svg', alt: '' }),
      h('p', {}, way === 'ios' ? texts.install.ios : texts.install.text),
      h('div', { class: 'install-actions' }, install, later),
    );
    if (!offer.isConnected) place(offer);
  }
  draw();
  return ctx.install.watch(draw);
}
