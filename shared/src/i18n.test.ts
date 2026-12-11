import { afterEach, expect, it } from 'vitest';
import { setLang, t } from './i18n';
import { fr } from './fr';
import { fdate, fmt, monthEvents, monthTitle, short, status, type Property } from './index';
// @ts-expect-error plain JS helper shared with the codemod
import { keys, parse, sourceFiles, visible } from '../../scripts/i18n-scan.mjs';

afterEach(() => setLang('en'));

it('French formats money and dates', () => {
  setLang('fr');
  expect(fmt(123456, 'EUR')).toBe('1 235 €');
  expect(fdate('2026-12-07')).toBe('7 déc. 2026');
  setLang('en');
  expect(fmt(123456, 'EUR')).toBe('€1,235');
  expect(fdate('2026-12-07')).toBe('7 Dec 2026');
});

it('t fills placeholders and falls back to English', () => {
  setLang('fr');
  expect(t('Settings')).toBe('Réglages');
  expect(t('A sentence nobody translated, {n}', { n: 3 })).toBe('A sentence nobody translated, 3');
  setLang('en');
  expect(t('{n} of {m}', { n: 1, m: 2 })).toBe('1 of 2');
  expect(t('Overview|tab')).toBe('Overview');
  setLang('fr');
  expect(t('Overview|tab')).toBe('Accueil');
});

const files: string[] = sourceFiles('.');

it('every t() text in app and shared has a French entry', () => {
  const missing = files.flatMap(f => keys(parse(f)).filter((k: string) => !(k in fr)).map((k: string) => `${f}: ${k}`));
  expect(missing).toEqual([]);
});

it('no visible text bypasses t()', () => {
  const left = files.flatMap(f => { const sf = parse(f); return visible(sf).map((n: { getStart: () => number; getText: () => string }) => `${f}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${n.getText().trim().slice(0, 60)}`); });
  expect(left).toEqual([]);
});

it('French sentences built around stored values carry no English words', () => {
  setLang('fr');
  const cur = () => 'EUR' as const;
  const let_ = { id: 'p', pf: 'A', code: 'LIS-01', name: 'x', city: 'x', stage: 'ready', letting: 'longterm', rent: 100000, rentDay: 1, leaseEnd: '2027-03-31', price: 1, value: 1, loan: 0, loanPay: 0 } as Property;
  expect(status(let_, [], '2026-12-01', cur)[1]).toBe('Loué à locataire jusqu’en mars 2027');
  const plan = { ...let_, stage: 'plan', letting: 'none', price: 10000000, delivery: '2027-06-01', sched: [{ due: '2027-01-15', label: 'Rest on delivery', amount: 5000000, paidAt: null }] } as Property;
  const evs = monthEvents([plan], [], [], [], 2027, 0, '2026-12-01', cur);
  expect(evs.map(e => e.text)).toEqual(['Solde à la livraison : 50 000 € au promoteur']);
  expect(short(141000000, 'EUR')).toBe('1,41 M €');
});

it('a month used as a page title starts with a capital in French too', () => {
  setLang('fr');
  expect(monthTitle(10, 2026)).toBe('Novembre 2026');
  setLang('en');
  expect(monthTitle(10, 2026)).toBe('November 2026');
});
