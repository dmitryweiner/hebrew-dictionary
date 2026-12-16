// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VOICE_SAMPLE } from './speech';
import { loadState } from './storage';
import {
  $,
  $$,
  button,
  click,
  fakeDatabase,
  fakeInstaller,
  fakeSpeaker,
  field,
  go,
  MemoryStorage,
  SAMPLE,
  settle,
  start,
  text,
} from './testing';
import { counted, texts } from './texts';

const currentTabs = () => $$('.tabs [aria-current="page"]').map((a) => a.dataset.tab);
/** An element's text with the no-break spaces of numbers as plain ones. */
const spaced = (selector: string) => text(selector)?.replace(/\s/gu, ' ') ?? null;
/** A saved dictionary of a thousand words, whichever wave the real one has reached. */
const THOUSAND = { ...SAMPLE, words: SAMPLE.words.slice(0, 1000) };

let stop: () => void = () => {};
beforeEach(async () => {
  await go('#/');
});
afterEach(() => stop());

/** Apple's one Hebrew voice in its two qualities. */
const CARMIT = {
  compact: { lang: 'he-IL', name: 'Carmit', voiceURI: 'com.apple.voice.compact.he-IL.Carmit' },
  enhanced: { lang: 'he-IL', name: 'Carmit', voiceURI: 'com.apple.voice.enhanced.he-IL.Carmit' },
};

/** The settings' choice of a voice. */
const voiceSelect = () => document.querySelector<HTMLSelectElement>('select[name="voice"]');

/** The answer to the offer to install, as saved. */
const saved = (storage: MemoryStorage) => loadState(storage).install;

