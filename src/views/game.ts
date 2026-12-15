// A game (decision 49, after hebrew-verbs/src/views/game.ts): a round of up
// to ten tasks with a progress bar; after an answer the word's card with its
// picture takes the right option's place, alone after a right answer, and
// the game waits for "Дальше" (a right answer moves on by itself when the
// autoNext setting is on). The round ends with the results, a star for each
// word, and "Повторить ошибки". A round of words by frequency starts with a
// card of each of its words not met yet (decision 48); "Уже знаю" there picks
// the round again.

import { checkWritten } from '../answer';
import type { Form, Word } from '../dictionary';
import { h, hebrewWord } from '../dom';
import { gameSenses, promptNote, translationOf, type GameId } from '../games';
import { normalizeInput } from '../hebrew';
import { toMeet } from '../meeting';
import type { Question } from '../questions';
import { hashOf } from '../routes';
import { current, mistakes, newRound, record, retryRound, type Round } from '../round';
import { fill, texts } from '../texts';
import type { AppContext } from './context';
import { gameHead } from './head';
import { needsDictionary, spellingOf } from './items';
import { listening } from './listen';
import { meetCard } from './meet-card';
import { withAnswer, backToGames, meetActions, type Answers } from './meeting';
import { picture } from './picture';
import { starButton } from './star';
import { study } from './study';

/** How long a right answer stays on screen before the next task, with autoNext on. */
export const CORRECT_DELAY = 1500;

type ChoiceQuestion = Extract<Question, { game: 'he-ru' | 'ru-he' }>;
type WriteQuestion = Extract<Question, { game: 'write' }>;

