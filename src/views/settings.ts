// Settings in groups, as a phone's settings (decision 87): the view (the
// transliteration, the nikud, decision 54), the voice (the Hebrew voices,
// best first, the chosen one and a sample, a better voice to download, or how
// to install one; decisions 83–85), the games (moving on after a right
// answer, the rude words, decision 55, the progress, its reset — the cards
// stay, decision 53), the dictionary (its word count, a new version's offer,
// decision 57, its removal asked again under the button). The about page is
// the footer's link.

import { h, withHebrew } from '../dom';
import { hashOf } from '../routes';
import { onlyStandard, VOICE_SAMPLE, type VoiceInfo } from '../speech';
import type { Settings } from '../storage';
import { counted, fill, texts } from '../texts';
import type { AppContext } from './context';
import { downloadPanel } from './download';
import { resetBox } from './reset';

type Flag = Exclude<keyof Settings, 'voice'>;

/** A group of settings: its title and rows; `name` tells it from the others. */
const group = (name: string, title: string, ...rows: (Node | false)[]) =>
  h('section', { class: `settings-group settings-${name}` }, h('h2', {}, title), ...rows);

/** «Carmit — улучшенный», the name alone when the quality is unknown. */
const voiceName = (voice: VoiceInfo) => (voice.quality ? `${voice.name} — ${texts.settings.voiceQuality[voice.quality]}` : voice.name);

const howTo = (intro: string, lines: string[], className: string) =>
  h(
    'div',
    { class: className },
    h('p', {}, intro),
    h('ul', {}, ...lines.map((line) => h('li', {}, line))),
    h('p', { class: 'hint' }, texts.settings.voiceReload),
  );

export function settingsView(root: HTMLElement, ctx: AppContext): () => void {
  const toggle = (name: Flag, label: string, hint: string) => {
    const box = h('input', { type: 'checkbox', name });
    box.checked = ctx.settings()[name];
    box.addEventListener('change', () => ctx.saveSettings({ ...ctx.settings(), [name]: box.checked }));
    return h(
      'label',
      { class: 'toggle' },
      h('span', { class: 'toggle-text' }, h('span', {}, label), h('span', { class: 'hint' }, ...withHebrew(hint))),
      box,
    );
  };

  const voice = h('div', { class: 'voice-status', 'aria-live': 'polite' });
  const showVoice = () => {
    const voices = ctx.speaker.voices();
    const current = ctx.speaker.voice();
    if (!current) {
      voice.replaceChildren(howTo(texts.settings.voiceMissing, texts.settings.voiceHowTo, 'voice-missing'));
      return;
    }
    let chooser: HTMLElement;
    if (voices.length > 1) {
      const select = h('select', { name: 'voice', id: 'voice' }, ...voices.map((v) => h('option', { value: v.id }, voiceName(v))));
      select.value = current.id;
      select.addEventListener('change', () => ctx.saveSettings({ ...ctx.settings(), voice: select.value }));
      chooser = h('label', { class: 'voice-choice' }, h('span', {}, texts.settings.voiceLabel), select);
    } else
      chooser = h(
        'p',
        { class: 'voice-choice' },
        h('span', {}, texts.settings.voiceLabel),
        h('span', { class: 'voice-name' }, voiceName(current)),
      );
    const sample = h('button', { type: 'button', class: 'voice-sample' }, texts.settings.voiceListen);
    sample.addEventListener('click', () => ctx.speaker.say(VOICE_SAMPLE));
    voice.replaceChildren(
      chooser,
      sample,
      ...(onlyStandard(voices) ? [howTo(texts.settings.voiceBetter, texts.settings.voiceBetterHowTo, 'voice-better')] : []),
    );
  };
  showVoice();
  const stopVoice = ctx.speaker.watch(showVoice);

  const dictionary = ctx.dictionary();
  root.replaceChildren(
    h('h1', {}, texts.settings.title),
    group(
      'view',
      texts.settings.view,
      toggle('translit', texts.settings.translit, texts.settings.translitHint),
      toggle('nikud', texts.settings.nikud, texts.settings.nikudHint),
    ),
    group('voice', texts.settings.voice, voice),
    group(
      'games',
      texts.settings.games,
      toggle('autoNext', texts.settings.autoNext, texts.settings.autoNextHint),
      toggle('rude', texts.settings.rude, texts.settings.rudeHint),
      h('a', { class: 'progress-link row-link', href: hashOf({ page: 'progress' }) }, texts.games.progress),
      resetBox({
        label: texts.settings.resetGames,
        question: texts.settings.resetGamesAsk,
        done: texts.settings.resetGamesDone,
        yes: texts.settings.reset,
        name: 'games-reset',
        onReset: () => ctx.learner.reset(),
      }),
    ),
    group(
      'dictionary',
      texts.settings.db,
      h(
        'p',
        { class: 'db-info' },
        dictionary ? fill(texts.settings.dbInfo, { words: counted(dictionary.words.length, texts.words) }) : texts.settings.dbMissing,
      ),
      dictionary !== null && ctx.db.status() === 'outdated' && downloadPanel(ctx, 'outdated'),
      resetBox({
        label: texts.settings.remove,
        question: texts.settings.removeAsk,
        done: '',
        name: 'db-remove',
        disabled: !dictionary,
        onReset: () => void ctx.db.remove(),
      }),
    ),
  );
  return stopVoice;
}
