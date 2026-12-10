import { it, expect } from 'vitest';
import { convertAmount, convertProperty } from './move';
import type { Property } from './types';

const p: Property = {
  id: 'P', pf: 'a', code: 'P-01', name: 'Flat', city: 'Lisboa', stage: 'plan', letting: 'none',
  price: 30000000, value: 31000000, loan: 1000000, loanPay: 50000, rate: 3.5, rent: 120000, deposit: 240000, worksBudget: 700000,
  fixed: { condo: 5000 }, sched: [{ due: '2027-01-01', label: 'Rest', amount: 1000000, paidAt: null }],
};

it('converts every amount at the rate', () => {
  const q = convertProperty(p, 10.9);
  expect(q.price).toBe(327000000);
  expect(q.sched![0].amount).toBe(10900000);
  expect(q.fixed!.condo).toBe(54500);
  expect(q.value).toBe(337900000);
  expect(q.loanPay).toBe(545000);
  expect(q.rate).toBe(3.5); // interest rate, not money
  expect(q.adr).toBeUndefined();
});

it('rate 1 changes nothing', () => expect(convertProperty(p, 1)).toEqual(p));
it('rounds to whole cents', () => expect(convertAmount(333, 1.5)).toBe(500));
