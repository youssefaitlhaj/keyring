import { afterEach, expect, it } from 'vitest';
import { setLang, t } from './i18n';
import { fr } from './fr';
import { fdate, fmt } from './index';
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