describe('the offer to install the app (decision 77)', () => {
  it('comes under the download panel on the first visit and asks the browser on a click', async () => {
    const storage = new MemoryStorage();
    const fake = fakeInstaller('prompt');
    stop = await start({ db: fakeDatabase().db, storage, installer: fake.installer });
    const panel = $('.download-panel');
    const offer = $('.install-offer');
    expect(offer?.textContent).toContain(texts.install.text);
    expect(panel && offer && panel.compareDocumentPosition(offer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    click('.install-offer button.install');
    await settle();
    expect(fake.prompt).toHaveBeenCalled();
    expect($('.install-offer')).toBeNull();
    expect(saved(storage)).toBe('installed');
  });

  it("is never offered again after «Не сейчас», nor after the browser's prompt is declined", async () => {
    const storage = new MemoryStorage();
    stop = await start({ storage, installer: fakeInstaller('prompt').installer });
    click('.install-offer button.later');
    expect($('.install-offer')).toBeNull();
    expect(saved(storage)).toBe('dismissed');
    stop();
    stop = await start({ storage, installer: fakeInstaller('prompt').installer });
    expect($('.install-offer')).toBeNull();

    const declined = new MemoryStorage();
    stop();
    stop = await start({ storage: declined, installer: fakeInstaller('prompt', false).installer });
    click('.install-offer button.install');
    await settle();
    expect($('.install-offer')).toBeNull();
    expect(saved(declined)).toBe('dismissed');
  });

  it('tells how on an iPhone, above the search once the dictionary is saved', async () => {
    const storage = new MemoryStorage();
    stop = await start({ storage, installer: fakeInstaller('ios').installer });
    const offer = $('.install-offer');
    expect(offer?.textContent).toContain(texts.install.ios);
    expect($('.install-offer button.install')).toBeNull();
    const search = $('.search-form');
    expect(offer && search && offer.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    click('.install-offer button.later');
    expect(saved(storage)).toBe('dismissed');
  });

  it("comes when the browser's prompt comes, only on the dictionary tab", async () => {
    const fake = fakeInstaller();
    stop = await start({ installer: fake.installer });
    expect($('.install-offer')).toBeNull();
    fake.arrive('prompt');
    expect($('.install-offer')).not.toBeNull();
    await go('#/cards');
    expect($('.install-offer')).toBeNull();
  });
});

describe('the dictionary download', () => {
  it('offers the download with the word count and size until the dictionary is saved', async () => {
    stop = await start({ db: fakeDatabase().db });
    expect(text('h1')).toBe(texts.db.missing);
    expect(text('.download-size')?.replace(/\s/gu, ' ')).toBe('10 000 слов, файл 5 МБ');
    expect($('#search')).toBeNull();
  });

  it('shows the progress in megabytes, then the search field', async () => {
    const fake = fakeDatabase();
    stop = await start({ db: fake.db });
    click('button.download');
    expect(button('button.download')).toHaveProperty('disabled', true);
    fake.progress(500);
    expect($('progress')).toHaveProperty('value', 0.5);
    expect(text('.download-status')).toBe('Скачано 2,5 МБ из 5 МБ');
    fake.finish(true);
    await settle();
    expect($('#search')).not.toBeNull();
    expect($('.download-panel')).toBeNull();
  });

  it('tells a failed download and lets it be tried again', async () => {
    const fake = fakeDatabase();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    stop = await start({ db: fake.db });
    click('button.download');
    fake.finish(false);
    await settle();
    expect(text('.download-status')).toBe(texts.db.failed);
    expect(text('button.download')).toBe(texts.db.retry);
    expect(button('button.download')).toHaveProperty('disabled', false);
    expect($('progress')?.hidden).toBe(true);
  });

  it('opens on the search when the dictionary is saved, with only the hint under it', async () => {
    stop = await start();
    expect($('.download-panel')).toBeNull();
    expect(field('#search')?.value).toBe('');
    expect(text('.hint')).toBe(texts.search.hint);
    expect($$('.results li')).toEqual([]);
  });

  it("isolates the hint's Hebrew, so a root with its maqafs reads right to left", async () => {
    stop = await start();
    expect($$('.hint .he').map((el) => el.textContent)).toEqual(['כתב', 'כ־ת־ב']);
  });

  it('offers a new version above the search with its words added, while reading the older one', async () => {
    stop = await start({ db: fakeDatabase({ saved: THOUSAND, status: 'outdated' }).db });
    expect(spaced('.download-panel.outdated p')).toBe('Вышла новая версия словаря: 10 000 слов, из них 9 000 новых · 5 МБ');
    expect(text('button.download')).toBe(texts.db.update);
    expect($('#search')).not.toBeNull();
  });

  it('tells only the word count of a new version that adds none', async () => {
    stop = await start({ db: fakeDatabase({ saved: THOUSAND, status: 'outdated', words: 1000 }).db });
    expect(spaced('.download-panel.outdated p')).toBe('Вышла новая версия словаря: 1 000 слов · 5 МБ');
  });

  it.each(['#/word/%D7%A1%D7%A4%D7%A8', '#/root/%D7%A1%D7%A4%D7%A8', '#/binyan/piel', '#/models'])(
    'asks for the download on %s, a page that needs the dictionary',
    async (hash) => {
      stop = await start({ db: fakeDatabase().db });
      await go(hash);
      expect(text('h1')).toBe(texts.db.missing);
    },
  );
});

describe('the tabs', () => {
  it('mark the current tab, none on the settings', async () => {
    stop = await start();
    expect(currentTabs()).toEqual(['dictionary']);
    await go('#/cards');
    expect(currentTabs()).toEqual(['cards']);
    expect(text('h1')).toBe(texts.tabs.cards);
    await go('#/games/progress');
    expect(currentTabs()).toEqual(['games']);
    await go('#/models');
    expect(currentTabs()).toEqual(['models']);
    await go('#/binyan/piel');
    expect(currentTabs()).toEqual(['menorah']);
    await go('#/menorah/piel');
    expect(currentTabs()).toEqual(['menorah']);
    expect(text('h1')).toBe(texts.menorah.heading);
    await go('#/word/%D7%A1%D7%A4%D7%A8');
    expect(currentTabs()).toEqual(['dictionary']);
    await go('#/settings');
    expect(currentTabs()).toEqual([]);
  });
});

describe('the settings', () => {
  it("isolate the Hebrew of a switch's label", async () => {
    stop = await start();
    await go('#/settings');
    expect($$('.toggle .he').map((el) => el.textContent)).toEqual(['דִּבֵּר', 'דיבר']);
  });

  it('save the transliteration switch', async () => {
    const storage = new MemoryStorage();
    stop = await start({ storage, db: fakeDatabase().db });
    await go('#/settings');
    const box = field('input[name="translit"]')!;
    expect(box.checked).toBe(true);
    box.checked = false;
    box.dispatchEvent(new Event('change'));
    expect(loadState(storage).settings.translit).toBe(false);
  });

  it('come in groups: the view, the voice, the games, the dictionary (decision 87)', async () => {
    stop = await start();
    await go('#/settings');
    expect($$('.settings-group > h2').map((el) => el.textContent)).toEqual(['Вид', 'Озвучка', 'Игры', 'Словарь']);
    expect($$('.settings-group input[type="checkbox"]').map((el) => el.getAttribute('name'))).toEqual([
      'translit',
      'nikud',
      'autoNext',
      'rude',
    ]);
    expect($('.settings-games .progress-link')).not.toBeNull();
    expect($('.settings-dictionary .db-info')).not.toBeNull();
  });

  it('tell how to install a Hebrew voice, then name the one that loads', async () => {
    const fake = fakeSpeaker(null);
    stop = await start({ speaker: fake.speaker });
    await go('#/settings');
    expect(text('.voice-status')).toContain(texts.settings.voiceMissing);
    expect($('.voice-sample')).toBeNull();
    fake.voices([CARMIT.compact]);
    expect(text('.voice-name')).toBe('Carmit — стандартный');
    expect($('select[name="voice"]')).toBeNull();
    expect(text('.voice-status')).not.toContain(texts.settings.voiceMissing);
  });

  it('choose among the Hebrew voices, the best first; the choice speaks and is kept (decisions 83–84)', async () => {
    const storage = new MemoryStorage();
    const fake = fakeSpeaker([CARMIT.compact, CARMIT.enhanced]);
    stop = await start({ storage, speaker: fake.speaker });
    await go('#/settings');
    expect([...(voiceSelect()?.options ?? [])].map((o) => o.textContent)).toEqual(['Carmit — улучшенный', 'Carmit — стандартный']);
    expect(voiceSelect()?.value).toBe(CARMIT.enhanced.voiceURI);
    voiceSelect()!.value = CARMIT.compact.voiceURI;
    voiceSelect()!.dispatchEvent(new Event('change'));
    expect(loadState(storage).settings.voice).toBe(CARMIT.compact.voiceURI);
    click('.voice-sample');
    expect(fake.synth.spoken.at(-1)).toMatchObject({ text: VOICE_SAMPLE, voice: CARMIT.compact });
    stop();

    const again = fakeSpeaker([CARMIT.compact, CARMIT.enhanced]);
    stop = await start({ storage, speaker: again.speaker });
    await go('#/');
    await go('#/settings');
    expect(voiceSelect()?.value).toBe(CARMIT.compact.voiceURI);
    expect(again.speaker.voice()?.id).toBe(CARMIT.compact.voiceURI);
  });

  it('offer a better voice while only the standard one is there (decision 85)', async () => {
    const fake = fakeSpeaker([CARMIT.compact]);
    stop = await start({ speaker: fake.speaker });
    await go('#/settings');
    expect(text('.voice-better')).toContain(texts.settings.voiceBetter);
    fake.voices([CARMIT.compact, CARMIT.enhanced]);
    expect($('.voice-better')).toBeNull();
  });

  it('remove the dictionary after asking under the button, then offer the download again', async () => {
    const fake = fakeDatabase({ saved: SAMPLE });
    stop = await start({ db: fake.db });
    await go('#/settings');
    expect(text('.db-info')).toBe(`${counted(SAMPLE.words.length, texts.words)} на этом устройстве.`);
    click('.db-remove button.reset');
    expect($('.db-remove .reset-confirm')?.hidden).toBe(false);
    expect(text('.db-remove .reset-confirm p')).toBe(texts.settings.removeAsk);
    click('.db-remove button.reset-yes');
    await settle();
    expect(fake.remove).toHaveBeenCalledOnce();
    expect(text('.db-info')).toBe(texts.settings.dbMissing);
    expect(button('.db-remove button.reset')).toHaveProperty('disabled', true);
    await go('#/');
    expect(text('h1')).toBe(texts.db.missing);
  });

  it('offer a new version of the dictionary under its word count, and update it', async () => {
    const fake = fakeDatabase({ saved: THOUSAND, status: 'outdated' });
    stop = await start({ db: fake.db });
    await go('#/settings');
    expect(spaced('.download-panel.outdated p')).toBe('Вышла новая версия словаря: 10 000 слов, из них 9 000 новых · 5 МБ');
    click('button.download');
    fake.finish(true);
    await settle();
    expect($('.download-panel')).toBeNull();
    expect(text('h1')).toBe(texts.settings.title);
    expect(text('.db-info')).toBe(`${counted(SAMPLE.words.length, texts.words)} на этом устройстве.`);
  });
});

describe('the about page', () => {
  it('gives the version, its date and the words of the dictionary, which grows to 10 000', async () => {
    stop = await start({ db: fakeDatabase({ words: 1000 }).db });
    await go('#/about');
    expect(text('.version')).toBe('1.2.3 от 09.12.2026');
    expect(spaced('.about-words')).toBe('Сейчас в словаре 1 000 слов, дальше он вырастет до 10 000.');
    stop();
    stop = await start({ db: fakeDatabase({ words: 10000 }).db });
    expect(spaced('.about-words')).toBe('Сейчас в словаре 10 000 слов.');
  });

  it('says how the dictionary was made: who wrote the translations and how they were checked (decision 56)', async () => {
    stop = await start();
    await go('#/about');
    // The first 3000 words by Claude, wave 3 (decision 80) by Codex: both named.
    expect(text('.about-made')).toContain('языковые модели Claude и GPT (Codex)');
    expect(text('.about-made')).toContain('случайную сотню');
  });

  it('names each source with what it gave, a license where its data ships, and thanks Igor Markin', async () => {
    stop = await start();
    await go('#/about');
    const sources = $$('.sources li');
    expect(sources.map((li) => li.dataset.source)).toEqual([
      'frequencyWords',
      'wiktionary',
      'hebrewVerbs',
      'twemoji',
      'dicta',
      'hspell',
      'markin',
    ]);
    for (const li of sources) expect(li.querySelector('a.source-name')?.getAttribute('href')).toMatch(/^https?:\/\//u);
    // Each source either ships under its license or is used by the build only.
    expect(sources.map((li) => li.querySelector('a.license, .build-only')?.textContent)).toEqual([
      'CC BY-SA 4.0',
      'CC BY-SA 4.0',
      'CC BY-SA 4.0',
      'CC BY 4.0',
      texts.about.buildOnly,
      texts.about.buildOnly,
      texts.about.buildOnly,
    ]);
    expect(text('[data-source="markin"]')).toContain('Спасибо');
  });

  it('gives the licenses, the source code and where to report a mistake', async () => {
    stop = await start();
    await go('#/about');
    expect($$('.about-meta a').map((a) => a.getAttribute('href'))).toEqual([
      'https://creativecommons.org/licenses/by-sa/4.0/',
      'https://www.gnu.org/licenses/gpl-3.0.html',
      'https://github.com/dmitryweiner/hebrew-dictionary',
      'https://github.com/dmitryweiner/hebrew-dictionary/issues',
      'mailto:dmitry.weiner@gmail.com',
    ]);
  });
});
