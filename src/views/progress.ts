// The progress page (decision 53, after hebrew-verbs): the meeting — how
// many words are met of the words by frequency, how many known; every game
// with how many of its open words are learned, how far it is open, the
// share of right answers and its hardest words, each a link to its card. A
// game played can be reset on its own, asked again under its button; every
// game at once is reset in the settings.

import { h } from '../dom';
import { GAMES, type GameId } from '../games';
import { gameProgress } from '../progress';
import { hashOf } from '../routes';
import { fill, texts } from '../texts';
import { heOf, needsDictionary } from './items';
import { resetBox } from './reset';
import { study } from './study';

const note = (text: string) => h('p', { class: 'note' }, text);
const tile = (label: string, value: string) => h('div', { class: 'tile' }, h('dt', {}, label), h('dd', {}, value));

export function progressView() {
  return needsDictionary((root, ctx, { dictionary }) => {
    const he = heOf(ctx);
    const games = study(ctx, dictionary);
    const pool = games.pool();

    function gameStats(game: GameId): HTMLElement {
      const heading = h('h2', {}, h('a', { href: hashOf({ page: 'game', game }) }, texts.games.names[game]));
      const progress = gameProgress(pool, ctx.learner.gameStats(game), games.words);
      if (progress.answers === 0) return h('article', { class: 'game-stats', 'data-game': game }, heading, note(texts.progress.notPlayed));

      const { learned, open, total, answers, correct, hardest } = progress;
      const body = h(
        'div',
        {},
        h(
          'dl',
          { class: 'tiles' },
          tile(texts.progress.learned, fill(texts.progress.of, { n: learned, total: open })),
          tile(texts.progress.opened, fill(texts.progress.of, { n: open, total })),
          tile(texts.progress.right, `${Math.round((100 * correct) / answers)} %`),
          tile(texts.progress.answers, String(answers)),
        ),
        h('h3', {}, texts.progress.hardest),
        hardest.length === 0
          ? note(texts.progress.noMistakes)
          : h(
              'ul',
              { class: 'hardest' },
              ...hardest.map(({ word, stat }) =>
                h(
                  'li',
                  {},
                  h(
                    'a',
                    { class: 'word-item', href: hashOf({ page: 'word', id: word.id }) },
                    he(word.lemma),
                    h('span', { class: 'ru' }, word.senses[0]?.ru.join(', ') ?? ''),
                    h('span', { class: 'mistakes' }, fill(texts.progress.wrong, { wrong: stat.wrong, shown: stat.shown })),
                  ),
                ),
              ),
            ),
      );
      const reset = resetBox({
        label: texts.progress.reset,
        question: fill(texts.progress.resetQuestion, { game: texts.games.names[game] }),
        done: texts.progress.resetDone,
        yes: texts.settings.reset,
        onReset() {
          ctx.learner.reset(game);
          body.replaceChildren(note(texts.progress.notPlayed));
        },
      });
      return h('article', { class: 'game-stats', 'data-game': game }, heading, body, reset);
    }

    const met = ctx.learner.met();
    root.replaceChildren(
      h('h1', {}, texts.progress.heading),
      h('p', { class: 'hint' }, texts.progress.intro),
      h(
        'p',
        { class: 'meeting-progress' },
        fill(texts.meeting.progress, {
          known: pool.filter((w) => met.has(w.id)).length,
          total: pool.length,
          skipped: games.words.length - pool.length,
        }),
      ),
      ...GAMES.map(gameStats),
    );
    return () => {};
  });
}
