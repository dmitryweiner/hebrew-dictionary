import { describe, expect, it } from 'vitest';
import { hashOf, isExercise, routeOf, tabOf, type Route } from './routes';

describe('routes', () => {
  it.each<[string, Route]>([
    ['#/', { page: 'dictionary', query: '', model: '' }],
    ['#/?q=%D7%9B%D7%AA%D7%91', { page: 'dictionary', query: 'כתב', model: '' }],
    ['#/?q=%D0%BA%D0%BD%D0%B8%D0%B3%D0%B0', { page: 'dictionary', query: 'книга', model: '' }],
    ['#/?model=piel', { page: 'dictionary', query: '', model: 'piel' }],
    ['#/?q=x&model=%D7%9E%D6%B4%D7%A7%D6%B0%D7%98%D6%B8%D7%9C', { page: 'dictionary', query: 'x', model: 'מִקְטָל' }],
    ['#/word/%D7%A1%D7%A4%D7%A8', { page: 'word', id: 'ספר' }],
    ['#/word/%D7%A1%D7%A4%D7%A8~2', { page: 'word', id: 'ספר~2' }],
    ['#/root/%D7%9B%D7%AA%D7%91', { page: 'root', root: 'כתב' }],
    ['#/binyan/piel', { page: 'binyan', binyan: 'piel' }],
    ['#/models', { page: 'models' }],
    ['#/models/%D6%BE%D6%B4%D7%99', { page: 'model', model: '־ִי' }],
    ['#/cards', { page: 'cards' }],
    ['#/games', { page: 'games' }],
    ['#/games/meet', { page: 'meet' }],
    ['#/games/he-ru', { page: 'game', game: 'he-ru' }],
    ['#/games/write', { page: 'game', game: 'write' }],
    ['#/games/progress', { page: 'progress' }],
    ['#/menorah', { page: 'menorah' }],
    ['#/menorah/piel', { page: 'menorah', binyan: 'piel' }],
    ['#/settings', { page: 'settings' }],
    ['#/about', { page: 'about' }],
  ])('%s is a route and back', (hash, route) => {
    expect(routeOf(hash)).toEqual(route);
    expect(routeOf(hashOf(route))).toEqual(route);
  });

  it('takes an empty or unknown hash for the dictionary', () => {
    for (const hash of ['', '#', '#/nowhere', '#/cards/1', '#/word/', '#/word/%E0%A4%A', '#/binyan/kal', '#/root/abc', '#/root/כ'])
      expect(routeOf(hash)).toEqual({ page: 'dictionary', query: '', model: '' });
  });

  it('takes an unknown game for the games', () => {
    expect(routeOf('#/games/present-form')).toEqual({ page: 'games' });
  });

  it('takes an unknown model for the models list or no model, an unknown binyan for the menorah', () => {
    expect(routeOf('#/models/abc')).toEqual({ page: 'models' });
    expect(routeOf('#/menorah/kal')).toEqual({ page: 'menorah' });
    expect(routeOf('#/?q=x&model=kal')).toEqual({ page: 'dictionary', query: 'x', model: '' });
  });

  it('reads a model in any normalization, a root in final letters as regular ones', () => {
    expect(routeOf(`#/models/${encodeURIComponent('מִקְטָל'.normalize('NFD'))}`)).toEqual({ page: 'model', model: 'מִקְטָל' });
    expect(routeOf(`#/root/${encodeURIComponent('שלם')}`)).toEqual({ page: 'root', root: 'שלמ' });
  });

  it('keeps the query and the model in the hash and drops empty ones', () => {
    expect(hashOf({ page: 'dictionary', query: '', model: '' })).toBe('#/');
    expect(hashOf({ page: 'dictionary', query: 'ספר', model: '' })).toBe('#/?q=%D7%A1%D7%A4%D7%A8');
    expect(hashOf({ page: 'dictionary', query: '', model: 'paal' })).toBe('#/?model=paal');
  });

  it('gives the five tabs, and none to the settings and the about page', () => {
    expect(tabOf({ page: 'dictionary', query: 'x', model: '' })).toBe('dictionary');
    expect(tabOf({ page: 'word', id: 'ספר' })).toBe('dictionary');
    expect(tabOf({ page: 'root', root: 'ספר' })).toBe('dictionary');
    expect(tabOf({ page: 'cards' })).toBe('cards');
    expect(tabOf({ page: 'games' })).toBe('games');
    expect(tabOf({ page: 'meet' })).toBe('games');
    expect(tabOf({ page: 'game', game: 'ru-he' })).toBe('games');
    expect(tabOf({ page: 'progress' })).toBe('games');
    expect(tabOf({ page: 'menorah' })).toBe('menorah');
    expect(tabOf({ page: 'menorah', binyan: 'hifil' })).toBe('menorah');
    expect(tabOf({ page: 'binyan', binyan: 'paal' })).toBe('menorah');
    expect(tabOf({ page: 'models' })).toBe('models');
    expect(tabOf({ page: 'model', model: '־ִי' })).toBe('models');
    expect(tabOf({ page: 'settings' })).toBeNull();
    expect(tabOf({ page: 'about' })).toBeNull();
  });

  it('tells a game and a meeting, which hide the tabs (plan, section 3)', () => {
    expect(isExercise({ page: 'game', game: 'write' })).toBe(true);
    expect(isExercise({ page: 'meet' })).toBe(true);
    expect(isExercise({ page: 'games' })).toBe(false);
    expect(isExercise({ page: 'progress' })).toBe(false);
  });
});
