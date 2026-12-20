import { describe, it, expect } from 'vitest';
import { stage, active, paid, owed, nextInst, worth, pay, unpay, repay, io, series, pl, occupancy, grossYield, overdue, status } from './numbers';
import { LIS01, LIS02, LIS03, ALG01, POR01, POR03, ALG03, TXS, BOOKINGS, TODAY, cur } from './fixtures.test-data';
import { txCsv } from './csv';
import type { Property } from './types';

describe('stage and activity', () => {
  it('reads the stage', () => expect(stage(POR01)).toBe('reno'));
  it('treats a vacant delivered property as inactive', () => expect(active(LIS03)).toBe(false));
  it('treats a let delivered property as active', () => expect(active(LIS01)).toBe(true));
  it('treats a property under works as inactive even with a planned use', () => expect(active(POR01)).toBe(false));
});

describe('developer payments', () => {
  it('sums what is still owed', () => expect(owed(ALG03)).toBe(33600000));
  it('sums what is paid', () => expect(paid(POR03)).toBe(14750000));
  it('finds the next unpaid instalment', () => expect(nextInst(ALG03)?.due).toBe('2026-12-20'));
  it('has no next instalment without a schedule', () => expect(nextInst(LIS01)).toBeUndefined());
});

describe('net worth', () => {
  it('is value minus loan', () => expect(worth(LIS01)).toBe(35200000 - 16840000));
  it('also subtracts what is owed to the developer', () => expect(worth(ALG03)).toBe(43600000 - 33600000));
});

describe('cash', () => {
  it('sums a month', () => expect(io(TXS.filter(t => t.propId === 'LIS-01'), '2026-11')).toEqual({ i: 135000, o: 74200, n: 60800 }));
  it('builds 12 months', () => {
    const s = series(TXS, 2026);
    expect(s).toHaveLength(12);
    expect(s[10].m).toBe('2026-11');
  });
  it('profit and loss runs from January to the last full month', () =>
    expect(pl(TXS.filter(t => t.propId === 'LIS-01'), TODAY)).toEqual({ i: 135000, o: 74200, n: 60800 }));
});

describe('occupancy', () => {
  it('is null while not delivered', () => expect(occupancy(POR03, BOOKINGS, '2026-11')).toBeNull());
  it('is null under renovation', () => expect(occupancy(POR01, BOOKINGS, '2026-11')).toBeNull());
  it('counts a long-term let as full', () => expect(occupancy(LIS01, BOOKINGS, '2026-11')).toBe(1));
  it('counts a vacant property as empty from its vacancy date', () => {
    expect(occupancy(LIS03, BOOKINGS, '2026-11')).toBe(0);
    expect(occupancy(LIS03, BOOKINGS, '2026-10')).toBe(1);
  });
  it('counts booked nights inside the month for holiday lets', () =>
    // 4 nights from 3 Nov, plus 3 of the 5 nights from 28 Nov fall in November
    expect(occupancy(ALG01, BOOKINGS, '2026-11')).toBeCloseTo(7 / 30));
});

describe('yield, overdue and status', () => {
  it('has no yield before delivery', () => expect(grossYield(POR03, TXS, TODAY)).toBeNull());
  it('annualises income on value', () => expect(grossYield(LIS01, TXS, TODAY)).toBeCloseTo((135000 * 12 / 11) / 35200000));
  it('flags rent not received after the due day', () => {
    expect(overdue(LIS02, TXS, TODAY)).toBe(true);
    expect(overdue(LIS01, TXS, TODAY)).toBe(false);
  });
  it('is not overdue before the due day', () => expect(overdue(LIS02, TXS, '2026-12-02')).toBe(false));
  it('describes overdue rent', () => expect(status(LIS02, TXS, TODAY, cur)).toEqual(['warn', 'Rent 4 days overdue']));
  it('describes a vacant property', () => expect(status(LIS03, TXS, TODAY, cur)).toEqual(['bad', 'Vacant 36 days']));
  it('describes renovation spend', () => expect(status(POR01, TXS, TODAY, cur)).toEqual(['', 'Works €6,420 of €60k spent']));
});

