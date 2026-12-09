// Hash routes (plan, section 3): #/ and #/?q=… — the dictionary and its
// query, #/cards, #/games, #/menorah, #/settings, #/about. The four tabs of
// the bottom panel are the dictionary, cards, games and menorah.

export type Route =
  | { page: 'dictionary'; query: string }
  | { page: 'cards' }
  | { page: 'games' }
  | { page: 'menorah' }
  | { page: 'settings' }
  | { page: 'about' };

export const TABS = ['dictionary', 'cards', 'games', 'menorah'] as const;
export type Tab = (typeof TABS)[number];

export function hashOf(route: Route): string {
  if (route.page === 'dictionary') return route.query === '' ? '#/' : `#/?${new URLSearchParams({ q: route.query })}`;
  return `#/${route.page}`;
}

/** The route of a hash; anything unknown is the dictionary. */
export function routeOf(hash: string): Route {
  const path = hash.replace(/^#\/?/u, '');
  if (path === 'cards' || path === 'games' || path === 'menorah' || path === 'settings' || path === 'about') return { page: path };
  if (path.startsWith('?')) return { page: 'dictionary', query: new URLSearchParams(path.slice(1)).get('q') ?? '' };
  return { page: 'dictionary', query: '' };
}

/** The tab a route belongs to; the settings and the about page have none. */
export function tabOf(route: Route): Tab | null {
  return TABS.find((tab) => tab === route.page) ?? null;
}
