// runCurrency() against the emulator: a property and its records convert together, or nothing changes.
import { it, expect } from 'vitest';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { runCurrency } from '../../functions/src/currency';
import { describeChange } from '../../functions/src/activity';

if (!getApps().length) initializeApp({ projectId: 'demo-currency' });
const db = getFirestore();

const setup = async (rates: Record<string, number>) => {
  for (const c of ['transactions', 'bookings', 'properties', 'activity']) await db.recursiveDelete(db.collection(c));
  await db.doc('config/fx').set({ base: 'EUR', date: '2026-12-01', rates });
  await db.doc('portfolios/A').set({ name: 'Lisbon', currency: 'EUR', propCount: 1, hasTx: true });
  await db.doc('members/u').set({ name: 'Marta', roles: ['owner'] });
  await db.doc('access/u').set({ admin: true, levels: { A: 2 } });
  await db.doc('properties/P').set({ pf: 'A', code: 'LIS-09', name: 'Riad', stage: 'ready', letting: 'holiday', price: 100000, value: 100000, loan: 0, loanPay: 0 });
  await db.doc('properties/P/valuations/v1').set({ value: 90000, date: '2026-01-01' });
  await db.doc('transactions/t').set({ pf: 'A', propId: 'P', date: '2026-11-01', type: 'in', cat: 'Rent', amount: 10000 });
  await db.doc('bookings/b').set({ pf: 'A', propId: 'P', checkIn: '2026-11-01', nights: 2, guest: 'Ana', payout: 20000 });
};
const get = async (p: string) => (await db.doc(p).get()).data()!;

it('converts the property and its records, and logs one line', async () => {
  await setup({ EUR: 1, MAD: 10.9 });
  expect(await runCurrency('u', 'P', 'MAD')).toEqual({ rate: 10.9 });
  expect(await get('properties/P')).toMatchObject({ currency: 'MAD', price: 1090000, value: 1090000, pf: 'A' });
  expect(await get('transactions/t')).toMatchObject({ amount: 109000 });
  expect(await get('bookings/b')).toMatchObject({ payout: 218000 });
  expect(await get('properties/P/valuations/v1')).toMatchObject({ value: 981000 });
  const log = (await db.collection('activity').get()).docs.map(d => d.data().text);
  expect(log).toEqual(['Changed the currency of LIS-09 from EUR to MAD, converting every amount at 1 EUR = 10.9000 MAD']);
  // Back to euros converts again, from the property's own currency
  await runCurrency('u', 'P', 'EUR');
  expect(await get('transactions/t')).toMatchObject({ amount: 10000 });
});

it('refuses without a rate or Edit access, changing nothing', async () => {
  await setup({ EUR: 1 });
  await expect(runCurrency('u', 'P', 'MAD')).rejects.toThrow('No exchange rate between EUR and MAD yet');
  await db.doc('access/u').set({ admin: false, levels: { A: 1 } });
  await expect(runCurrency('u', 'P', 'MAD')).rejects.toThrow('You need Edit access on its portfolio');
  expect(await get('properties/P')).not.toHaveProperty('currency');
  expect(await get('transactions/t')).toMatchObject({ amount: 10000 });
});

it('keeps converted records out of the activity log, but not a later delete', () => {
  const tx = { pf: 'A', propId: 'P', cat: 'Rent', type: 'in', amount: 10000, date: '2026-11-01' };
  expect(describeChange('transactions', tx, { ...tx, amount: 109000, lastBy: 'currency' }, 'MAD')).toBeNull();
  expect(describeChange('transactions', { ...tx, lastBy: 'currency' }, null, 'MAD')).toMatch(/^Deleted rent income/);
});
