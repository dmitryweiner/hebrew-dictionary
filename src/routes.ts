// Hash routes (plan, section 3; plans/2026-12-10-stage3-dictionary.md):
// #/ and #/?q=…&model=… — the search, its query and model (a binyan or a
// pattern of src/models.ts); #/word/<id> — a word's card; #/root/<letters>
// — a root's bush; #/binyan/<binyan> — its frequent verbs; #/models and
// #/models/<pattern>; #/menorah and #/menorah/<binyan> — the menorah of the
// binyanim, with that binyan's card (plans/2026-12-10-stage4-menorah.md);
// #/cards, #/games, #/settings, #/about; #/games/meet, #/games/<game> and
// #/games/progress — the meeting, a game and the progress
// (plans/2026-12-10-stage5-games.md). The five tabs of the bottom panel are
// the dictionary, cards, games, menorah (the binyanim) and models.

import { BINYANIM, type Binyan } from './dictionary.ts';
import { isGameId, type GameId } from './games.ts';
import { isModel } from './models.ts';

export type Route =
  | { page: 'dictionary'; query: string; model: string }
  | { page: 'word'; id: string }
  | { page: 'root'; root: string }
  | { page: 'binyan'; binyan: Binyan }
  | { page: 'models' }
  | { page: 'model'; model: string }
  | { page: 'cards' }
  | { page: 'games' }
  | { page: 'meet' }
  | { page: 'game'; game: GameId }
  | { page: 'progress' }
  | { page: 'menorah'; binyan?: Binyan }
  | { page: 'settings' }
  | { page: 'about' };

export const TABS = ['dictionary', 'cards', 'games', 'menorah', 'models'] as const;
export type Tab = (typeof TABS)[number];

const isBinyan = (v: string): v is Binyan => BINYANIM.some((b) => b === v);
/** A search's model: a binyan or a pattern of the list. */
const modelOf = (v: string | null): string => {
  const nfc = v?.normalize('NFC') ?? '';
  return isBinyan(nfc) || isModel(nfc) ? nfc : '';
};
const FINAL: Readonly<Record<string, string>> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

export function hashOf(route: Route): string {
  if (route.page === 'dictionary') {
    const params = new URLSearchParams();
    if (route.query !== '') params.set('q', route.query);
    if (route.model !== '') params.set('model', route.model);
    const search = params.toString();
    return search === '' ? '#/' : `#/?${search}`;
  }
  if (route.page === 'word') return `#/word/${encodeURIComponent(route.id)}`;
  if (route.page === 'root') return `#/root/${encodeURIComponent(route.root)}`;
  if (route.page === 'binyan') return `#/binyan/${route.binyan}`;
  if (route.page === 'model') return `#/models/${encodeURIComponent(route.model)}`;
  if (route.page === 'menorah' && route.binyan) return `#/menorah/${route.binyan}`;
  if (route.page === 'meet' || route.page === 'progress') return `#/games/${route.page}`;
  if (route.page === 'game') return `#/games/${route.game}`;
  return `#/${route.page}`;
}

const SEARCH: Route = { page: 'dictionary', query: '', model: '' };

function decoded(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}

/** The route of a hash; anything unknown is the search. */
export function routeOf(hash: string): Route {
  const path = hash.replace(/^#\/?/u, '');
  if (path === 'cards' || path === 'games' || path === 'menorah' || path === 'models' || path === 'settings' || path === 'about')
    return { page: path };
  if (path.startsWith('?')) {
    const params = new URLSearchParams(path.slice(1));
    return { page: 'dictionary', query: params.get('q') ?? '', model: modelOf(params.get('model')) };
  }
  const [page, rest, ...more] = path.split('/');
  const value = rest === undefined || more.length > 0 ? null : decoded(rest);
  if (value === null || value === '') return SEARCH;
  if (page === 'word') return { page, id: value };
  if (page === 'root') {
    const root = value.replace(/[ךםןףץ]/gu, (l) => FINAL[l] ?? l);
    return /^[א-ת]{2,5}$/u.test(root) ? { page, root } : SEARCH;
  }
  if (page === 'binyan') return isBinyan(value) ? { page, binyan: value } : SEARCH;
  if (page === 'models') {
    const model = value.normalize('NFC');
    return isModel(model) ? { page: 'model', model } : { page: 'models' };
  }
  if (page === 'menorah') return isBinyan(value) ? { page, binyan: value } : { page };
  if (page === 'games') {
    if (value === 'meet' || value === 'progress') return { page: value };
    return isGameId(value) ? { page: 'game', game: value } : { page };
  }
  return SEARCH;
}

/** The tab a route belongs to; the settings and the about page have none. */
export function tabOf(route: Route): Tab | null {
  if (route.page === 'word' || route.page === 'root') return 'dictionary';
  if (route.page === 'binyan') return 'menorah';
  if (route.page === 'model') return 'models';
  if (route.page === 'meet' || route.page === 'game' || route.page === 'progress') return 'games';
  return TABS.find((tab) => tab === route.page) ?? null;
}

/** A game or a meeting: the tabs and the header's links hide (plan, section 3). */
export const isExercise = (route: Route): boolean => route.page === 'game' || route.page === 'meet';
