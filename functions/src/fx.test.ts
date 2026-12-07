import { it, expect } from 'vitest';
import { parseRates } from './fx';

it('reads the rate service response', () =>
  expect(parseRates({ result: 'success', time_last_update_unix: 1796601600, rates: { EUR: 1, USD: 1.05, MAD: 10.8 } }))
    .toEqual({ base: 'EUR', date: '2026-12-07', rates: { EUR: 1, USD: 1.05, MAD: 10.8 }, source: 'exchangerate-api.com' }));
it('refuses an error response', () => expect(() => parseRates({ result: 'error' })).toThrow());
it('drops rates that are not positive numbers', () =>
  expect(parseRates({ result: 'success', time_last_update_unix: 1796601600, rates: { EUR: 1, USD: 'x', GBP: 0 } }).rates).toEqual({ EUR: 1 }));
