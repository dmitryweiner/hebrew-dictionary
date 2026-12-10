// The games tab (decision 47): where the words come from — by frequency or
// the learner's cards, one switch for every game, remembered — the meeting
// with how many words are met (not of how many: hebrew-verbs, decision 78),
// each game with how many of its words are learned, and the progress page.

import { h } from '../dom';
import { GAMES, type Source } from '../games';
import { hashOf } from '../routes';
import { isLearned } from '../stats';
import { fill, texts } from '../texts';
import { needsDictionary } from './items';
import { study } from './study';

export function gamesView() {
  return needsDictionary((root, ctx, { dictionary }) => {
    const games = study(ctx, dictionary);
    const list = h('ul', { class: 'games' });

    function showGames() {
      const met = ctx.learner.met();
      const meeting = h(
        'li',
        {},
        h(
          'a',
          { class: 'meet-link', href: hashOf({ page: 'meet' }) },
          h('span', { class: 'game-name' }, texts.meeting.name),
          h('span', { class: 'meet-progress' }, fill(texts.meeting.known, { known: games.pool().filter((w) => met.has(w.id)).length })),
        ),
      );
      const items = GAMES.map((game) => {
        const open = games.open(game);
        const stats = ctx.learner.gameStats(game);
        const learned = open.filter((w) => isLearned(stats.words[w.id])).length;
        return h(
          'li',
          {},
          h(
            'a',
            { class: 'game-link', href: hashOf({ page: 'game', game }), 'data-game': game },
            h('span', { class: 'game-name' }, texts.games.names[game]),
            h('span', { class: 'game-progress' }, fill(texts.games.learned, { learned, open: open.length })),
          ),
        );
      });
      list.replaceChildren(meeting, ...items);
    }

    const cards = games.cards().length;
    const source = games.source();
    const radio = (value: Source, label: string) => {
      const input = h('input', { type: 'radio', name: 'source', value, disabled: value === 'cards' && cards === 0 });
      input.checked = value === source;
      input.addEventListener('change', () => {
        if (!input.checked) return;
        ctx.learner.setSource(value);
        showGames();
      });
      return h('label', { class: `source-${value}` }, input, label);
    };

    showGames();
    root.replaceChildren(
      h('h1', {}, texts.tabs.games),
      h('p', { class: 'hint' }, texts.games.hint),
      h(
        'fieldset',
        { class: 'source' },
        h('legend', {}, texts.games.source),
        radio('frequency', texts.games.sources.frequency),
        radio('cards', fill(texts.games.sources.cards, { n: cards })),
      ),
      ...(cards === 0 ? [h('p', { class: 'source-note' }, texts.games.noCards)] : []),
      list,
      h('p', { class: 'to-progress' }, h('a', { class: 'button progress-link', href: hashOf({ page: 'progress' }) }, texts.games.progress)),
    );
    return () => {};
  });
}
