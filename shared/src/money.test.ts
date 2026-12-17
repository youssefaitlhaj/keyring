import { describe, it, expect } from 'vitest';
import { fmt, signed, short, convert, sumConverted, cents } from './money';
import type { Fx } from './types';

const fx: Fx = { base: 'EUR', date: '2026-12-07', rates: { EUR: 1, USD: 1.05 } };

describe('fmt', () => {
  it('formats whole euros with grouping', () => expect(fmt(135000, 'EUR')).toBe('€1,350'));
  it('uses a real minus sign for negatives', () => expect(fmt(-10700, 'EUR')).toBe('−€107'));
  it('names currencies without a symbol', () => expect(fmt(1000000, 'MAD')).toContain('MAD'));
  it('rounds cents to whole units', () => expect(fmt(135049, 'EUR')).toBe('€1,350'));
});

describe('signed and short', () => {
  it('adds a plus to gains only', () => {
    expect(signed(5000, 'EUR')).toBe('+€50');
    expect(signed(0, 'EUR')).toBe('€0');
  });
  it('shortens millions and thousands like the prototype', () => {
    expect(short(141000000, 'EUR')).toBe('€1.41M');
    expect(short(23800000, 'EUR')).toBe('€238k');
    expect(short(-23800000, 'USD')).toBe('−US$238k');
    expect(short(900000, 'EUR')).toBe('€9,000');
  });
});

describe('convert', () => {
  it('converts from the base', () => expect(convert(10000, 'EUR', 'USD', fx)).toBe(10500));
  it('converts to the base', () => expect(convert(10500, 'USD', 'EUR', fx)).toBe(10000));
  it('returns null for a missing rate', () => expect(convert(1, 'EUR', 'XYZ', fx)).toBeNull());
  it('returns the amount unchanged for the same currency, even without rates', () =>
    expect(convert(5, 'EUR', 'EUR', null)).toBe(5));
  it('returns null when rates are not loaded', () => expect(convert(5, 'EUR', 'USD', null)).toBeNull());
});

describe('sumConverted', () => {
  it('leaves out currencies with no rate and names them', () =>
    expect(sumConverted([{ cents: 100, cur: 'EUR' }, { cents: 100, cur: 'GBP' }], 'EUR', fx))
      .toEqual({ cents: 100, missing: ['GBP'], noRates: false }));
  it('flags missing rates when several currencies are involved', () =>
    expect(sumConverted([{ cents: 100, cur: 'EUR' }, { cents: 100, cur: 'USD' }], 'EUR', null).noRates).toBe(true));
  it('adds a single currency without rates', () =>
    expect(sumConverted([{ cents: 100, cur: 'EUR' }, { cents: 50, cur: 'EUR' }], 'EUR', null))
      .toEqual({ cents: 150, missing: [], noRates: false }));
});

describe('reading a typed amount into cents', () => {
  it.each([
    ['60000', 6000000], ['60 000', 6000000], ['60,000', 6000000], ['60.000', 6000000], ['1,234,567.89', 123456789], ['1.234.567,89', 123456789],
    ['12.5', 1250], ['12,5', 1250], ['12,50', 1250], ['0', 0], ['', 0], ["60'000", 6000000],
  ])('%s is %i cents', (s, c) => expect(cents(s)).toBe(c));
  it('takes three digits after one mark as thousands', () => expect(cents('12.505')).toBe(1250500));
  it.each(['abc', '12.345.6', '1,2,3', '-5', '1.234,5,6'])('%s is not an amount', s => expect(cents(s)).toBeNaN());
});
