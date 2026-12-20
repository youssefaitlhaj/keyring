import { afterEach, expect, it } from 'vitest';
import { nationalityName, nationalityOptions, setLang } from './index';

afterEach(() => setLang('en'));

it('offers the list plus nationalities already typed on tenants, once each', () => {
  const o = nationalityOptions(['Moroccan', 'Kazakhstani', 'Kazakhstani', undefined]);
  expect(o.filter(x => x.v === 'Kazakhstani')).toHaveLength(1);
  expect(o.filter(x => x.v === 'Moroccan')).toHaveLength(1);
});

it('shows French names, sorted in French, and keeps a typed one as it was typed', () => {
  setLang('fr');
  expect(nationalityName('Moroccan')).toBe('Marocaine');
  expect(nationalityName('Kazakhstani')).toBe('Kazakhstani');
  const l = nationalityOptions([]).map(x => x.l);
  expect(l.indexOf('Égyptienne')).toBeLessThan(l.indexOf('Espagnole')); // É sorts as E
});
