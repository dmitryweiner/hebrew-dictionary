// The words' models, mishkalim (plans/2026-12-10-models.md, decisions
// 27–32): the patterns on the root ק־ט־ל a noun or an adjective is built on,
// a participle's and a verbal noun's with their binyan, and the suffixes a
// word is built with from another. A closed list: a model enters it with its
// words, by a person. What each usually means is in src/texts.ts. A verb's
// model is its binyan.

import type { Binyan } from './dictionary.ts';

export type ModelKind = 'pattern' | 'participle' | 'suffix';

export interface Model {
  /**
   * Classical nikud on ק־ט־ל (מִקְטָל); a suffix after a maqaf (־ִי). A holam
   * is written with its vav, as the model's words are spelled plene (קָטוֹל).
   */
  pattern: string;
  /** Cyrillic with its stress: микта́ль. */
  translit: string;
  kind: ModelKind;
  /** A participle's binyan, a verbal noun's (קִטּוּל — piel). */
  binyan?: Binyan;
}

const model = (pattern: string, translit: string, kind: ModelKind = 'pattern', binyan?: Binyan): Model => ({
  pattern,
  translit,
  kind,
  ...(binyan && { binyan }),
});

/** In the order the models tab shows them within a kind. */
export const MODELS: readonly Model[] = [
  // Segolates: the stress on the first syllable.
  model('קֶטֶל', 'ке́тель'),
  model('קֵטֶל', 'ке́тель'),
  model('קוֹטֶל', 'ко́тель'),
  // Two syllables, the stress on the last.
  model('קָטָל', 'ката́ль'),
  model('קָטֵל', 'кате́ль'),
  model('קָטוֹל', 'като́ль'),
  model('קָטִיל', 'кати́ль'),
  model('קְטִיל', 'кти́ль'),
  model('קְטוֹל', 'кто́ль'),
  model('קַטָּל', 'ката́ль'),
  model('קַטִּיל', 'кати́ль'),
  model('קַטּוּל', 'кату́ль'),
  model('קִטּוֹל', 'кито́ль'),
  model('קִטֵּל', 'ките́ль'),
  model('קַטְלָן', 'катла́н'),
  model('קִטְלָן', 'китла́н'),
  model('קִטְלוֹן', 'китло́н'),
  model('קִטָּלוֹן', 'китало́н'),
  // Feminine.
  model('קְטָלָה', 'ктала́'),
  model('קְטֵלָה', 'ктела́'),
  model('קְטֻלָּה', 'ктула́'),
  model('קִטְלָה', 'китла́'),
  model('קַטְלָה', 'катла́'),
  model('קֻטְלָה', 'кутла́'),
  model('קְטוֹלָה', 'ктола́'),
  model('קַטָּלָה', 'катала́'),
  model('קַטֶּלֶת', 'кате́лет'),
  model('קְטוֹלֶת', 'кто́лет'),
  // With a prefix.
  model('מִקְטָל', 'микта́ль'),
  model('מִקְטָלָה', 'миктала́'),
  model('מַקְטָל', 'макта́ль'),
  model('מַקְטֵל', 'макте́ль'),
  model('מַקְטֵלָה', 'мактела́'),
  model('מַקְטָלָה', 'мактала́'),
  model('תַּקְטִיל', 'такти́ль'),
  model('תְּקוּלָה', 'ткула́'),
  // Verbal nouns, a binyan's each.
  model('קְטִילָה', 'ктила́', 'pattern', 'paal'),
  model('קִטּוּל', 'киту́ль', 'pattern', 'piel'),
  model('הַקְטָלָה', 'hактала́', 'pattern', 'hifil'),
  model('הִתְקַטְּלוּת', 'hиткатлу́т', 'pattern', 'hitpael'),
  // Participles.
  model('קוֹטֵל', 'коте́ль', 'participle', 'paal'),
  model('קָטוּל', 'кату́ль', 'participle', 'paal'),
  model('נִקְטָל', 'никта́ль', 'participle', 'nifal'),
  model('מְקַטֵּל', 'мекате́ль', 'participle', 'piel'),
  model('מְקֻטָּל', 'мекута́ль', 'participle', 'pual'),
  model('מַקְטִיל', 'макти́ль', 'participle', 'hifil'),
  model('מֻקְטָל', 'мукта́ль', 'participle', 'hufal'),
  // Suffixes.
  model('־ִי', '-и́', 'suffix'),
  model('־וּת', '-у́т', 'suffix'),
  model('־ִית', '-и́т', 'suffix'),
];

const PATTERNS = new Set(MODELS.map((m) => m.pattern));

/** A pattern of the list. */
export const isModel = (v: unknown): v is string => typeof v === 'string' && PATTERNS.has(v);
