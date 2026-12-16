// Browser smoke of the real app: the dictionary's download by the user's
// click and its progress, the search field after it, the offer to install
// on the browser's prompt and «Не сейчас» kept, the five tabs at the
// bottom of a phone and in the header of a desktop, the dictionary kept over
// a reload and removed in the settings; the settings in groups, two Hebrew
// voices with the enhanced one first and a choice kept; the search by a form
// and by its sound,
// a word's card (a noun's possessives, a verb's tenses), a root's bush, the
// models and a model's page; the menorah without the dictionary, its
// flames over their arms, a binyan's card, an example leading to its card
// after the download; the games: a meeting without the tabs, a star into
// my cards, a round of he-ru and of write, the progress; a new version of
// the dictionary offered with its words and updated, a Twemoji copy of an
// emoji the font lacks, the about page; no horizontal scroll, no console
// errors. With
// --preview it runs against a fresh production build and also
// checks that the app and the downloaded dictionary work offline, that the
// service worker does not precache the dictionary but the emoji copies, and
// that a new deploy reaches an open page and keeps the dictionary.
//
//   npm run smoke               # dev server (port 5399)
//   npm run smoke -- --preview  # production build + offline check (port 4399)
//   npm run smoke -- --shots    # also saves shots/<viewport>-<screen>.png
//
// Prints one line per step; exits 1 on the first failed step or on any
// console error. New checks are new steps here, not new scripts.

import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { check, launch, parseArgs, VIEWPORTS } from './lib/harness.mjs';

const flags = parseArgs(process.argv.slice(2));
const preview = flags.has('preview');
const shots = flags.has('shots');
const app = await launch({ preview });

async function step(name, fn) {
  app.label(name);
  await fn();
  console.log(`ok  ${name}`);
}

/** Downloads the dictionary from its panel and waits for the search field. */
async function download(page) {
  await page.locator('button.download').click();
  await page.locator('#search').waitFor({ timeout: 10_000 });
}

async function noHorizontalScroll(page, viewport, shot) {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  check(width <= viewport.width, `${shot}: the page is ${width}px wide`);
  if (shots) await page.screenshot({ path: `shots/${shot}.png`, fullPage: true });
}

