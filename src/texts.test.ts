// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TABS } from './routes';
import { counted, fill, size, texts } from './texts';

const html = readFileSync(resolve(import.meta.dirname, '../index.html'), 'utf8');
const doc = new DOMParser().parseFromString(html, 'text/html');
/** Intl puts a no-break space between thousands. */
const nbsp = (s: string) => s.replace(/\s/gu, ' ');

describe('texts', () => {
  it('are the ones index.html shows before the script runs', () => {
    expect(doc.documentElement.lang).toBe('ru');
    expect(doc.title).toBe(texts.title);
    expect(doc.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(texts.description);
    // The logo, the app's icon, says its name to a screen reader (decision 79).
    expect(doc.querySelector('.brand')?.getAttribute('aria-label')).toBe(texts.title);
    expect(doc.querySelector('.brand svg')).not.toBeNull();
    expect(doc.querySelector('.settings-link')?.getAttribute('aria-label')).toBe(texts.settingsLink);
    expect(doc.querySelector('footer .about-link')?.textContent).toBe(texts.aboutLink);
    expect(doc.querySelector('footer a[href^="https://github.com/"]')?.textContent).toBe(texts.source);
    expect(doc.querySelector('#app .status')?.textContent).toBe(texts.loading);
  });

  it("are the manifest's name and description, which do not promise more words than the dictionary has", () => {
    const manifest: unknown = JSON.parse(readFileSync(resolve(import.meta.dirname, '../public/manifest.webmanifest'), 'utf8'));
    expect(manifest).toMatchObject({ name: texts.title, description: texts.description });
    expect(texts.description).not.toMatch(/тысяч|\d/u);
  });

  it('name the five tabs of the panel, in order', () => {
    const links = [...doc.querySelectorAll<HTMLAnchorElement>('.tabs a[data-tab]')];
    expect(links.map((a) => a.dataset.tab)).toEqual([...TABS]);
    expect(links.map((a) => a.querySelector('.tab-label')?.textContent)).toEqual(TABS.map((tab) => texts.tabs[tab]));
  });

  it('are all non-empty Russian strings', () => {
    const strings = (value: unknown, key: string): [string, unknown][] =>
      typeof value === 'object' && value !== null ? Object.entries(value).flatMap(([k, v]) => strings(v, `${key}.${k}`)) : [[key, value]];
    for (const [key, text] of strings(texts, 'texts'))
      expect({ key, ok: typeof text === 'string' && /[а-яё]/iu.test(text) }).toEqual({ key, ok: true });
  });

  it('fill their placeholders, leaving unknown ones as they are', () => {
    expect(fill(texts.db.progress, { done: '1 МБ', size: '4,8 МБ' })).toBe('Скачано 1 МБ из 4,8 МБ');
    expect(fill('{a} и {b}', { a: 'да' })).toBe('да и {b}');
  });

  it('count words in the right Russian form', () => {
    expect(counted(1, texts.words)).toBe('1 слово');
    expect(counted(3, texts.words)).toBe('3 слова');
    expect(counted(11, texts.words)).toBe('11 слов');
    expect(counted(21, texts.words)).toBe('21 слово');
    expect(counted(114, texts.words)).toBe('114 слов');
    expect(nbsp(counted(10000, texts.words))).toBe('10 000 слов');
  });

  it('give a size in КБ or МБ with a decimal comma', () => {
    expect(size(300)).toBe('1 КБ');
    expect(size(840 * 1024)).toBe('840 КБ');
    expect(size(4.8 * 1024 * 1024)).toBe('4,8 МБ');
  });
});
