// Keeps data/emoji.tsv — the Emoji version of every emoji the dictionary
// (src/data/dictionary.json) shows, from Unicode's emoji-test.txt — and
// public/twemoji.json — the Twemoji SVG of each one of Emoji 12.0 and later
// (decision 59), one file (Twemoji file name → SVG) precached by the service
// worker: the app shows a copy where a phone's font lacks the emoji.
// Twemoji graphics are CC BY 4.0 (jdecked/twemoji). Downloads only what is
// missing (emoji-test.txt once, into .cache/dl/), drops what no word shows
// any more. Rerun after the dictionary's emoji change: src/emoji.test.ts
// fails until then.
//
//   node scripts/fetch-emoji.mjs

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { emojiFile, emojiParts, NEW_EMOJI, parseTwemoji } from '../src/emoji.ts';

const ROOT = resolve(import.meta.dirname, '..');
const DICTIONARY = resolve(ROOT, 'src/data/dictionary.json');
const VERSIONS = resolve(ROOT, 'data/emoji.tsv');
const TWEMOJI = resolve(ROOT, 'public/twemoji.json');
// Unicode's list and Twemoji of the same Emoji version.
const EMOJI_TEST = 'https://unicode.org/Public/emoji/15.1/emoji-test.txt';
const EMOJI_TEST_FILE = resolve(ROOT, '.cache/dl/emoji-test-15.1.txt');
const TWEMOJI_BASE = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/';

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

/** emoji-test.txt: every emoji, qualified or not, → its Emoji version ("E13.0" → 13). */
async function emojiVersions() {
  if (!existsSync(EMOJI_TEST_FILE)) {
    mkdirSync(resolve(EMOJI_TEST_FILE, '..'), { recursive: true });
    writeFileSync(EMOJI_TEST_FILE, await download(EMOJI_TEST));
  }
  const versions = new Map();
  for (const line of readFileSync(EMOJI_TEST_FILE, 'utf8').split('\n')) {
    const match = /;\s*[\w-]+\s*#\s*(\S+)\s+E(\d+\.\d+)\s/u.exec(line);
    if (match) versions.set(match[1], Number(match[2]));
  }
  return versions;
}

const dictionary = JSON.parse(readFileSync(DICTIONARY, 'utf8'));
const used = [...new Set(dictionary.words.flatMap((w) => (w.emoji ? emojiParts(w.emoji) : [])))].toSorted((a, b) =>
  a < b ? -1 : a > b ? 1 : 0,
);
const versions = await emojiVersions();
const unknown = used.filter((e) => !versions.has(e));
if (unknown.length > 0) {
  console.error(`not in ${EMOJI_TEST}: ${unknown.join(' ')}`);
  process.exit(1);
}

const versionText = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
writeFileSync(
  VERSIONS,
  `# emoji, the Emoji version it came with (Unicode emoji-test.txt); scripts/fetch-emoji.mjs\n${used.map((e) => `${e}\t${versionText(versions.get(e))}\n`).join('')}`,
);

const old = existsSync(TWEMOJI) ? parseTwemoji(JSON.parse(readFileSync(TWEMOJI, 'utf8'))) : {};
const copies = {};
let failed = 0;
for (const e of used.filter((x) => versions.get(x) >= NEW_EMOJI)) {
  const name = emojiFile(e);
  if (old[name]) {
    copies[name] = old[name];
    continue;
  }
  // Twemoji keeps a sequence's FE0F in its file name, a single emoji's not.
  const full = `${[...e].map((ch) => ch.codePointAt(0).toString(16)).join('-')}.svg`;
  for (const file of new Set([name, full])) {
    // oxlint-disable-next-line no-await-in-loop -- the second name only when the first is missing
    const response = await fetch(TWEMOJI_BASE + file);
    if (response.ok) {
      // oxlint-disable-next-line no-await-in-loop -- the body of the response just found
      copies[name] = (await response.text()).trim();
      break;
    }
  }
  if (copies[name]) console.log('new ', e, name);
  else {
    failed++;
    console.error('none', e, name);
  }
}
const lines = Object.keys(copies)
  .toSorted()
  .map((name) => `${JSON.stringify(name)}: ${JSON.stringify(copies[name])}`);
writeFileSync(TWEMOJI, `{\n${lines.join(',\n')}\n}\n`);
const dropped = Object.keys(old).filter((name) => !copies[name]);
console.log(
  `${used.length} emoji, ${Object.keys(copies).length} copies of Emoji ${NEW_EMOJI}.0+ (${dropped.length} dropped), ${readFileSync(TWEMOJI).byteLength} bytes`,
);
if (failed > 0) process.exitCode = 1;
