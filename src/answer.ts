// A typed answer (decision 49, after hebrew-verbs/src/answer.ts): without
// nikud, plene or defective spelling; a regular letter for a final one is
// taken with a remark.

import type { Form, Word } from './dictionary';
import { normalizeInput, regularLetters, stripNikud } from './hebrew';

export type Verdict = { correct: true; word: Word; finalLetters: boolean } | { correct: false };

/** Every spelling taken for a form: plene and defective (the nikud's letters). */
const spellings = (form: Form): string[] => [form.plain, stripNikud(form.nikud)];

/** Checks a typed headword against the right words, the asked one first; names the word it matched. */
export function checkWritten(input: string, accepted: readonly Word[]): Verdict {
  const typed = normalizeInput(input);
  if (typed === '') return { correct: false };
  const exact = accepted.find((w) => spellings(w.lemma).includes(typed));
  if (exact) return { correct: true, word: exact, finalLetters: false };
  const loose = accepted.find((w) => spellings(w.lemma).some((s) => regularLetters(s) === regularLetters(typed)));
  return loose ? { correct: true, word: loose, finalLetters: true } : { correct: false };
}
