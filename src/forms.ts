// A word's forms with their places (plan, section 2.4): the card draws its
// tables from them and the search indexes them. A place is a table and,
// where the table has persons, a slot; its Russian label is in
// src/texts.ts.

import type { Form, FormTable, Word } from './dictionary.ts';
import { texts } from './texts.ts';

export type Table =
  | 'infinitive'
  | 'present'
  | 'past'
  | 'future'
  | 'futureLiterary'
  | 'imperative'
  | 'pl'
  | 'dual'
  | 'cons'
  | 'plcons'
  | 'possSg'
  | 'possPl'
  | 'fs'
  | 'mp'
  | 'fp'
  | 'persons';

export interface Place {
  table: Table;
  slot?: string;
}
export interface Placed {
  place: Place;
  form: Form;
}

/** The slots of each kind of table in the order they are shown. */
export const SLOTS = {
  present: ['ms', 'fs', 'mp', 'fp'],
  past: ['1s', '2ms', '2fs', '3ms', '3fs', '1p', '2mp', '2fp', '3p'],
  future: ['1s', '2ms', '2fs', '3ms', '3fs', '1p', '2mp', '2fp', '3mp', '3fp'],
  imperative: ['2ms', '2fs', '2mp', '2fp'],
  persons: ['1s', '2ms', '2fs', '3ms', '3fs', '1p', '2mp', '2fp', '3mp', '3fp'],
} as const;

function one(table: Table, form: Form | undefined): Placed[] {
  return form ? [{ place: { table }, form }] : [];
}

function many(table: Table, forms: FormTable | undefined, slots: readonly string[]): Placed[] {
  return slots.flatMap((slot) => {
    const form = forms?.[slot];
    return form ? [{ place: { table, slot }, form }] : [];
  });
}

/** Every form of a word but its headword, in the card's order. */
export function formsOf(word: Word): Placed[] {
  const f = word.forms;
  if (!f) return [];
  if (f.kind === 'verb')
    return [
      ...one('infinitive', f.infinitive),
      ...many('present', f.present, SLOTS.present),
      ...many('past', f.past, SLOTS.past),
      ...many('future', f.future, SLOTS.future),
      ...many('futureLiterary', f.futureLiterary, SLOTS.future),
      ...many('imperative', f.imperative, SLOTS.imperative),
    ];
  if (f.kind === 'noun')
    return [
      ...one('pl', f.pl),
      ...one('dual', f.dual),
      ...one('cons', f.cons),
      ...one('plcons', f.plcons),
      ...many('possSg', f.possSg, SLOTS.persons),
      ...many('possPl', f.possPl, SLOTS.persons),
    ];
  if (f.kind === 'adj') return [...one('fs', f.fs), ...one('mp', f.mp), ...one('fp', f.fp)];
  return many('persons', f.persons, SLOTS.persons);
}

const lookup = (labels: Readonly<Record<string, string>>, key: string | undefined) => (key === undefined ? undefined : labels[key]);

/** The label of one slot: a person, a present's gender and number, a possessive. */
export function slotLabel({ table, slot }: Place): string | undefined {
  const { slots } = texts.forms;
  if (table === 'present') return lookup(slots.present, slot);
  if (table === 'possSg') return lookup(slots.possSg, slot);
  if (table === 'possPl') return lookup(slots.possPl, slot);
  return lookup(slots.persons, slot);
}

/** "буд., ты (м.), она": the places of one form, those of one table together, different tables after a semicolon. */
export function placeLabel(places: readonly Place[]): string {
  const tables: Table[] = [];
  for (const { table } of places) if (!tables.includes(table)) tables.push(table);
  return tables
    .map((table) => {
      const slots = places.filter((p) => p.table === table).flatMap((p) => slotLabel(p) ?? []);
      return [lookup(texts.forms.tables, table), ...slots].filter(Boolean).join(', ');
    })
    .join('; ');
}
