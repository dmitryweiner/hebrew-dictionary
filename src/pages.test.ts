// @vitest-environment jsdom
// The dictionary's pages (plans/2026-12-10-stage3-dictionary.md): the
// search, a word's card, a root's bush, a binyan's verbs, the
// models and a model's page; the menorah (plans/2026-12-10-stage4-menorah.md).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BINYAN_HEBREW, MENORAH } from './binyanim';
import { BINYANIM } from './dictionary';
import type { EmojiSupport } from './emoji';
import { hashOf } from './routes';
import { $, $$, button, click, fakeDatabase, fakeSpeaker, field, go, MemoryStorage, SAMPLE, start, text, type } from './testing';
import { counted, fill, texts } from './texts';

const items = () => $$('.results .word-item');
const itemIds = () => items().map((a) => decodeURIComponent(a.getAttribute('href') ?? '').replace('#/word/', ''));
const word = (id: string) => hashOf({ page: 'word', id });
const examples = () => $$('.binyan-examples .word-item');

let stop: () => void = () => {};
beforeEach(async () => {
  await go('#/');
});
afterEach(() => stop());

describe('the search', () => {
  it('lists what a query finds as one types, each a link to its card', async () => {
    stop = await start();
    type('#search', 'книга');
    expect(itemIds()[0]).toBe('ספר');
    expect(items()[0]?.textContent).toContain('סֵפֶר');
    expect(items()[0]?.textContent).toContain('книга');
    expect(text('.found')).toMatch(/^Найдено: \d+ слов?/u);
    expect($('.hint')).toBeNull();
  });

  it('tells which form a word was found by, and its prefix', async () => {
    stop = await start();
    type('#search', 'ספרים');
    expect(text('.results .hit')).toBe('סְפָרִים · мн. ч.');
    type('#search', 'בבית');
    expect(itemIds()[0]).toBe('בית');
    expect(text('.results .hit')).toBe('ב־ + בַּיִת');
  });

  it('says when nothing is found', async () => {
    stop = await start();
    type('#search', 'קקקק');
    expect(text('.found')).toBe(texts.search.nothing);
    expect(items()).toEqual([]);
  });

  it('finds a word by its transliteration and tells which form', async () => {
    stop = await start();
    type('#search', 'шалом');
    expect(itemIds()[0]).toBe('שלום');
    type('#search', 'сфарим');
    expect(itemIds()[0]).toBe('ספר');
    expect(text('.results .hit')).toBe('סְפָרִים · мн. ч.');
  });

  it('keeps the query in the hash and puts it back; there is no model to choose (decision 74)', async () => {
    stop = await start();
    type('#search', 'ספר ');
    expect(window.location.hash).toBe(hashOf({ page: 'dictionary', query: 'ספר' }));
    stop();
    stop = await start();
    expect(field('#search')?.value).toBe('ספר');
    expect($('#model')).toBeNull();
  });

  it('shows 50 words, then more on a button', async () => {
    stop = await start();
    type('#search', 'а');
    expect(items()).toHaveLength(50);
    click('button.more');
    expect(items().length).toBeGreaterThan(50);
  });
});

