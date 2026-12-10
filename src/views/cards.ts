// The learner's cards (decision 51): how many, how many learned in all three
// games; the list, the newest first — each word a link to its card, three
// dots for the games it is learned in, its star to take it back; "Играть с
// моими карточками" turns the games to the cards.

import type { Word } from '../dictionary';
import { h } from '../dom';
import { GAMES, gameWords } from '../games';
import { learnedIn } from '../progress';
import { hashOf } from '../routes';
import { counted, fill, texts } from '../texts';
import { heOf, needsDictionary, wordItem } from './items';
import { starButton } from './star';

export function cardsView() {
  return needsDictionary((root, ctx, { dictionary }) => {
    const he = heOf(ctx);
    const inGames = new Set(gameWords(dictionary.words, ctx.settings().rude));
    const byId = new Map(dictionary.words.map((w) => [w.id, w]));

    const dots = (word: Word) => {
      if (!inGames.has(word)) return h('span', { class: 'not-in-games' }, texts.cards.notInGames);
      const n = learnedIn(word.id, ctx.learner.stats());
      const label = fill(texts.cards.learnedIn, { n });
      return h(
        'span',
        { class: 'learned-dots', role: 'img', 'aria-label': label, title: label },
        '●'.repeat(n) + '○'.repeat(GAMES.length - n),
      );
    };

    function show() {
      const cards = ctx.learner
        .cards()
        .toReversed()
        .flatMap((id) => byId.get(id) ?? []);
      if (cards.length === 0) {
        root.replaceChildren(h('h1', {}, texts.tabs.cards), h('p', { class: 'hint cards-empty' }, texts.cards.empty));
        return;
      }
      const learned = cards.filter((w) => inGames.has(w) && learnedIn(w.id, ctx.learner.stats()) === GAMES.length).length;
      const play = h('a', { class: 'button primary play-cards', href: hashOf({ page: 'games' }) }, texts.cards.play);
      play.addEventListener('click', () => ctx.learner.setSource('cards'));
      root.replaceChildren(
        h('h1', {}, texts.tabs.cards),
        h('p', { class: 'cards-count' }, fill(texts.cards.count, { words: counted(cards.length, texts.words), learned })),
        h(
          'ul',
          { class: 'results card-list' },
          ...cards.map((word) => {
            const item = wordItem(word, he, dots(word));
            item.append(starButton(ctx, word, { compact: true, onChange: show }));
            return item;
          }),
        ),
        h('p', {}, play),
      );
    }

    show();
    return () => {};
  });
}
