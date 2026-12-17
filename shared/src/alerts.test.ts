import { afterEach, expect, it } from 'vitest';
import { alertsFor } from './alerts';
import { setLang } from './i18n';
import type { Booking, Doc, Property, Tx } from './types';

afterEach(() => setLang('en'));
const TODAY = '2026-12-08'; // a Tuesday
const prop = (id: string, pf: string, x: Partial<Property> = {}): Property => ({ id, code: id, pf, name: `Flat ${id}`, city: 'Lisboa', stage: 'ready', letting: 'holiday', price: 1, value: 1, loan: 0, loanPay: 0, ...x });
const props = [
  prop('LIS-01', 'lis'),
  prop('LIS-02', 'lis', { stage: 'plan', letting: 'none', sched: [{ due: '2026-12-13', label: 'Second instalment', amount: 2500000, paidAt: null }] }),
  prop('ALG-01', 'alg'),
];
const bookings: Booking[] = [
  { id: 'b1', pf: 'lis', propId: 'LIS-01', checkIn: '2026-12-09', nights: 3, guest: 'Ana Costa', payout: 1 },
  { id: 'b2', pf: 'alg', propId: 'ALG-01', checkIn: '2026-12-08', nights: 2, guest: 'Hidden Guest', payout: 1 },
];
const docs: Doc[] = [{ id: 'd1', pf: 'alg', propId: 'ALG-01', name: 'Insurance.pdf', cat: 'Insurance', date: '2026-01-01', expires: '2027-01-07' }];
const txs: Tx[] = [];
const all = { checkin: true, rent: true, pay: true, docs: true, week: true };
const base = { props, txs, bookings, docs, visible: ['lis', 'alg'], notif: all, today: TODAY, cur: () => 'EUR' };

it('includes a check-in tomorrow and an instalment due in 5 days', () => {
  const a = alertsFor({ ...base, visible: ['lis'] });
  expect(a.map(x => x.kind)).toEqual(['checkin', 'pay']);
  expect(a[0]).toEqual({ kind: 'checkin', title: 'Ana Costa checks in tomorrow', body: 'LIS-01, 3 nights', link: '/properties/LIS-01' });
  expect(a[1].title).toBe('Second instalment due in 5 days');
  expect(a[1].body).toBe('€25,000 to the developer for LIS-02');
});

it('never includes a hidden or archived portfolio', () => {
  const text = alertsFor({ ...base, visible: ['lis'] }).map(x => x.title + x.body + x.link).join(' ');
  expect(text).not.toMatch(/ALG|Hidden Guest|Insurance/);
  expect(text).toMatch(/LIS-01/);
});

it('respects the switches', () => {
  expect(alertsFor({ ...base, visible: ['lis'], notif: { ...all, checkin: false } }).map(x => x.kind)).toEqual(['pay']);
  expect(alertsFor({ ...base, notif: {} })).toEqual([]);
});

it('includes a document expiring in exactly 30 days, and a check-in today', () => {
  expect(alertsFor({ ...base, visible: ['alg'] }).map(x => x.title)).toEqual(['Hidden Guest checks in today', 'Insurance expires in 30 days']);
});

it('groups more than three', () => {
  const many = [...bookings, { id: 'b3', pf: 'lis', propId: 'LIS-02', checkIn: '2026-12-09', nights: 1, guest: 'Rui', payout: 1 }];
  const a = alertsFor({ ...base, bookings: many });
  expect(a).toEqual([{ kind: 'many', title: '5 things need attention', body: expect.stringContaining('Ana Costa checks in tomorrow'), link: '/' }]);
});

it('sends a summary on Mondays', () => {
  const a = alertsFor({ ...base, visible: ['lis'], notif: { week: true }, today: '2026-12-07' });
  expect(a).toEqual([expect.objectContaining({ kind: 'week', title: 'Your week', link: '/' })]);
});

it('French alerts after setLang("fr")', () => {
  setLang('fr');
  const a = alertsFor({ ...base, visible: ['lis'] });
  expect(a[0].title).toBe('Arrivée de Ana Costa demain');
  expect(a[1].body).toBe('25 000 € au promoteur pour LIS-02');
});

it('words a payment on a delivered property as toward the price, not to a developer', () => {
  const p = prop('LIS-05', 'lis', { sched: [{ due: '2026-12-10', label: 'Rest to pay', amount: 500000, paidAt: null }] });
  expect(alertsFor({ ...base, props: [p] })[0].body).toBe('€5,000 toward the price of LIS-05');
});
