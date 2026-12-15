// The meeting with the words (decision 48, after hebrew-verbs): the next
// words by frequency the learner has not met, a card at a time — "Понятно"
// meets a word, "Уже знаю" leaves it out of the games, the star adds it to
// the cards, "Назад" shows the word before, whose answer may change
// (decision 73); then the words met, "Проверить себя" (the first game),
// "Ещё 5" and the way back.

import type { Word } from '../dictionary';
import { h } from '../dom';
import { translationOf } from '../games';
import { nextToMeet } from '../meeting';
import { hashOf } from '../routes';
import { fill, texts } from '../texts';
import type { AppContext } from './context';
import { gameHead } from './head';
import { heOf, needsDictionary } from './items';
import { listening } from './listen';
import { meetCard } from './meet-card';
import { starButton } from './star';
import { study } from './study';

/**
 * The buttons under a card met: "Назад" where `back` is given, "Понятно",
 * "Уже знаю" and the star. An answer replaces the word's answer before
 * (a meeting shows only words neither met nor known); `next` goes on.
 */
export function meetActions(
  ctx: AppContext,
  word: Word,
  next: (known: boolean) => void,
  back?: () => void,
): { actions: HTMLElement; first: HTMLButtonElement } {
  const answer = (known: boolean) => {
    ctx.learner.setMet(word.id, !known);
    ctx.learner.setKnown(word.id, known);
    next(known);
  };
  const got = h('button', { type: 'button', class: 'meet-next primary' }, texts.meeting.got);
  got.addEventListener('click', () => answer(false));
  const know = h('button', { type: 'button', class: 'meet-known' }, texts.meeting.know);
  know.addEventListener('click', () => answer(true));
  let before: HTMLButtonElement | undefined;
  if (back) {
    before = h('button', { type: 'button', class: 'meet-back' }, texts.meeting.back);
    before.addEventListener('click', back);
  }
  return { actions: h('div', { class: 'meet-actions' }, got, before, know, starButton(ctx, word)), first: got };
}

/** A meeting's answers by the words' places: true for "Уже знаю", false for "Понятно", none yet. */
export type Answers = readonly (boolean | undefined)[];
export const withAnswer = (answers: Answers, i: number, known: boolean): Answers => answers.with(i, known);

/** The way back to the games tab, after a meeting or a round. */
export const backToGames = () => h('a', { class: 'button back', href: hashOf({ page: 'games' }) }, texts.summary.back);

export function meetingView() {
  return needsDictionary((root, ctx, { dictionary }) => {
    const he = heOf(ctx);
    const { listen, noVoice, stop } = listening(ctx);
    const games = study(ctx, dictionary);

    function show(batch: readonly Word[], i: number, answers: Answers) {
      const word = batch[i];
      if (!word)
        return showDone(
          batch.filter((_, j) => answers[j] === false),
          answers.filter(Boolean).length,
        );
      const { actions, first } = meetActions(
        ctx,
        word,
        (known) => show(batch, i + 1, withAnswer(answers, i, known)),
        i > 0 ? () => show(batch, i - 1, answers) : undefined,
      );
      root.replaceChildren(
        h(
          'section',
          { class: 'game meeting' },
          gameHead(texts.meeting.name, i, batch.length, fill(texts.meeting.count, { n: i + 1, total: batch.length })),
          meetCard(word, ctx, he, listen),
          noVoice(),
          actions,
        ),
      );
      queueMicrotask(() => first.focus());
    }

    function showDone(met: readonly Word[], skipped: number) {
      const more = nextToMeet(games.pool(), ctx.learner.met()).length;
      const again = h('button', { type: 'button', class: 'more' }, fill(texts.meeting.more, { n: more }));
      again.addEventListener('click', begin);
      const check = h('a', { class: 'button primary check', href: hashOf({ page: 'game', game: 'he-ru' }) }, texts.meeting.check);
      root.replaceChildren(
        h(
          'section',
          { class: 'summary' },
          h('h1', {}, texts.meeting.done),
          h('p', { class: 'score' }, fill(texts.meeting.met, { n: met.length })),
          skipped > 0 && h('p', { class: 'skipped' }, fill(texts.meeting.skipped, { n: skipped })),
          met.length > 0 &&
            h(
              'ol',
              { class: 'round-results' },
              ...met.map((word) =>
                h(
                  'li',
                  {},
                  h('a', { class: 'to-card', href: hashOf({ page: 'word', id: word.id }) }, he(word.lemma)),
                  h('span', { class: 'ru' }, translationOf(word)),
                ),
              ),
            ),
          h('div', { class: 'actions' }, check, more > 0 && again, backToGames()),
        ),
      );
      queueMicrotask(() => check.focus());
    }

    function begin() {
      const batch = nextToMeet(games.pool(), ctx.learner.met());
      if (batch.length > 0)
        return show(
          batch,
          0,
          batch.map(() => undefined),
        );
      root.replaceChildren(
        h(
          'section',
          { class: 'meeting-over' },
          h('h1', {}, texts.meeting.name),
          h('p', {}, texts.meeting.allKnown),
          h('div', { class: 'actions' }, backToGames()),
        ),
      );
    }

    begin();
    return stop;
  });
}
