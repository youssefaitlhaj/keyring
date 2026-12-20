import { it, expect } from 'vitest';
import { describeChange } from './activity';

const tx = { pf: 'por', propId: 'POR-01', date: '2026-11-28', type: 'out', cat: 'Renovation', amount: 642000 };
it('words a new expense like the prototype', () => expect(describeChange('transactions', null, tx, 'EUR')).toBe('Added renovation expense €6,420'));
it('words a deleted income', () =>
  expect(describeChange('transactions', { ...tx, type: 'in', cat: 'Rent', amount: 135000, date: '2026-12-03' }, null, 'EUR')).toBe('Deleted rent income €1,350 of 3 Dec 2026'));
it('words an upload and a rename', () => {
  expect(describeChange('documents', null, { name: 'Cleaning invoice November.pdf' }, 'EUR')).toBe('Uploaded Cleaning invoice November.pdf');
  expect(describeChange('documents', { name: 'a.pdf' }, { name: 'b.pdf' }, 'EUR')).toBe('Renamed a.pdf to b.pdf');
});
it('words a value update and an instalment paid', () => {
  expect(describeChange('properties', { code: 'LIS-03', value: 23800000 }, { code: 'LIS-03', value: 25000000 }, 'EUR')).toBe('Updated value from €238,000 to €250,000');
  const s = [{ due: '2026-12-20', label: 'Structure complete, 15%', amount: 6300000, paidAt: null }];
  expect(describeChange('properties', { code: 'ALG-03', sched: s }, { code: 'ALG-03', sched: [{ ...s[0], paidAt: '2026-12-07' }] }, 'EUR')).toBe('Marked Structure complete, 15% paid');
  const pd = [{ due: '2026-12-16', label: 'Payment', amount: 500000, paidAt: '2026-12-16' }, { ...s[0], amount: 5800000 }];
  expect(describeChange('properties', { code: 'ALG-03', sched: s }, { code: 'ALG-03', sched: pd }, 'EUR')).toBe('Paid €5,000 toward the price');
});
it('says when a payment toward the price is changed or deleted', () => {
  const s = [{ due: '2026-12-16', label: 'Payment', amount: 500000, paidAt: '2026-12-16' }, { due: '2026-12-20', label: 'Structure complete, 15%', amount: 5800000, paidAt: null }];
  expect(describeChange('properties', { code: 'ALG-03', sched: s }, { code: 'ALG-03', sched: [{ ...s[1], amount: 6300000 }] }, 'EUR')).toBe('Changed what is paid toward the price from €5,000 to €0');
  expect(describeChange('properties', { code: 'ALG-03', sched: s }, { code: 'ALG-03', sched: [{ ...s[0], due: '2026-12-15', paidAt: '2026-12-15' }, s[1]] }, 'EUR')).toBe('Changed the date of a payment toward the price');
});
it('ignores a person editing their own profile', () =>
  expect(describeChange('members', { name: 'A', roles: ['x'] }, { name: 'B', roles: ['x'] }, 'EUR')).toBeNull());
it('skips records written by the seed script', () =>
  expect(describeChange('transactions', null, { ...tx, lastBy: 'seed' }, 'EUR')).toBeNull());
it('leaves a move to the line moveProperty writes', () => {
  expect(describeChange('properties', { code: 'LIS-02', pf: 'lis', value: 1 }, { code: 'LIS-02', pf: 'mar', value: 11 }, 'MAD')).toBeNull();
  expect(describeChange('transactions', { ...tx }, { ...tx, pf: 'mar', amount: 9 }, 'MAD')).toBeNull();
});
