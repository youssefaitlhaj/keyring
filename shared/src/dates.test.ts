import { it, expect } from 'vitest';
import { days, fdate, fmon, addMonths } from './dates';

it('counts days between ISO dates', () => expect(days('2026-12-03', '2026-12-07')).toBe(4));
it('counts across a DST change exactly', () => expect(days('2026-03-28', '2026-03-30')).toBe(2));
it('formats a date in en-GB', () => expect(fdate('2026-12-07')).toBe('7 Dec 2026'));
it('formats an empty date as empty', () => expect(fdate('')).toBe(''));
it('formats a month', () => expect(fmon('2026-12')).toBe('Dec 2026'));
it('adds months across a year end', () => expect(addMonths('2026-11', 3)).toBe('2027-02'));
