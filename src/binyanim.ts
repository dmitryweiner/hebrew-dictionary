// The binyanim's Hebrew names on the model root פ־ע־ל (as on the menorah of
// hebrew-verbs, stage 4); their Russian names are in src/texts.ts.

import type { Binyan } from './dictionary.ts';

export const BINYAN_HEBREW: Readonly<Record<Binyan, string>> = {
  paal: 'פָּעַל',
  nifal: 'נִפְעַל',
  piel: 'פִּעֵל',
  pual: 'פֻּעַל',
  hifil: 'הִפְעִיל',
  hufal: 'הֻפְעַל',
  hitpael: 'הִתְפַּעֵל',
};
