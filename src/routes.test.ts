import { describe, expect, it } from 'vitest';
import { hashOf, routeOf, tabOf, type Route } from './routes';

describe('routes', () => {
  it.each<[string, Route]>([
    ['#/', { page: 'dictionary', query: '' }],
    ['#/?q=%D7%9B%D7%AA%D7%91', { page: 'dictionary', query: 'כתב' }],
    ['#/?q=%D0%BA%D0%BD%D0%B8%D0%B3%D0%B0', { page: 'dictionary', query: 'книга' }],
    ['#/cards', { page: 'cards' }],
    ['#/games', { page: 'games' }],
    ['#/menorah', { page: 'menorah' }],
    ['#/settings', { page: 'settings' }],
    ['#/about', { page: 'about' }],
  ])('%s is a route and back', (hash, route) => {
    expect(routeOf(hash)).toEqual(route);
    expect(routeOf(hashOf(route))).toEqual(route);
  });

  it('takes an empty or unknown hash for the dictionary', () => {
    for (const hash of ['', '#', '#/nowhere', '#/cards/1']) expect(routeOf(hash)).toEqual({ page: 'dictionary', query: '' });
  });

  it('keeps the query in the hash and drops an empty one', () => {
    expect(hashOf({ page: 'dictionary', query: '' })).toBe('#/');
    expect(hashOf({ page: 'dictionary', query: 'ספר' })).toBe('#/?q=%D7%A1%D7%A4%D7%A8');
  });

  it('gives the four tabs, and none to the settings and the about page', () => {
    expect(tabOf({ page: 'dictionary', query: 'x' })).toBe('dictionary');
    expect(tabOf({ page: 'cards' })).toBe('cards');
    expect(tabOf({ page: 'games' })).toBe('games');
    expect(tabOf({ page: 'menorah' })).toBe('menorah');
    expect(tabOf({ page: 'settings' })).toBeNull();
    expect(tabOf({ page: 'about' })).toBeNull();
  });
});