it('a property with its own currency shows its amounts, and its records, in it', () => {
  const p = { id: 'p', pf: 'a', code: 'MAR-01', name: 'Riad', stage: 'reno', letting: 'holiday', price: 0, value: 0, loan: 0, loanPay: 0, worksBudget: 500000, currency: 'MAD' } as Property;
  expect(status(p, [], '2026-12-12', () => 'EUR')[1]).toContain('MAD');
  expect(txCsv([{ id: 't', pf: 'a', propId: 'p', date: '2026-12-01', type: 'out', cat: 'Repairs', amount: 100 }], { p }, () => 'EUR')).toContain(',"MAD",');
});

describe('a payment toward the price', () => {
  const D = '2026-12-16';
  it('adds a paid line and takes it off what is due, so price paid and left still add up', () => {
    const sched = pay(ALG03, 100000, D), q = { ...ALG03, sched };
    expect(paid(q)).toBe(paid(ALG03) + 100000);
    expect(owed(q)).toBe(owed(ALG03) - 100000);
    expect(sched.find(s => s.label === 'Payment')).toEqual({ due: D, label: 'Payment', amount: 100000, paidAt: D });
  });
  it('drops an instalment it covers in full and carries the rest to the next', () => {
    const first = nextInst(ALG03)!, q = { ...ALG03, sched: pay(ALG03, first.amount + 500, D) };
    expect(q.sched.filter(s => !s.paidAt)).toHaveLength(ALG03.sched!.filter(s => !s.paidAt).length - 1);
    expect(owed(q)).toBe(owed(ALG03) - first.amount - 500);
  });
  it('refuses more than is left to pay', () => expect(() => pay(ALG03, owed(ALG03) + 1, D)).toThrow());
  it('starts a schedule for an off-plan property that has none, the rest due on delivery', () => {
    const p: Property = { ...ALG03, sched: undefined, price: 1000000, delivery: '2027-06-01' };
    expect(pay(p, 300000, D)).toEqual([{ due: D, label: 'Payment', amount: 300000, paidAt: D }, { due: '2027-06-01', label: 'Rest on delivery', amount: 700000, paidAt: null }]);
  });
  it('refuses a delivered property with nothing left to pay', () => expect(() => pay(LIS01, 100, D)).toThrow());
});

describe('changing or deleting a payment toward the price', () => {
  const D = '2026-12-16', withPay = { ...ALG03, sched: pay(ALG03, 100000, D) }, at = withPay.sched.findIndex(s => s.label === 'Payment');
  it('deleting a payment puts its amount back on the next instalment', () => {
    const q = { ...ALG03, sched: unpay(withPay, at) };
    expect(q.sched).toHaveLength(ALG03.sched!.length);
    expect(paid(q)).toBe(paid(ALG03));
    expect(owed(q)).toBe(owed(ALG03));
    expect(nextInst(q)!.amount).toBe(nextInst(ALG03)!.amount);
  });
  it('deleting a milestone marked paid makes it due again', () => {
    const q = { ...ALG03, sched: unpay(ALG03, 0) };
    expect(q.sched[0]).toEqual({ ...ALG03.sched![0], paidAt: null });
    expect(paid(q)).toBe(0);
  });
  it('a payment that cleared everything comes back as the rest due on delivery', () => {
    const p: Property = { ...ALG03, sched: [{ due: D, label: 'Payment', amount: 500, paidAt: D }], price: 500, delivery: '2027-06-01' };
    expect(unpay(p, 0)).toEqual([{ due: '2027-06-01', label: 'Rest on delivery', amount: 500, paidAt: null }]);
  });
  it('a new date alone keeps the amount', () => {
    const q = { ...ALG03, sched: repay(withPay, at, 100000, '2026-12-01') };
    expect(q.sched[at]).toEqual({ due: '2026-12-01', label: 'Payment', amount: 100000, paidAt: '2026-12-01' });
    expect(owed(q)).toBe(owed(withPay));
  });
  it('a new amount keeps price, paid and left adding up', () => {
    const q = { ...ALG03, sched: repay(withPay, at, 250000, D) };
    expect(paid(q)).toBe(paid(ALG03) + 250000);
    expect(paid(q) + owed(q)).toBe(ALG03.price);
  });
  it('refuses an amount above what was left before the payment', () => expect(() => repay(withPay, at, owed(ALG03) + 1, D)).toThrow());
});