describe("a word's card", () => {
  it('shows the headword, its spelling, part of speech, rank, senses and picture', async () => {
    stop = await start();
    await go(word('ספר'));
    expect(text('h1 .he')).toBe('סֵפֶר');
    const book = SAMPLE.words.find((w) => w.id === 'ספר');
    // The sound and the plene spelling in one line under the headword: «се́фер · ספר».
    expect(text('.headword .word-sub')).toBe(`${book?.lemma.translit} · ספר`);
    expect(text('.headword .picture')).toBe('📖');
    expect(text('.word-meta')).toBe(`существительное, м. р. · № ${book?.rank} по частоте`);
    expect($$('.senses li').map((li) => li.textContent)[0]).toBe('книга');
  });

  it('puts the translation under the headword, then the examples, the root and model, then the forms (decision 72)', async () => {
    stop = await start();
    await go(word('ספר'));
    const order = ['.headword', '.senses', '.examples', '.word-links', '.card-forms'].map((s) => $(s));
    for (const [a, b] of order.slice(0, -1).map((el, i) => [el, order[i + 1]] as const))
      expect(a && b && a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect($('.card-forms .forms-group')).not.toBeNull();
    // The picture and the star at the end of the headword's block.
    expect($('.headword .word-head-side .picture')).not.toBeNull();
    expect($('.headword .word-head-side button.star.compact')).not.toBeNull();
  });

  it('numbers the senses only when there are several', async () => {
    stop = await start();
    const several = SAMPLE.words.find((w) => w.senses.length > 1);
    await go(word(several?.id ?? ''));
    expect($('.senses')?.classList.contains('single')).toBe(false);
    const one = SAMPLE.words.find((w) => w.senses.length === 1);
    await go(word(one?.id ?? ''));
    expect($('.senses')?.classList.contains('single')).toBe(true);
  });

  it('links its root, with the count of its other words, and its model with what it means', async () => {
    stop = await start();
    await go(word('ספר'));
    expect($('a.root')?.getAttribute('href')).toBe(hashOf({ page: 'root', root: 'ספר' }));
    // Its other words grow with each wave: סִפֵּר, מִסְפָּר, סִפּוּר in the first.
    const others = SAMPLE.words.filter((w) => w.root?.join('') === 'ספר').length - 1;
    expect(others).toBeGreaterThanOrEqual(3);
    expect(text('a.root')).toBe(`ס־פ־ר · ${fill(texts.card.rootMore, { words: counted(others, texts.words) })}`);
    expect($('a.model')?.getAttribute('href')).toBe(hashOf({ page: 'model', model: 'קֵטֶל' }));
    expect(text('.model-meaning')).toBe(texts.models.meanings['קֵטֶל']);
  });

  it("links a verb's binyan and shows its dictionary form and tenses", async () => {
    stop = await start();
    await go(word('כתב'));
    expect(text('h1 .he')).toBe('לִכְתֹּב');
    expect(text('.dict-form')).toContain('כָּתַב');
    expect($('a.binyan')?.getAttribute('href')).toBe(hashOf({ page: 'binyan', binyan: 'paal' }));
    expect($$('.forms-group h2').map((h) => h.textContent)).toEqual([
      texts.card.groups.present,
      texts.card.groups.past,
      texts.card.groups.future,
      texts.card.groups.imperative,
    ]);
    expect($$('.forms-group')[1]?.querySelector('tr th')?.textContent).toBe('я');
  });

  it("folds a noun's possessives with a note", async () => {
    stop = await start();
    await go(word('ספר'));
    const details = document.querySelector('details.possessives');
    expect(details?.hasAttribute('open')).toBe(false);
    expect(details?.textContent).toContain('סִפְרִי');
    expect(details?.querySelector('.note')?.textContent).toContain('שֶׁלִּי');
  });

  it('says its forms and examples with 🔊, disabled without a Hebrew voice', async () => {
    const fake = fakeSpeaker();
    stop = await start({ speaker: fake.speaker });
    await go(word('ספר'));
    click('h1 button.listen');
    expect(fake.say).toHaveBeenLastCalledWith('סֵפֶר');
    const example = $('.examples li');
    example?.querySelector('button')?.click();
    expect(fake.say).toHaveBeenLastCalledWith(example?.querySelector('.he')?.textContent);
    fake.voices(null);
    expect(button('h1 button.listen')?.disabled).toBe(true);
    expect($('.no-voice')?.hidden).toBe(false);
  });

  it('shows the transliteration as set', async () => {
    const storage = new MemoryStorage();
    stop = await start({ storage });
    await go(word('ספר'));
    expect(text('.headword .translit')).toBe('се́фер');
    stop();
    storage.setItem('hebrew-dictionary', JSON.stringify({ version: 1, settings: { translit: false } }));
    stop = await start({ storage });
    expect($('.headword .translit')).toBeNull();
  });

  it('goes back to the last search', async () => {
    stop = await start();
    type('#search', 'книга');
    click('.results .word-item');
    await new Promise((r) => window.addEventListener('hashchange', r, { once: true }));
    expect($('a.back')?.getAttribute('href')).toBe(hashOf({ page: 'dictionary', query: 'книга' }));
  });

  it('tells a word that is not in the dictionary', async () => {
    stop = await start();
    await go(word('אאאא'));
    expect(text('.not-found')).toBe(texts.card.notFound);
  });

  it("shows a copy of an emoji the device's font lacks, the emoji as text where it has none (decision 59)", async () => {
    const twemoji = vi.fn<EmojiSupport['twemoji']>(async () => ({ '1fa9f.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>' }));
    stop = await start({ emoji: { renders: (e) => !['🪟', '🔍', '🩺'].includes(e), twemoji } });
    await go(word('חלון'));
    const copy = document.querySelector<HTMLImageElement>('.picture img');
    expect(copy?.alt).toBe('🪟');
    expect(copy?.getAttribute('src')).toMatch(/^data:image\/svg\+xml/u);
    await go(word('בדיקה'));
    expect(text('.picture')).toBe('🔍🩺');
    expect($('.picture img')).toBeNull();
    expect(twemoji).toHaveBeenCalled();
  });

  it('loads no copies where the font has every emoji', async () => {
    const twemoji = vi.fn<EmojiSupport['twemoji']>(async () => ({}));
    stop = await start({ emoji: { renders: () => true, twemoji } });
    await go(word('חלון'));
    expect(text('.picture')).toBe('🪟');
    expect(twemoji).not.toHaveBeenCalled();
  });

  it('leads to a new GitHub issue about the word, its title and card filled in (decision 60)', async () => {
    stop = await start();
    await go(word('ספר'));
    const link = $('.report a.issue');
    expect(link?.textContent).toBe(texts.card.report.github);
    const url = new URL(link?.getAttribute('href') ?? '');
    expect(`${url.origin}${url.pathname}`).toBe('https://github.com/dmitryweiner/hebrew-dictionary/issues/new');
    expect(url.searchParams.get('title')).toBe('Ошибка в слове סֵפֶר (ספר)');
    expect(url.searchParams.get('body')).toContain(window.location.href);
  });

  it('or to a letter about it, its subject and card filled in (decision 76)', async () => {
    stop = await start();
    await go(word('ספר'));
    expect(text('.report')).toBe('Нашли ошибку? Напишите на GitHub или на почту');
    const href = $('.report a.mail')?.getAttribute('href') ?? '';
    const [address, query] = href.split('?');
    expect(address).toBe('mailto:dmitry.weiner@gmail.com');
    // Spaces as %20: a mail client does not read + as a space.
    expect(query).not.toContain('+');
    const params = new URLSearchParams(query);
    expect(params.get('subject')).toBe('Ошибка в слове סֵפֶר (ספר)');
    expect(params.get('body')).toContain(window.location.href);
  });
});

describe("a root's bush", () => {
  it('groups its words: verbs with their binyan, then nouns, then adjectives, by frequency', async () => {
    stop = await start();
    await go(hashOf({ page: 'root', root: 'ספר' }));
    expect(text('h1')).toBe('ס־פ־ר');
    expect($$('.bush h2').map((h) => h.textContent)).toEqual([texts.root.groups.verb, texts.root.groups.noun, texts.root.groups.adj]);
    // The verbs by binyan and frequency, then the nouns and the adjectives by
    // frequency: סִפֵּר, then סֵפֶר, מִסְפָּר, סִפּוּר in the first wave, and the
    // words of later ones (סָפוּר, few, since wave 3).
    const ofRoot = SAMPLE.words.filter((w) => w.root?.join('') === 'ספר').toSorted((a, b) => a.rank - b.rank);
    const binyan = (w: (typeof ofRoot)[number]) => (w.binyan ? BINYANIM.indexOf(w.binyan) : 0);
    const verbs = ofRoot.filter((w) => w.pos === 'verb').toSorted((a, b) => binyan(a) - binyan(b) || a.rank - b.rank);
    const nouns = ofRoot.filter((w) => w.pos === 'noun');
    const adjectives = ofRoot.filter((w) => w.pos === 'adj');
    expect(itemIds()).toEqual([...verbs, ...nouns, ...adjectives].map((w) => w.id));
    expect(itemIds().filter((id) => ['סיפר', 'ספר', 'מספר', 'סיפור'].includes(id))).toEqual(['סיפר', 'ספר', 'מספר', 'סיפור']);
    expect($$('.results .binyan-name').map((b) => b.textContent)).toContain('пиэль');
  });

  it('tells a root without words', async () => {
    stop = await start();
    await go(hashOf({ page: 'root', root: 'קקק' }));
    expect(text('.hint')).toBe(texts.root.none);
  });
});

describe("a binyan's verbs", () => {
  it('lists its most frequent verbs, up to 100, with a link to the menorah', async () => {
    stop = await start();
    await go(hashOf({ page: 'binyan', binyan: 'paal' }));
    expect(text('h1')).toBe('пааль · פָּעַל');
    expect(items()).toHaveLength(100);
    expect($('a.menorah-link')?.getAttribute('href')).toBe(hashOf({ page: 'menorah', binyan: 'paal' }));
  });
});

describe('the menorah', () => {
  it("shows seven branches in the menorah's order and asks to choose one, without the dictionary too", async () => {
    stop = await start({ db: fakeDatabase().db });
    await go('#/menorah');
    expect(text('h1')).toBe(texts.menorah.heading);
    expect($$('.menorah .branch .he').map((b) => b.textContent)).toEqual(MENORAH.map((b) => BINYAN_HEBREW[b]));
    expect(text('.menorah-page > .hint')).toBe(texts.menorah.choose);
    expect($('.binyan-card')).toBeNull();
  });

  it("opens a branch's binyan: its kind, meaning, pair, features and model forms", async () => {
    stop = await start();
    await go(hashOf({ page: 'menorah', binyan: 'piel' }));
    expect($('.branch[aria-current="page"]')?.getAttribute('href')).toBe('#/menorah/piel');
    expect(text('.binyan-card h2')).toBe('пиэль פִּעֵל');
    expect(text('.binyan-card .kind')).toBe(texts.menorah.kinds.active);
    expect($('.binyan-card .pair a')?.getAttribute('href')).toBe('#/menorah/pual');
    expect($$('.binyan-card .meaning .he').map((he) => he.textContent)).toEqual(['לָמַד', 'לִמֵּד', 'דִּבֵּר']);
    expect($$('.binyan-card .features li')).toHaveLength(texts.menorah.binyanim.piel.features.length);
    expect($$('.binyan-forms th').map((th) => th.textContent)).toEqual(['Инфинитив', 'Настоящее', 'Прошедшее', 'Будущее']);
    expect($$('.binyan-forms .he').map((he) => he.textContent)).toContain('מְפַעֵל');
  });

  it('links its examples to their cards and its verbs, with their count', async () => {
    stop = await start();
    await go(hashOf({ page: 'menorah', binyan: 'piel' }));
    expect(examples()).toHaveLength(5);
    expect(examples()[0]?.getAttribute('href')).toBe(word('דיבר'));
    expect(examples()[0]?.textContent).toContain('לְדַבֵּר');
    expect(examples()[0]?.textContent).toContain('говорить');
    const verbs = $('.binyan-verbs a');
    expect(verbs?.getAttribute('href')).toBe(hashOf({ page: 'binyan', binyan: 'piel' }));
    expect(verbs?.textContent).toMatch(/^Глаголов этого биньяна в словаре: \d+$/u);
  });

  it('shows its examples without links before the download, the verbs without a count', async () => {
    stop = await start({ db: fakeDatabase().db });
    await go(hashOf({ page: 'menorah', binyan: 'piel' }));
    expect(examples()).toHaveLength(5);
    expect($$('.binyan-examples a')).toEqual([]);
    expect(text('.binyan-verbs a')).toBe(texts.menorah.verbs);
  });

  it('tells a binyan the dictionary has no verbs of yet; pual has no infinitive', async () => {
    const saved = { ...SAMPLE, words: SAMPLE.words.filter((w) => w.binyan !== 'pual') };
    stop = await start({ db: fakeDatabase({ saved }).db });
    await go(hashOf({ page: 'menorah', binyan: 'pual' }));
    expect(text('.binyan-forms')).toContain(texts.menorah.noInfinitive);
    expect(examples().length).toBeGreaterThan(0);
    expect($$('.binyan-examples a')).toEqual([]);
    expect($('.binyan-verbs a')).toBeNull();
    expect(text('.binyan-verbs')).toBe(texts.menorah.none);
  });

  it('shows the transliteration as set', async () => {
    const storage = new MemoryStorage();
    storage.setItem('hebrew-dictionary', JSON.stringify({ version: 1, settings: { translit: false } }));
    stop = await start({ storage });
    await go(hashOf({ page: 'menorah', binyan: 'paal' }));
    expect($$('.binyan-forms .he').length).toBeGreaterThan(0);
    expect($('.binyan-card .translit')).toBeNull();
  });
});

describe('the models', () => {
  it('lists the models by kind with their meaning, word count and examples', async () => {
    stop = await start();
    await go('#/models');
    expect($$('.models h2').map((h) => h.textContent)).toEqual([
      texts.models.kinds.pattern,
      texts.models.kinds.participle,
      texts.models.kinds.suffix,
    ]);
    const miktal = $$('.model-item').find((a) => a.getAttribute('href') === hashOf({ page: 'model', model: 'מִקְטָל' }));
    expect(miktal?.textContent).toContain('микта́ль');
    expect(miktal?.querySelector('.model-count')?.textContent).toMatch(/^\d+ слов/u);
    expect(miktal?.querySelectorAll('.model-examples .he').length).toBe(2);
    expect($('a.menorah-link')?.getAttribute('href')).toBe('#/menorah');
  });

  it("shows a model's page: its pattern, meaning, binyan and words by frequency", async () => {
    stop = await start();
    await go(hashOf({ page: 'model', model: 'מְקַטֵּל' }));
    expect(text('h1 .he')).toBe('מְקַטֵּל');
    expect(text('.model-meaning')).toBe(texts.models.meanings['מְקַטֵּל']);
    expect($('a.binyan')?.getAttribute('href')).toBe(hashOf({ page: 'binyan', binyan: 'piel' }));
    expect(items().length).toBeGreaterThan(0);
  });
});