export function gameView(game: GameId) {
  return needsDictionary((root, ctx: AppContext, { dictionary }) => {
    const { translit, autoNext, rude } = ctx.settings();
    const games = study(ctx, dictionary);
    const fromCards = games.source() === 'cards';
    const title = fromCards ? `${texts.games.names[game]} · ${texts.game.fromCards}` : texts.games.names[game];
    const start = () => newRound(game, games.open(game), ctx.learner.gameStats(game), games.words, spellingOf(ctx), ctx.now(), ctx.random);
    let round: Round = start();
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** Digit keys 1–4 pick an option while a choice task waits for an answer. */
    let pickByKey: ((index: number) => void) | undefined;

    const he = (form: Form) => hebrewWord(form, round.spelling, translit);
    const word = (w: Word) => he(w.lemma);
    const senses = (w: Word) =>
      gameSenses(w, rude)
        .map((s) => s.ru.join(', '))
        .join('; ');

    // Listening after a right answer: stay on it.
    const { listen, noVoice, stop: stopListening } = listening(ctx, () => clearTimeout(timer));

    function head(): HTMLElement {
      const n = round.results.length;
      const total = round.questions.length;
      return gameHead(title, n, total, fill(texts.game.count, { n: Math.min(n + 1, total), total }));
    }

    /** The answer's card: picture, headword with its sound, the senses, and a remark. */
    function feedback(correct: boolean, shown: Word, remark: Node | null, last: boolean): HTMLElement {
      const next = h('button', { type: 'button', class: 'next primary' }, last ? texts.game.results : texts.game.next);
      next.addEventListener('click', () => {
        clearTimeout(timer);
        showTask();
      });
      const box = h(
        'div',
        { class: `feedback ${correct ? 'good' : 'bad'}` },
        h('p', { class: 'verdict' }, correct ? `✓ ${texts.game.right}` : `✗ ${texts.game.wrong}`),
        h(
          'div',
          { class: 'word-card' },
          shown.emoji && picture(shown.emoji, ctx.emoji),
          h(
            'div',
            { class: 'word-text' },
            h('div', { class: 'big-word' }, word(shown), listen(shown.lemma.nikud)),
            h('p', { class: 'ru' }, senses(shown)),
          ),
        ),
        remark && h('p', { class: 'remark' }, remark),
        next,
      );
      queueMicrotask(() => next.focus());
      if (autoNext && correct && !remark) timer = setTimeout(showTask, CORRECT_DELAY);
      return box;
    }

    function answered(correct: boolean, shown: Word, remark: Node | null = null): HTMLElement {
      pickByKey = undefined;
      const q = current(round);
      if (q) ctx.learner.answer(game, q.word, correct);
      round = record(round, correct);
      return feedback(correct, shown, remark, current(round) === undefined);
    }

    /** What each option shows, and its other side, revealed after a mistake: what the chosen one means. */
    function sides(q: ChoiceQuestion): { face: Node; reveal: Node | string }[] {
      if (q.game === 'he-ru') return q.options.map((w) => ({ face: h('span', { class: 'ru' }, translationOf(w)), reveal: word(w) }));
      return q.options.map((w) => ({ face: word(w), reveal: translationOf(w) }));
    }

    function choiceTask(q: ChoiceQuestion, area: HTMLElement): HTMLElement {
      const options = sides(q);
      const buttons = options.map(({ face }, i) => {
        const button = h('button', { type: 'button', class: 'option' }, face);
        button.addEventListener('click', () => pick(i));
        return button;
      });
      function pick(i: number) {
        if (pickByKey === undefined || i >= buttons.length) return;
        const correct = i === q.answer;
        const shown = answered(correct, q.word);
        // The card in place of the right option, where the eye already is: alone after a right
        // answer; after a mistake the others stay, each with what it is.
        if (correct) {
          area.replaceChildren(shown);
          return;
        }
        buttons.forEach((button, j) => {
          button.disabled = true;
          if (j === i) button.classList.add('wrong');
          const reveal = options[j]?.reveal;
          if (reveal) button.append(h('span', { class: 'reveal' }, reveal));
        });
        buttons[q.answer]?.replaceWith(shown);
      }
      pickByKey = pick;
      area.replaceChildren(...buttons);
      area.className = 'options';
      return area;
    }

    function writeTask(q: WriteQuestion, area: HTMLElement): HTMLElement {
      const input = h('input', {
        type: 'text',
        class: 'answer-input',
        lang: 'he',
        dir: 'rtl',
        autocomplete: 'off',
        autocapitalize: 'off',
        spellcheck: 'false',
        'aria-label': texts.game.answerLabel,
      });
      const check = h('button', { type: 'submit', class: 'primary' }, texts.game.check);
      const dontKnow = h('button', { type: 'button', class: 'dont-know' }, texts.game.dontKnow);
      const actions = h('div', { class: 'write-actions' }, check, dontKnow);
      const form = h('form', { class: 'write' }, input, actions);

      /** The card takes the buttons' place, and the field's too unless a wrong answer is typed in it. */
      function finish(correct: boolean, shown: Word, remark: Node | null) {
        input.readOnly = true;
        const answer = answered(correct, shown, remark);
        if (correct || normalizeInput(input.value) === '') {
          area.replaceChildren(answer);
          return;
        }
        input.classList.add('wrong');
        actions.remove();
        area.append(answer);
      }
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (input.readOnly) return;
        if (normalizeInput(input.value) === '') {
          input.focus();
          return;
        }
        const verdict = checkWritten(input.value, q.accepted);
        if (!verdict.correct) return finish(false, q.word, null);
        const remark = verdict.finalLetters
          ? h('span', {}, `${texts.game.finalLetters} `, hebrewWord(verdict.word.lemma, 'plain', false))
          : verdict.word === q.word
            ? null
            : h('span', {}, texts.game.otherWord);
        finish(true, verdict.word, remark);
      });
      dontKnow.addEventListener('click', () => finish(false, q.word, null));
      area.replaceChildren(form);
      area.className = 'answer';
      // On a phone this opens the system keyboard at once: it is the only way to type.
      queueMicrotask(() => input.focus());
      return area;
    }

    /** The task's card: the headword with 🔊, or the translation with its part of speech and note. */
    function card(q: Question): HTMLElement {
      if (q.game === 'he-ru')
        return h('div', { class: 'task-card' }, h('div', { class: 'big-word' }, word(q.word), listen(q.word.lemma.nikud)));
      const note = promptNote(q.word);
      return h(
        'div',
        { class: 'task-card' },
        h('p', { class: 'prompt' }, translationOf(q.word)),
        note && h('p', { class: 'prompt-note' }, note),
      );
    }

    function showTask() {
      clearTimeout(timer);
      const q = current(round);
      if (!q) return showSummary();
      // The answer's card appears in it: a screen reader hears it.
      const area = h('div', { 'aria-live': 'polite' });
      root.replaceChildren(
        h(
          'section',
          { class: 'game' },
          head(),
          card(q),
          q.game === 'he-ru' && noVoice(),
          h('p', { class: 'task' }, texts.game.task[q.game]),
          q.game === 'write' ? writeTask(q, area) : choiceTask(q, area),
        ),
      );
    }

    /** The round's words not met yet, a card at a time, then its first task; a word known picks the round again. */
    function meet(words: readonly Word[], i = 0, answers: Answers = words.map(() => undefined)) {
      const met = words[i];
      if (!met) return answers.some(Boolean) ? begin() : showTask();
      const { actions, first } = meetActions(
        ctx,
        met,
        (known) => meet(words, i + 1, withAnswer(answers, i, known)),
        i > 0 ? () => meet(words, i - 1, answers) : undefined,
      );
      root.replaceChildren(
        h(
          'section',
          { class: 'game meeting' },
          head(),
          h('p', { class: 'meet-label' }, fill(texts.meeting.newWord, { n: i + 1, total: words.length })),
          meetCard(met, ctx, he, listen),
          noVoice(),
          actions,
        ),
      );
      queueMicrotask(() => first.focus());
    }

    /** A new round, from the statistics as they are now. */
    function begin() {
      round = start();
      play();
    }

    /** The round's meeting where it needs one, then its tasks. */
    function play() {
      if (round.questions.length === 0) {
        root.replaceChildren(h('section', { class: 'summary' }, h('h1', {}, title), h('p', {}, texts.game.noWords), backToGames()));
        return;
      }
      if (fromCards) return showTask();
      meet(
        toMeet(
          round.questions.map((q) => q.word),
          ctx.learner.met(),
        ),
      );
    }

    function showSummary() {
      const right = round.results.filter(Boolean).length;
      const total = round.questions.length;
      const wrong = mistakes(round);
      const items = round.questions.map((q, i) => {
        const ok = round.results[i] === true;
        return h(
          'li',
          { class: ok ? 'good' : 'bad' },
          h('span', { class: 'mark', 'aria-label': ok ? texts.game.right : texts.game.wrong }, ok ? '✓' : '✗'),
          // The round is over: a word opens its card.
          h('a', { class: 'to-card', href: hashOf({ page: 'word', id: q.word.id }) }, word(q.word)),
          h('span', { class: 'ru' }, translationOf(q.word)),
          starButton(ctx, q.word, { compact: true }),
        );
      });
      const retry = h('button', { type: 'button', class: 'retry primary' }, texts.summary.retry);
      retry.addEventListener('click', () => {
        round = retryRound(round, games.words, ctx.random);
        showTask();
      });
      const again = h('button', { type: 'button', class: wrong.length ? 'again' : 'again primary' }, texts.summary.again);
      again.addEventListener('click', begin);
      const first = wrong.length > 0 ? retry : again;
      root.replaceChildren(
        h(
          'section',
          { class: 'summary' },
          h('h1', {}, texts.summary.heading),
          h('p', { class: 'score' }, fill(texts.summary.score, { right, total }), right === total && ` · ${texts.summary.perfect}`),
          h('ol', { class: 'round-results' }, ...items),
          h('div', { class: 'actions' }, wrong.length > 0 && retry, again, backToGames()),
        ),
      );
      queueMicrotask(() => first.focus());
    }

    const onKey = (event: KeyboardEvent) => {
      const index = Number(event.key) - 1;
      if (pickByKey && !event.ctrlKey && !event.metaKey && !event.altKey && index >= 0 && index < 4) pickByKey(index);
    };
    document.addEventListener('keydown', onKey);
    play();
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      stopListening();
    };
  });
}
