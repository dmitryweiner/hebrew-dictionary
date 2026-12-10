// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadState } from './storage';
import { $, $$, button, click, fakeDatabase, fakeSpeaker, field, go, MemoryStorage, SAMPLE, settle, start, text } from './testing';
import { counted, texts } from './texts';

const currentTabs = () => $$('.tabs [aria-current="page"]').map((a) => a.dataset.tab);

let stop: () => void = () => {};
beforeEach(async () => {
  await go('#/');
});
afterEach(() => stop());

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

  it('offers a new version above the search while reading the older one', async () => {
    stop = await start({ db: fakeDatabase({ saved: SAMPLE, status: 'outdated' }).db });
    expect(text('.download-panel.outdated')).toContain('Вышла новая версия словаря · 5 МБ');
    expect(text('button.download')).toBe(texts.db.update);
    expect($('#search')).not.toBeNull();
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

  it('name the Hebrew voice, or tell how to install one', async () => {
    const fake = fakeSpeaker(null);
    stop = await start({ speaker: fake.speaker });
    await go('#/settings');
    expect(text('.voice-status')).toContain(texts.settings.voiceMissing);
    fake.voices('Carmit');
    expect(text('.voice-status')).toBe('Голос иврита: Carmit.');
  });

  it('remove the dictionary after asking under the button, then offer the download again', async () => {
    const fake = fakeDatabase({ saved: SAMPLE });
    stop = await start({ db: fake.db });
    await go('#/settings');
    expect(text('.db-info')).toBe(`${counted(SAMPLE.words.length, texts.words)} на этом устройстве.`);
    click('button.reset');
    expect($('.reset-confirm')?.hidden).toBe(false);
    expect(text('.reset-confirm p')).toBe(texts.settings.removeAsk);
    click('button.reset-yes');
    await settle();
    expect(fake.remove).toHaveBeenCalledOnce();
    expect(text('.db-info')).toBe(texts.settings.dbMissing);
    expect(button('button.reset')).toHaveProperty('disabled', true);
    await go('#/');
    expect(text('h1')).toBe(texts.db.missing);
  });
});

describe('the about page', () => {
  it('gives the version and its date', async () => {
    stop = await start({ db: fakeDatabase().db });
    await go('#/about');
    expect(text('.version')).toBe('Версия 1.2.3 от 09.12.2026');
  });
});
