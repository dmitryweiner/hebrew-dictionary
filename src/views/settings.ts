// Settings: the transliteration, the nikud, moving on after a right answer,
// the rude words in the games (decisions 54–55), the Hebrew voice (its name,
// or how to install one), the downloaded dictionary (its word count, a new
// version's offer, decision 57, its removal asked again under the button),
// the games' progress reset (the cards stay, decision 53) and a link to the
// about page.

import { h, withHebrew } from '../dom';
import { hashOf } from '../routes';
import { counted, fill, texts } from '../texts';
import type { Settings } from '../storage';
import type { AppContext } from './context';
import { downloadPanel } from './download';
import { resetBox } from './reset';

export function settingsView(root: HTMLElement, ctx: AppContext): () => void {
  const toggle = (name: keyof Settings, label: string) => {
    const box = h('input', { type: 'checkbox', name });
    box.checked = ctx.settings()[name];
    box.addEventListener('change', () => ctx.saveSettings({ ...ctx.settings(), [name]: box.checked }));
    return h('label', { class: 'toggle' }, box, h('span', {}, ...withHebrew(label)));
  };

  const voice = h('div', { class: 'voice-status', 'aria-live': 'polite' });
  const showVoice = () => {
    const name = ctx.speaker.voice();
    voice.replaceChildren(
      ...(name
        ? [h('p', {}, fill(texts.settings.voiceFound, { name }))]
        : [
            h('p', {}, texts.settings.voiceMissing),
            h('ul', {}, ...texts.settings.voiceHowTo.map((line) => h('li', {}, line))),
            h('p', {}, texts.settings.voiceReload),
          ]),
    );
  };
  showVoice();
  const stopVoice = ctx.speaker.watch(showVoice);

  const dictionary = ctx.dictionary();
  root.replaceChildren(
    h('h1', {}, texts.settings.title),
    toggle('translit', texts.settings.translit),
    toggle('nikud', texts.settings.nikud),
    h('h2', {}, texts.settings.voice),
    voice,
    h('h2', {}, texts.settings.db),
    h(
      'p',
      { class: 'db-info' },
      dictionary ? fill(texts.settings.dbInfo, { words: counted(dictionary.words.length, texts.words) }) : texts.settings.dbMissing,
    ),
    ...(dictionary && ctx.db.status() === 'outdated' ? [downloadPanel(ctx, 'outdated')] : []),
    resetBox({
      label: texts.settings.remove,
      question: texts.settings.removeAsk,
      done: '',
      name: 'db-remove',
      disabled: !dictionary,
      onReset: () => void ctx.db.remove(),
    }),
    h('h2', {}, texts.settings.games),
    toggle('autoNext', texts.settings.autoNext),
    toggle('rude', texts.settings.rude),
    resetBox({
      label: texts.settings.resetGames,
      question: texts.settings.resetGamesAsk,
      done: texts.settings.resetGamesDone,
      yes: texts.settings.reset,
      name: 'games-reset',
      onReset: () => ctx.learner.reset(),
    }),
    h('p', {}, h('a', { class: 'progress-link', href: hashOf({ page: 'progress' }) }, texts.games.progress)),
    h('p', {}, h('a', { class: 'about-link', href: hashOf({ page: 'about' }) }, texts.settings.about)),
  );
  return stopVoice;
}
