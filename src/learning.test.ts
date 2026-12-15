// @vitest-environment jsdom
// The learner's pages (plans/2026-12-10-stage5-games.md): the star and "Уже
// знаю" on a word's card, my cards, the games tab, the meeting, a round of
// each game with its results, the progress page.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Word } from './dictionary';
import { gameWords, translationOf } from './games';
import { hashOf } from './routes';
import { emptyGameStats } from './stats';
import { emptyState, loadState, saveState, type SavedState } from './storage';
import { $, $$, button, click, fakeDatabase, fakeSpeaker, field, go, MemoryStorage, SAMPLE, settle, start, text } from './testing';
import { fill, texts } from './texts';

const WORDS = gameWords(SAMPLE.words, false);
const ids = (list: readonly Word[]) => list.map((w) => w.id);
const byId = (id: string): Word => {
  const word = SAMPLE.words.find((w) => w.id === id);
  if (!word) throw new Error(`no ${id}`);
  return word;
};
/** A storage holding this state over the empty one. */
function storageWith(state: Partial<SavedState> = {}) {
  const storage = new MemoryStorage();
  saveState(storage, { ...emptyState(), ...state });
  return storage;
}
/** The first words of the games met, so a round asks at once. */
const MET = ids(WORDS.slice(0, 40));
const saved = (storage: MemoryStorage) => loadState(storage);

/** The word a he-ru task asks: its headword on the task's card. */
function asked(): Word {
  const he = text('.task-card .big-word .he');
  const word = WORDS.find((w) => w.lemma.nikud === he || w.lemma.plain === he);
  if (!word) throw new Error(`no word for ${he}`);
  return word;
}
const options = () => $$('.options button.option');
/** Picks the right option of a he-ru task, or a wrong one. */
function pick(right: boolean) {
  const translation = translationOf(asked());
  const option = options().find((o) => (o.querySelector('.ru')?.textContent === translation) === right);
  if (!option) throw new Error('no option');
  option.click();
}

