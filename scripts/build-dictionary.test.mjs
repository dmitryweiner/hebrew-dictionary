import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const nfc = (s) => s?.normalize('NFC');

describe('src/data/dictionary.json', () => {
  it('is what data/ builds (rerun scripts/build-dictionary.mjs after a change of data/)', () => {
    const script = resolve(import.meta.dirname, 'build-dictionary.mjs');
    expect(() => execFileSync(process.execPath, [script, '--check'], { stdio: 'pipe' })).not.toThrow();
  });

  it("writes every form with nikud: its transliteration is read from it (Wiktionary's מילת gave «мйльт»)", () => {
    const { words } = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/data/dictionary.json'), 'utf8'));
    // Its first letter has a mark, or a vowel letter follows it (הוּא, אוֹתִי).
    const bare = [];
    const walk = (id, path, value) => {
      if (value && typeof value === 'object' && typeof value.nikud === 'string') {
        if (!/^[א-ת](?:[ְ-ׇׂ]|ו[ֹּ])/u.test(value.nikud.normalize('NFD'))) bare.push(`${id} ${path} ${value.nikud}`);
      } else if (value && typeof value === 'object') for (const [key, v] of Object.entries(value)) walk(id, `${path}.${key}`, v);
    };
    for (const w of words) for (const key of ['lemma', 'dict', 'forms']) walk(w.id, key, w[key]);
    expect(bare).toEqual([]);
  });

  it("takes data/forms.tsv's gender and key forms over Wiktionary's (a noun's gender, plural, construct; an adjective's feminine)", () => {
    const { words } = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/data/dictionary.json'), 'utf8'));
    const byId = new Map(words.map((w) => [w.id, w]));
    const lost = [];
    for (const [id, slot, value] of readFileSync(resolve(import.meta.dirname, '../data/forms.tsv'), 'utf8')
      .split('\n')
      .map((l) => l.split('\t'))) {
      const w = byId.get(id);
      if (!w || w.pos === 'verb') continue;
      const got =
        slot === 'gender' && w.pos === 'noun'
          ? w.gender
          : ['pl', 'cons', 'fs', 'mp', 'fp'].includes(slot) && w.forms?.[slot]
            ? nfc(w.forms[slot].nikud)
            : undefined;
      const want = slot === 'gender' ? { m: 'm', f: 'f', mf: 'mf' }[value] : nfc(value);
      if (got !== undefined && got !== want) lost.push(`${id} ${slot} ${value} (built: ${got})`);
      if (slot === 'gender' && w.pos === 'noun' && got === undefined) lost.push(`${id} gender ${value} (built: none)`);
    }
    expect(lost).toEqual([]);
  });
});

describe('data/verbs.json', () => {
  const verbs = JSON.parse(readFileSync(resolve(import.meta.dirname, '../data/verbs.json'), 'utf8'));

  it("gives every verb a root of plain letters (Wiktionary's שׁוב has a dot)", () => {
    expect(verbs.filter((v) => !v.root.every((l) => /^[א-ת]$/u.test(l))).map((v) => v.id)).toEqual([]);
  });

  it('gives every verb its infinitive, but pual, hufal, יָכוֹל and נִהְיָה, which have none in use', () => {
    const without = verbs
      .filter((v) => !v.infinitive && !['pual', 'hufal'].includes(v.binyan) && !['יכול', 'נהיה'].includes(v.id))
      .map((v) => v.id);
    expect(without).toEqual([]);
  });
});

describe('data/wiktionary.json', () => {
  const wiktionary = JSON.parse(readFileSync(resolve(import.meta.dirname, '../data/wiktionary.json'), 'utf8'));

  it("spells every form as a word: no final letter inside it, no letter with two vowels, nothing but Hebrew (Wiktionary's דִּמְיוֹןוֹ, הוֹרֵֵכֶם, סוסיים<dwv:סוּסַיִם>)", () => {
    const garbled = [];
    const walk = (id, value) => {
      if (typeof value === 'string') {
        const marks = value.normalize('NFD').replace(/[\u05BC\u05C1\u05C2]/gu, '');
        if (/[ךםןףץ][\u05B0-\u05C7]*[א-ת]/u.test(value) || /[^\u0591-\u05C7א-ת]/u.test(value) || /[\u05B0-\u05BB\u05C7]{2}/u.test(marks))
          garbled.push(`${id} ${value}`);
      } else if (value && typeof value === 'object')
        for (const [key, v] of Object.entries(value)) if (!['en', 'tr', 'root', 'pattern', 'pos', 'gender'].includes(key)) walk(id, v);
    };
    for (const [id, w] of Object.entries(wiktionary)) walk(id, w);
    expect(garbled).toEqual([]);
  });

  it("takes an adjective's written plural in ־ִיִּים, not the spoken ־ִים Wiktionary lists first (רְצִינִים)", () => {
    const spoken = Object.entries(wiktionary)
      .filter(([, w]) => w.pos === 'adj' && w.nikud?.normalize('NFC').endsWith('\u05B4\u05D9') && w.mp)
      .filter(([, w]) => !w.mp.normalize('NFC').endsWith('יִּים'.normalize('NFC')))
      .map(([id, w]) => `${id} ${w.mp}`);
    expect(spoken).toEqual([]);
  });

  it('takes no entry of a word data/forms.tsv marks "wiktionary other": Wiktionary\'s entry of its spelling is another word (מַפְרֵט for מִפְרָט)', () => {
    const other = readFileSync(resolve(import.meta.dirname, '../data/forms.tsv'), 'utf8')
      .split('\n')
      .map((l) => l.split('\t'))
      .filter(([, slot, value]) => slot === 'wiktionary' && value === 'other')
      .map(([id]) => id);
    expect(other).toContain('מפרט');
    expect(other.filter((id) => wiktionary[id])).toEqual([]);
  });
});