try {
  await step('the download panel, its progress, then the search (phone)', async () => {
    const { page, context } = await app.open({ viewport: VIEWPORTS.phone });
    await page.locator('.download-panel').waitFor();
    check((await page.locator('h1').textContent()) === 'Словарь ещё не скачан', 'no download panel');
    // «10 104 слова», «3 000 слов»: any plural form.
    check(/слов[оа]?, файл \d/u.test((await page.locator('.download-size').textContent()) ?? ''), 'no word count and size');
    await noHorizontalScroll(page, VIEWPORTS.phone, 'phone-download');
    await download(page);
    check((await page.locator('.hint').textContent())?.includes('Ищите слово'), 'no search hint under an empty query');
    await noHorizontalScroll(page, VIEWPORTS.phone, 'phone-search');

    // The tabs: a panel at the bottom of the screen.
    const tabs = await page.locator('.tabs').boundingBox();
    check(tabs !== null && tabs.y + tabs.height >= VIEWPORTS.phone.height - 2, 'the tabs are not at the bottom of a phone');
    await page.locator('.tabs a[data-tab="cards"]').click();
    check((await page.locator('h1').textContent()) === 'Карточки', 'the cards tab did not open');
    check((await page.locator('.tabs a[aria-current="page"]').getAttribute('data-tab')) === 'cards', 'the cards tab is not marked');

    // The dictionary stays over a reload, from Cache Storage.
    await page.locator('.tabs a[data-tab="dictionary"]').click();
    await page.reload();
    await page.locator('#search').waitFor();

    // The settings remove it after asking.
    await page.locator('.settings-link').click();
    check((await page.locator('.db-info').textContent()).match(/слов[оа]? на этом устройстве/u), 'the settings do not tell the dictionary');
    await page.locator('.db-remove button.reset').click();
    await page.locator('.db-remove button.reset-yes').click();
    await page.locator('.db-info', { hasText: 'Словарь не скачан.' }).waitFor();
    await page.locator('.tabs a[data-tab="dictionary"]').click();
    await page.locator('.download-panel').waitFor();
    await context.close();
  });

  await step("the offer to install on the browser's prompt, under the panel; «Не сейчас» for good (phone)", async () => {
    const { page, context } = await app.open({ viewport: VIEWPORTS.phone });
    await page.locator('.download-panel').waitFor();
    check((await page.locator('.install-offer').count()) === 0, 'an offer to install before the browser allows it');
    // Chrome's beforeinstallprompt, as headless Chromium sends none.
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      Object.assign(event, { prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) });
      window.dispatchEvent(event);
    });
    await page.locator('.install-offer').waitFor();
    check(
      await page.evaluate(() => {
        const panel = document.querySelector('.download-panel');
        const offer = document.querySelector('.install-offer');
        return Boolean(panel && offer && panel.compareDocumentPosition(offer) & Node.DOCUMENT_POSITION_FOLLOWING);
      }),
      'the offer is not under the download panel',
    );
    await noHorizontalScroll(page, VIEWPORTS.phone, 'phone-install');
    await page.locator('.install-offer button.later').click();
    check((await page.locator('.install-offer').count()) === 0, 'the offer stays after «Не сейчас»');
    await page.reload();
    await page.locator('.download-panel').waitFor();
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true });
      Object.assign(event, { prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'dismissed' }) });
      window.dispatchEvent(event);
    });
    check((await page.locator('.install-offer').count()) === 0, 'the offer comes back after «Не сейчас»');
    await context.close();
  });

  await step('the settings in groups; the enhanced voice first, a choice that speaks and is kept (phone, desktop)', async () => {
    for (const name of ['phone', 'desktop']) {
      const viewport = VIEWPORTS[name];
      const { page, context } = await app.open({ viewport });
      // Apple's Carmit in both qualities, as headless Chromium has no Hebrew voice; what is said is recorded.
      await page.addInitScript(() => {
        const voices = ['compact', 'enhanced'].map((quality) => ({
          lang: 'he-IL',
          name: 'Carmit',
          voiceURI: `com.apple.voice.${quality}.he-IL.Carmit`,
          localService: true,
          default: false,
        }));
        window.spoken = [];
        Object.defineProperty(speechSynthesis, 'getVoices', { value: () => voices });
        Object.defineProperty(speechSynthesis, 'speak', { value: (u) => window.spoken.push(u.voice.voiceURI) });
        // A plain object: the real utterance takes a real SpeechSynthesisVoice only.
        // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page: no outer scope to move it to
        window.SpeechSynthesisUtterance = function Utterance(text) {
          return { text };
        };
      });
      await page.goto(`${app.base}#/settings`);
      await page.reload();
      const select = page.locator('select[name="voice"]');
      await select.waitFor();
      const groups = await page.locator('.settings-group > h2').allTextContents();
      check(groups.join(',') === 'Вид,Озвучка,Игры,Словарь', `the settings' groups: ${groups.join(', ')}`);
      check((await select.inputValue()).includes('.enhanced.'), 'the enhanced voice is not the first choice');
      const sizes = await page.locator('.toggle input').evaluateAll((boxes) => boxes.map((b) => b.getBoundingClientRect().width));
      check(new Set(sizes).size === 1, `the switches differ in size: ${sizes.join(', ')}`);
      await noHorizontalScroll(page, viewport, `${name}-settings`);
      await select.selectOption('com.apple.voice.compact.he-IL.Carmit');
      await page.locator('.voice-sample').click();
      check(
        (await page.evaluate(() => window.spoken.at(-1))) === 'com.apple.voice.compact.he-IL.Carmit',
        'the chosen voice does not speak',
      );
      await page.reload();
      await select.waitFor();
      check((await select.inputValue()).includes('.compact.'), 'the chosen voice is not kept over a reload');
      await context.close();
    }
  });

  await step('the search, a card, a root, the models; five tabs fit (phone)', async () => {
    const phone = VIEWPORTS.phone;
    const { page, context } = await app.open({ viewport: phone });
    await page.locator('.download-panel').waitFor();
    await download(page);
    const tabs = await page.locator('.tabs a').evaluateAll((links) => links.map((a) => a.getBoundingClientRect().right));
    check(tabs.length === 5 && tabs.every((right) => right <= phone.width), `the five tabs do not fit: ${tabs.join(', ')}`);

    await page.locator('#search').fill('ספרים');
    const first = page.locator('.results .word-item').first();
    await first.waitFor();
    check((await page.locator('.results .hit').first().textContent()) === 'סְפָרִים · мн. ч.', 'ספרים is not found as a plural');
    await noHorizontalScroll(page, phone, 'phone-results');
    await first.click();
    await page.locator('.card h1').waitFor();
    check((await page.locator('.card h1 .he').textContent()) === 'סֵפֶר', 'the card of ספר did not open');
    await page.locator('details.possessives summary').click();
    await noHorizontalScroll(page, phone, 'phone-card');
    await page.locator('a.back').click();
    await page.locator('.results .word-item').first().waitFor();
    check((await page.locator('#search').inputValue()) === 'ספרים', 'back did not return to the search');

    await page.goto(`${app.base}#/word/${encodeURIComponent('כתב')}`);
    await page.locator('.forms-group').first().waitFor();
    check((await page.locator('.forms-group').count()) === 4, 'the verb has no four tenses');
    await noHorizontalScroll(page, phone, 'phone-verb');
    await page.locator('a.root').click();
    await page.locator('.bush').waitFor();
    await noHorizontalScroll(page, phone, 'phone-root');

    await page.locator('.tabs a[data-tab="models"]').click();
    await page.locator('.model-item').first().waitFor();
    await noHorizontalScroll(page, phone, 'phone-models');
    await page.locator('.model-item').first().click();
    await page.locator('.model-title').waitFor();
    await page.locator('.results .word-item').first().waitFor();
    await noHorizontalScroll(page, phone, 'phone-model');

    await page.goto(`${app.base}#/`);
    await page.locator('#search').fill('шалом');
    await page.locator('.results .word-item').first().waitFor();
    check(
      decodeURIComponent((await page.locator('.results .word-item').first().getAttribute('href')) ?? '') === '#/word/שלום',
      'шалом does not find שָׁלוֹם first',
    );
    await context.close();
  });

  await step('the menorah without the dictionary, its flames over their arms; an example leads to its card (phone)', async () => {
    const phone = VIEWPORTS.phone;
    const { page, context } = await app.open({ viewport: phone });
    await page.locator('.download-panel').waitFor();
    await page.locator('.tabs a[data-tab="menorah"]').click();
    await page.locator('.menorah .branch').first().waitFor();
    check((await page.locator('.menorah .branch').count()) === 7, 'the menorah has not seven branches');
    // Each flame stands over the top of its arm: the columns and the SVG share one grid.
    const offsets = await page.evaluate(() => {
      const svg = document.querySelector('.menorah-arms');
      const box = svg.getBoundingClientRect();
      const scale = box.width / 700;
      return [...document.querySelectorAll('.menorah .flame')].map((flame, i) => {
        const r = flame.getBoundingClientRect();
        return Math.abs(r.left + r.width / 2 - (box.left + (50 + 100 * i) * scale)) + Math.abs(box.top - r.bottom);
      });
    });
    check(
      offsets.every((d) => d < 12),
      `the flames miss their arms by ${offsets.map((d) => Math.round(d)).join(', ')} px`,
    );
    await page.locator('.menorah .branch[href="#/menorah/piel"]').click();
    await page.locator('.binyan-forms').waitFor();
    check((await page.locator('.binyan-card h2 .he').textContent()) === 'פִּעֵל', 'the card is not of piel');
    check((await page.locator('.binyan-examples a').count()) === 0, 'the examples link their cards before the download');
    await noHorizontalScroll(page, phone, 'phone-menorah');

    // The binyan's verbs ask for the download; then the examples link their cards.
    await page.locator('.binyan-verbs a').click();
    await page.locator('button.download').click();
    await page.locator('.results .word-item').first().waitFor({ timeout: 10_000 });
    await page.locator('a.menorah-link').click();
    await page.locator('.binyan-examples a').first().click();
    await page.locator('.card h1').waitFor();
    check((await page.locator('.card h1 .he').textContent()) === 'לְדַבֵּר', 'the first example of piel is not לדבר');
    await context.close();
  });

  await step('the games: a meeting without the tabs, a star into my cards, two rounds, the progress (phone)', async () => {
    const phone = VIEWPORTS.phone;
    const { page, context } = await app.open({ viewport: phone });
    await page.locator('.download-panel').waitFor();
    await download(page);
    await page.locator('.tabs a[data-tab="games"]').click();
    await page.locator('a.game-link').first().waitFor();
    check((await page.locator('a.game-link').count()) === 3, 'the games tab has not three games');
    await noHorizontalScroll(page, phone, 'phone-games');

    // The meeting: ten words, the tabs hidden; the first one starred.
    await page.locator('a.meet-link').click();
    await page.locator('.meet-card').waitFor();
    check(!(await page.locator('.tabs').isVisible()), 'the tabs show in a meeting');
    await noHorizontalScroll(page, phone, 'phone-meeting');
    await page.locator('.meet-actions button.star').click();
    for (let i = 1; i <= 10; i++) {
      await page.locator('.game-head .count', { hasText: `${i} / 10` }).waitFor();
      await page.locator('button.meet-next').click();
    }
    await page.locator('.summary a.check').click();

    // The words met are asked at once: four options, the answer's card in place of the right one.
    await page.locator('.options button.option').first().waitFor();
    check((await page.locator('.options button.option').count()) === 4, 'a he-ru task has not four options');
    await noHorizontalScroll(page, phone, 'phone-game');
    await page.locator('.options button.option').first().click();
    await page.locator('.feedback').waitFor();
    await noHorizontalScroll(page, phone, 'phone-answer');

    await page.goto(`${app.base}#/games/write`);
    await page.locator('input.answer-input').waitFor();
    await page.locator('button.dont-know').click();
    await page.locator('.feedback.bad').waitFor();
    await noHorizontalScroll(page, phone, 'phone-write');

    await page.locator('a.quit').click();
    await page.locator('a.game-link').first().waitFor();
    check(await page.locator('.tabs').isVisible(), 'the tabs did not come back after the game');
    await page.locator('.tabs a[data-tab="cards"]').click();
    await page.locator('.card-list li').first().waitFor();
    check((await page.locator('.card-list li').count()) === 1, 'the starred word is not in my cards');
    await noHorizontalScroll(page, phone, 'phone-cards');

    await page.goto(`${app.base}#/games/progress`);
    await page.locator('.game-stats[data-game="he-ru"] .tiles').waitFor();
    await noHorizontalScroll(page, phone, 'phone-progress');
    await context.close();
  });

  await step('a new version of the dictionary offered with its words, then updated; an emoji copy; the about page (phone)', async () => {
    const phone = VIEWPORTS.phone;
    const { page, context } = await app.open({ viewport: phone });
    await page.locator('.download-panel').waitFor();
    await download(page);
    // What an older build left: the saved file under another name.
    const current = await page.evaluate(async () => {
      const cache = await caches.open('hebrew-dictionary:dictionary');
      const [saved] = await cache.keys();
      await cache.put(saved.url.replace(/[^/]+$/u, 'dictionary-older.json'), await cache.match(saved));
      await cache.delete(saved);
      return saved.url;
    });
    await page.reload();
    const offer = page.locator('.download-panel.outdated');
    await offer.waitFor();
    const told = (await offer.locator('p').first().textContent()) ?? '';
    check(/^Вышла новая версия словаря: \d[\d\s]* слов[оа]? · /u.test(told), `the offer does not tell the words: ${told}`);
    await noHorizontalScroll(page, phone, 'phone-update');
    await offer.locator('button.download').click();
    await offer.waitFor({ state: 'detached' });
    const kept = await page.evaluate(async () => (await (await caches.open('hebrew-dictionary:dictionary')).keys()).map((r) => r.url));
    check(kept.length === 1 && kept[0] === current, `the update kept ${kept.join(', ')}`);

    // A font without 🪟: the canvas check sees nothing drawn, so the card shows its Twemoji copy.
    await page.addInitScript(() => {
      const { prototype } = CanvasRenderingContext2D;
      // oxlint-disable-next-line typescript/unbound-method -- the proxy calls it with its own this
      prototype.fillText = new Proxy(prototype.fillText, {
        apply: (draw, ctx, args) => (args[0] === '🪟' ? undefined : Reflect.apply(draw, ctx, args)),
      });
    });
    await page.goto(`${app.base}#/word/${encodeURIComponent('חלון')}`);
    await page.reload();
    const copy = page.locator('.picture img[alt="🪟"]');
    await copy.waitFor();
    const box = await copy.boundingBox();
    check(box !== null && box.width > 20 && (await copy.evaluate((img) => img.complete)), 'the copy of 🪟 is not shown');
    check(
      (await page.locator('.report a.issue').getAttribute('href'))?.includes('/issues/new?'),
      'the card has no link to report a mistake',
    );
    check((await page.locator('.report a.mail').getAttribute('href'))?.startsWith('mailto:'), 'the card has no letter to report a mistake');
    await noHorizontalScroll(page, phone, 'phone-emoji-copy');

    await page.goto(`${app.base}#/about`);
    await page.locator('.sources li').first().waitFor();
    check((await page.locator('.sources li').count()) === 7, 'the about page does not list the sources');
    await noHorizontalScroll(page, phone, 'phone-about');
    await context.close();
  });

  await step("the tabs in the header, a card's two columns, no horizontal scroll (desktop)", async () => {
    const { page, context } = await app.open({ viewport: VIEWPORTS.desktop });
    await page.locator('.download-panel').waitFor();
    const tabs = await page.locator('.tabs').boundingBox();
    check(tabs !== null && tabs.y < 80, 'the tabs are not in the header on a desktop');
    await noHorizontalScroll(page, VIEWPORTS.desktop, 'desktop-download');
    await page.goto(`${app.base}#/menorah/hitpael`);
    await page.locator('.binyan-forms').waitFor();
    await noHorizontalScroll(page, VIEWPORTS.desktop, 'desktop-menorah');
    await page.goto(`${app.base}#/about`);
    await page.locator('.version').waitFor();
    await noHorizontalScroll(page, VIEWPORTS.desktop, 'desktop-about');
    // A card: the headword, senses and examples on the left, the forms on the right (decision 72).
    await page.goto(`${app.base}#/`);
    await download(page);
    await page.goto(`${app.base}#/word/${encodeURIComponent('כתב')}`);
    await page.locator('.card-forms .forms-group').first().waitFor();
    const main = await page.locator('.card-main').boundingBox();
    const forms = await page.locator('.card-forms').boundingBox();
    check(main !== null && forms !== null && forms.x > main.x + main.width && forms.y < main.y + 50, 'the forms are not beside the card');
    await noHorizontalScroll(page, VIEWPORTS.desktop, 'desktop-card');
    await context.close();
  });

  if (preview) {
    await step('works offline after the download; the worker does not precache the dictionary', async () => {
      const { page, context } = await app.open({ viewport: VIEWPORTS.phone });
      await page.evaluate(() => navigator.serviceWorker.ready);
      await download(page);
      const precached = await page.evaluate(async () => {
        const names = await caches.keys();
        const worker = names.filter((n) => n.startsWith('hebrew-dictionary-'));
        const files = (await Promise.all(worker.map(async (n) => (await caches.open(n)).keys()))).flat().map((r) => r.url);
        return { names, files };
      });
      check(precached.names.includes('hebrew-dictionary:dictionary'), 'the dictionary is not in its own cache');
      check(precached.files.length > 0 && !precached.files.some((u) => u.includes('dictionary-')), 'the worker precached the dictionary');
      check(
        precached.files.some((u) => u.endsWith('/twemoji.json')),
        'the worker does not precache the emoji copies',
      );
      await context.setOffline(true);
      await page.reload();
      await page.locator('#search').waitFor({ timeout: 5000 });
      await context.close();
    });

    await step('a new deploy reaches an already open page and keeps the dictionary', async () => {
      const { page, context } = await app.open({ viewport: VIEWPORTS.phone });
      await page.evaluate(() => navigator.serviceWorker.ready);
      await download(page);
      await page.evaluate(() => (window.oldPage = true));
      // A changed sw.js is what a deploy looks like to the browser.
      const worker = 'dist/sw.js';
      const original = readFileSync(worker, 'utf8');
      appendFileSync(worker, `\n// deploy ${Date.now()}\n`);
      try {
        const reloaded = page.waitForEvent('load', { timeout: 10_000 }).catch(() => null);
        // What a phone does when the user returns to a suspended page.
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        check((await reloaded) !== null, 'the open page never switched to the new version');
        check((await page.evaluate(() => window.oldPage)) === undefined, 'the page was not reloaded');
        await page.locator('#search').waitFor({ timeout: 5000 });
      } finally {
        writeFileSync(worker, original);
      }
      await context.close();
    });
  }

  check(app.errors.length === 0, `console errors:\n${app.errors.join('\n')}`);
  console.log(`smoke passed (${preview ? 'preview' : 'dev'})`);
} catch (error) {
  console.error(`FAIL ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await app.close();
}