let stop: () => void = () => {};
beforeEach(async () => {
  await go('#/');
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe("a word's card (decision 52)", () => {
  it('adds the word to the cards with its star and takes it back', async () => {
    const storage = storageWith();
    stop = await start({ storage });
    await go(hashOf({ page: 'word', id: 'ספר' }));
    // The star alone in the headword's corner, its words for a screen reader and a hint.
    expect(text('.card button.star')).toBe('☆');
    expect($('.card button.star')?.getAttribute('aria-label')).toBe(texts.cards.add);
    expect($('.card button.star')?.getAttribute('title')).toBe(texts.cards.add);
    expect($('.card button.star')?.getAttribute('aria-pressed')).toBe('false');
    click('.card button.star');
    expect(text('.card button.star')).toBe('★');
    expect($('.card button.star')?.getAttribute('aria-pressed')).toBe('true');
    expect(saved(storage).cards).toEqual(['ספר']);
    click('.card button.star');
    expect(saved(storage).cards).toEqual([]);
  });

  it('tells a word marked "Уже знаю" and takes the mark off', async () => {
    const storage = storageWith({ known: ['ספר'] });
    stop = await start({ storage });
    await go(hashOf({ page: 'word', id: 'ספר' }));
    expect(text('.known-mark')).toContain(texts.known.mark);
    click('.known-mark button');
    expect(saved(storage).known).toEqual([]);
    expect($('.known-mark')).toBeNull();
    await go(hashOf({ page: 'word', id: 'כתב' }));
    expect($('.known-mark')).toBeNull();
  });
});

describe('my cards (decision 51)', () => {
  it('tell how to add a card while there is none', async () => {
    stop = await start({ storage: storageWith() });
    await go('#/cards');
    expect(text('h1')).toBe(texts.tabs.cards);
    expect(text('.cards-empty')).toBe(texts.cards.empty);
    expect($('.card-list')).toBeNull();
  });

  it('need the dictionary', async () => {
    stop = await start({ db: fakeDatabase().db });
    await go('#/cards');
    expect(text('h1')).toBe(texts.db.missing);
  });

  it('list the cards, the newest first, with the games each is learned in, and remove one', async () => {
    const learned = { open: 20, words: { ספר: { shown: 3, correct: 3, wrong: 0, streak: 3, lastSeen: 1 } } };
    const storage = storageWith({ cards: ['ספר', 'כתב', 'ה'], stats: { 'he-ru': learned, write: learned } });
    stop = await start({ storage });
    await go('#/cards');
    expect($$('.card-list .word-item').map((a) => decodeURIComponent(a.getAttribute('href') ?? ''))).toEqual(
      ['ה', 'כתב', 'ספר'].map((id) => `#/word/${id}`),
    );
    expect(text('.cards-count')).toBe(fill(texts.cards.count, { words: '3 слова', learned: 0 }));
    const dots = $$('.card-list .learned-dots');
    expect(dots.map((d) => d.getAttribute('aria-label'))).toEqual([2, 0].map((n) => fill(texts.cards.learnedIn, { n })).toReversed());
    // A prefix is never asked in the games.
    expect(text('.card-list li:first-child .not-in-games')).toBe(texts.cards.notInGames);
    click('.card-list li:last-child button.star');
    expect(saved(storage).cards).toEqual(['כתב', 'ה']);
    expect($$('.card-list li')).toHaveLength(2);
  });

  it('switch the games to the cards', async () => {
    const storage = storageWith({ cards: ['ספר'] });
    stop = await start({ storage });
    await go('#/cards');
    click('a.play-cards');
    expect(saved(storage).source).toBe('cards');
  });
});

describe('the games tab (decision 47)', () => {
  it('offers the words by frequency, the meeting, the three games and the progress', async () => {
    stop = await start({ storage: storageWith() });
    await go('#/games');
    expect(text('h1')).toBe(texts.tabs.games);
    expect(field('input[name="source"][value="frequency"]')?.checked).toBe(true);
    expect(field('input[name="source"][value="cards"]')?.disabled).toBe(true);
    expect(text('.source-note')).toBe(texts.games.noCards);
    expect(text('a.meet-link .meet-progress')).toBe(fill(texts.meeting.known, { known: 0 }));
    expect($$('a.game-link').map((a) => a.getAttribute('href'))).toEqual(['#/games/he-ru', '#/games/ru-he', '#/games/write']);
    expect(text('a.game-link .game-progress')).toBe(fill(texts.games.learned, { learned: 0, open: 20 }));
    expect($('a.progress-link')?.getAttribute('href')).toBe('#/games/progress');
  });

  it('remembers the cards as the words, and counts their games over them', async () => {
    const storage = storageWith({ cards: ['ספר', 'כתב'] });
    stop = await start({ storage });
    await go('#/games');
    expect(text('label.source-cards')).toBe(fill(texts.games.sources.cards, { n: 2 }));
    const cards = field('input[name="source"][value="cards"]');
    if (!cards) throw new Error('no switch');
    cards.checked = true;
    cards.dispatchEvent(new Event('change'));
    expect(saved(storage).source).toBe('cards');
    expect(text('a.game-link .game-progress')).toBe(fill(texts.games.learned, { learned: 0, open: 2 }));
  });
});

describe('the meeting (decision 48)', () => {
  it('shows the ten most frequent words a card at a time, hiding the tabs', async () => {
    const fake = fakeSpeaker();
    const storage = storageWith();
    stop = await start({ storage, speaker: fake.speaker });
    await go('#/games/meet');
    expect(document.body.classList.contains('exercise')).toBe(true);
    expect(text('.game-head .count')).toBe('1 / 10');
    expect(text('.meet-card .big-word .he')).toBe(WORDS[0]?.lemma.nikud);
    expect(text('.meet-card .senses')).toContain(translationOf(WORDS[0] ?? byId('אני')));
    click('.meet-card .big-word .listen');
    expect(fake.say).toHaveBeenCalledWith(WORDS[0]?.lemma.nikud);
    click('button.meet-next');
    expect(saved(storage).met).toEqual([WORDS[0]?.id]);
    expect(text('.game-head .count')).toBe('2 / 10');
    click('button.meet-known');
    expect(saved(storage).known).toEqual([WORDS[1]?.id]);
    click('button.star');
    expect(saved(storage).cards).toEqual([WORDS[2]?.id]);
    for (let i = 2; i < 10; i++) click('button.meet-next');
    expect(text('.summary h1')).toBe(texts.meeting.done);
    expect(text('.summary .score')).toBe(fill(texts.meeting.met, { n: 9 }));
    expect(text('.summary .skipped')).toBe(fill(texts.meeting.skipped, { n: 1 }));
    expect($('.summary a.check')?.getAttribute('href')).toBe('#/games/he-ru');
    click('button.more');
    expect(text('.game-head .count')).toBe('1 / 5');
    expect(text('.meet-card .big-word .he')).toBe(WORDS[10]?.lemma.nikud);
    await go('#/games');
    expect(document.body.classList.contains('exercise')).toBe(false);
  });

  it('goes back to the word before, and its answer may change (decision 73)', async () => {
    const storage = storageWith();
    stop = await start({ storage });
    await go('#/games/meet');
    expect($('button.meet-back')).toBeNull();
    click('button.meet-next');
    click('button.meet-back');
    expect(text('.game-head .count')).toBe('1 / 10');
    expect(text('.meet-card .big-word .he')).toBe(WORDS[0]?.lemma.nikud);
    expect($('button.meet-back')).toBeNull();
    click('button.meet-known');
    expect(saved(storage).known).toEqual([WORDS[0]?.id]);
    expect(saved(storage).met).toEqual([]);
    click('button.meet-back');
    click('button.meet-next');
    expect(saved(storage).known).toEqual([]);
    expect(saved(storage).met).toEqual([WORDS[0]?.id]);
    for (let i = 1; i < 10; i++) click('button.meet-next');
    expect(text('.summary .score')).toBe(fill(texts.meeting.met, { n: 10 }));
    expect($('.summary .skipped')).toBeNull();
  });

  it('leaves the rude words out unless the settings let them in (decision 55)', async () => {
    const rude = byId('חרא');
    const before = ids(gameWords(SAMPLE.words, true).filter((w) => w.rank < rude.rank));
    stop = await start({ storage: storageWith({ met: before }) });
    await go('#/games/meet');
    expect(text('.meet-card .big-word .he')).not.toBe(rude.lemma.nikud);
    stop();
    stop = await start({ storage: storageWith({ met: before, settings: { ...emptyState().settings, rude: true } }) });
    await go('#/games/meet');
    expect(text('.meet-card .big-word .he')).toBe(rude.lemma.nikud);
  });
});

describe('a round (decision 49)', () => {
  it('meets its words not met yet first, then asks', async () => {
    const storage = storageWith();
    stop = await start({ storage });
    await go('#/games/he-ru');
    expect(text('.meet-label')).toBe(fill(texts.meeting.newWord, { n: 1, total: 10 }));
    for (let i = 0; i < 10; i++) click('button.meet-next');
    expect(saved(storage).met.toSorted()).toEqual(ids(WORDS.slice(0, 10)).toSorted());
    expect(text('.task')).toBe(texts.game.task['he-ru']);
    expect(options()).toHaveLength(4);
  });

  it("goes back in a round's meeting too; a word known after all picks the round again", async () => {
    const storage = storageWith();
    stop = await start({ storage });
    await go('#/games/he-ru');
    click('button.meet-next');
    click('button.meet-back');
    expect(text('.meet-label')).toBe(fill(texts.meeting.newWord, { n: 1, total: 10 }));
    click('button.meet-known');
    for (let i = 1; i < 10; i++) click('button.meet-next');
    expect(saved(storage).known).toHaveLength(1);
    expect(text('.meet-label')).toBe(fill(texts.meeting.newWord, { n: 1, total: 1 }));
  });

  it('picks the round again when a word of its meeting is known already', async () => {
    const storage = storageWith();
    stop = await start({ storage });
    await go('#/games/he-ru');
    click('button.meet-known');
    const known = saved(storage).known;
    expect(known).toHaveLength(1);
    // The meeting goes on; then the round is picked again, and its one word not met is met.
    for (let i = 1; i < 10; i++) click('button.meet-next');
    expect(text('.meet-label')).toBe(fill(texts.meeting.newWord, { n: 1, total: 1 }));
    expect(text('.meet-card .big-word .he')).toBe(WORDS[10]?.lemma.nikud);
    click('button.meet-next');
    expect(text('.task')).toBe(texts.game.task['he-ru']);
    const round = new Set<string>();
    for (let i = 0; i < 10; i++) {
      round.add(asked().id);
      pick(true);
      click('button.next');
    }
    expect(round.size).toBe(10);
    expect(round.has(known[0] ?? '')).toBe(false);
  });

  it('shows the answer in place of the right option and counts it', async () => {
    const storage = storageWith({ met: MET });
    stop = await start({ storage });
    await go('#/games/he-ru');
    expect(document.body.classList.contains('exercise')).toBe(true);
    const word = asked();
    pick(true);
    expect(text('.feedback .verdict')).toBe(`✓ ${texts.game.right}`);
    expect(options()).toEqual([]);
    expect(text('.feedback .big-word .he')).toBe(word.lemma.nikud);
    expect(saved(storage).stats['he-ru']?.words[word.id]).toMatchObject({ shown: 1, correct: 1, streak: 1 });
    click('button.next');
    expect(text('.game-head .count')).toBe('2 / 10');
  });

  it('after a mistake keeps the options, marks the wrong one and tells each one', async () => {
    const storage = storageWith({ met: MET });
    stop = await start({ storage });
    await go('#/games/he-ru');
    const word = asked();
    pick(false);
    expect(text('.feedback .verdict')).toBe(`✗ ${texts.game.wrong}`);
    expect($$('.options button.option.wrong')).toHaveLength(1);
    expect($$('.options button.option')).toHaveLength(3);
    expect($$('.options .reveal')).toHaveLength(3);
    expect(saved(storage).stats['he-ru']?.words[word.id]).toMatchObject({ shown: 1, wrong: 1 });
  });

  it('ends with the results, a star for each word, and the round of its mistakes', async () => {
    const storage = storageWith({ met: MET });
    stop = await start({ storage });
    await go('#/games/he-ru');
    const wrong = asked();
    pick(false);
    click('button.next');
    for (let i = 1; i < 10; i++) {
      pick(true);
      click('button.next');
    }
    expect(text('.summary h1')).toBe(texts.summary.heading);
    expect(text('.summary .score')).toBe(fill(texts.summary.score, { right: 9, total: 10 }));
    expect($$('.round-results li')).toHaveLength(10);
    expect(text('.round-results li:first-child .mark')).toBe('✗');
    click('.round-results li:first-child button.star');
    expect(saved(storage).cards).toEqual([wrong.id]);
    click('button.retry');
    expect(text('.game-head .count')).toBe('1 / 1');
    expect(asked()).toBe(wrong);
  });

  it('moves on by itself after a right answer when the setting says so', async () => {
    stop = await start({ storage: storageWith({ met: MET, settings: { ...emptyState().settings, autoNext: true } }) });
    await go('#/games/he-ru');
    vi.useFakeTimers();
    pick(true);
    expect(text('.game-head .count')).toBe('1 / 10');
    vi.advanceTimersByTime(1500);
    expect(text('.game-head .count')).toBe('2 / 10');
  });

  it('picks an option with the keys 1–4', async () => {
    stop = await start({ storage: storageWith({ met: MET }) });
    await go('#/games/he-ru');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '2' }));
    expect($('.feedback')).not.toBeNull();
  });

  it('asks a translation in ru-he with its part of speech, and offers words in the spelling set', async () => {
    stop = await start({ storage: storageWith({ met: MET, settings: { ...emptyState().settings, nikud: false } }) });
    await go('#/games/ru-he');
    expect(text('.task')).toBe(texts.game.task['ru-he']);
    expect(text('.task-card .prompt-note')).toMatch(/^[а-я]+\./u);
    const hebrew = $$('.options .he').map((el) => el.textContent ?? '');
    expect(hebrew.every((he) => WORDS.some((w) => w.lemma.plain === he))).toBe(true);
    expect(hebrew.some((he) => /[ְ-ׇ]/u.test(he))).toBe(false);
  });

  it('takes a typed answer, tells a final letter, and "Не знаю" is a mistake', async () => {
    const storage = storageWith({ met: MET });
    stop = await start({ storage });
    await go('#/games/write');
    const prompt = text('.task-card .prompt');
    const word = WORDS.find((w) => translationOf(w) === prompt);
    if (!word) throw new Error(`no word for ${prompt}`);
    const input = field('input.answer-input');
    if (!input) throw new Error('no field');
    input.value = word.lemma.plain;
    $('form.write')?.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(text('.feedback .verdict')).toBe(`✓ ${texts.game.right}`);
    click('button.next');
    click('button.dont-know');
    expect(text('.feedback .verdict')).toBe(`✗ ${texts.game.wrong}`);
    const answers = Object.values(saved(storage).stats.write?.words ?? {});
    expect(answers.map((s) => s.correct + s.wrong)).toEqual([1, 1]);
  });

  it('asks the cards without a meeting, as many tasks as there are cards', async () => {
    const storage = storageWith({ source: 'cards', cards: ['ספר', 'כתב', 'אכל'] });
    stop = await start({ storage });
    await go('#/games/he-ru');
    expect($('.meet-label')).toBeNull();
    expect(text('.game-title')).toBe(`${texts.games.names['he-ru']} · ${texts.game.fromCards}`);
    expect(text('.game-head .count')).toBe('1 / 3');
    const asks = new Set<string>();
    for (let i = 0; i < 3; i++) {
      asks.add(asked().id);
      pick(true);
      click('button.next');
    }
    expect([...asks].toSorted()).toEqual(['אכל', 'כתב', 'ספר'].toSorted());
    expect(text('.summary .score')).toBe(`${fill(texts.summary.score, { right: 3, total: 3 })} · ${texts.summary.perfect}`);
  });
});

describe('the progress (decision 53)', () => {
  it('tells a game never played and the words met', async () => {
    stop = await start({ storage: storageWith({ met: ['אני', 'זה'], known: ['לא'] }) });
    await go('#/games/progress');
    expect(text('h1')).toBe(texts.progress.heading);
    expect(text('.meeting-progress')).toBe(fill(texts.meeting.progress, { known: 2, total: WORDS.length - 1, skipped: 1 }));
    expect($$('.game-stats .note').map((p) => p.textContent)).toEqual([
      texts.progress.notPlayed,
      texts.progress.notPlayed,
      texts.progress.notPlayed,
    ]);
  });

  it("gives a game's tiles and hardest words, and resets it after asking", async () => {
    const stats = {
      ...emptyGameStats(),
      words: {
        ספר: { shown: 4, correct: 1, wrong: 3, streak: 0, lastSeen: 1 },
        אני: { shown: 3, correct: 3, wrong: 0, streak: 3, lastSeen: 1 },
      },
    };
    const storage = storageWith({ stats: { 'ru-he': stats } });
    stop = await start({ storage });
    await go('#/games/progress');
    const game = '.game-stats[data-game="ru-he"]';
    expect($$(`${game} .tile dd`).map((d) => d.textContent)).toEqual(['1 из 20', `20 из ${WORDS.length}`, '57 %', '7']);
    expect($$(`${game} .hardest a`).map((a) => decodeURIComponent(a.getAttribute('href') ?? ''))).toEqual(['#/word/ספר']);
    expect(text(`${game} .mistakes`)).toBe(fill(texts.progress.wrong, { wrong: 3, shown: 4 }));
    click(`${game} button.reset`);
    click(`${game} button.reset-yes`);
    expect(saved(storage).stats['ru-he']).toBeUndefined();
    expect(text(`${game} .note`)).toBe(texts.progress.notPlayed);
  });
});

describe('the settings of the games (decisions 53–55)', () => {
  it('save the nikud, the move on and the rude words', async () => {
    const storage = storageWith();
    stop = await start({ storage });
    await go('#/settings');
    for (const name of ['nikud', 'autoNext', 'rude'] as const) {
      const box = field(`input[name="${name}"]`);
      if (!box) throw new Error(`no ${name}`);
      expect(box.checked).toBe(emptyState().settings[name]);
      box.checked = !box.checked;
      box.dispatchEvent(new Event('change'));
      expect(saved(storage).settings[name]).toBe(!emptyState().settings[name]);
    }
  });

  it('show the words without nikud when it is off, the menorah and the examples with it', async () => {
    stop = await start({ storage: storageWith({ settings: { ...emptyState().settings, nikud: false } }) });
    await go(hashOf({ page: 'word', id: 'ספר' }));
    expect(text('.headword h1 .he')).toBe('ספר');
    expect($('.headword .plain')).toBeNull();
    expect(text('.example-he .he')).toMatch(/[ְ-ׇ]/u);
    await go('#/menorah/piel');
    expect($$('.binyan-card .he').some((el) => /[ְ-ׇ]/u.test(el.textContent ?? ''))).toBe(true);
  });

  it('reset every game, the meeting and the words known after asking, the cards stay', async () => {
    const storage = storageWith({ cards: ['ספר'], met: ['אני'], known: ['לא'], stats: { write: emptyGameStats() } });
    stop = await start({ storage });
    await go('#/settings');
    click('.games-reset button.reset');
    expect(text('.games-reset .reset-confirm p')).toBe(texts.settings.resetGamesAsk);
    click('.games-reset button.reset-yes');
    await settle();
    expect(saved(storage)).toMatchObject({ cards: ['ספר'], met: [], known: [], stats: {} });
    expect(text('.games-reset .reset-status')).toBe(texts.settings.resetGamesDone);
    expect(button('.games-reset button.reset-yes')?.textContent).toBe(texts.settings.reset);
  });
});
