// runMove() against the emulator: records follow the property and their amounts are converted, or nothing changes.
import { it, expect } from 'vitest';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { runMove } from '../../functions/src/move';

if (!getApps().length) initializeApp({ projectId: 'demo-move', storageBucket: 'demo-move.appspot.com' });
const db = getFirestore();

const setup = async (rates: Record<string, number>) => {
  for (const c of ['transactions', 'bookings', 'documents', 'properties', 'activity']) await db.recursiveDelete(db.collection(c));
  await db.doc('config/fx').set({ base: 'EUR', date: '2026-12-01', rates });
  await db.doc('portfolios/A').set({ name: 'Lisbon', currency: 'EUR', propCount: 1, hasTx: true });
  await db.doc('portfolios/B').set({ name: 'Marrakech', currency: 'MAD', propCount: 0, hasTx: false });
  await db.doc('portfolios/C').set({ name: 'Cascais', currency: 'EUR', propCount: 0, hasTx: false });
  await db.doc('members/u').set({ name: 'Marta', roles: ['owner'] });
  await db.doc('access/u').set({ admin: true, levels: { A: 3, B: 3, C: 3 } });
  await db.doc('properties/P').set({ pf: 'A', code: 'LIS-09', name: 'Flat', city: 'Lisboa', stage: 'ready', letting: 'longterm', price: 100000, value: 100000, loan: 0, loanPay: 0 });
  await db.doc('properties/P/valuations/v1').set({ value: 90000, date: '2026-01-01' });
  await db.doc('transactions/t').set({ pf: 'A', propId: 'P', date: '2026-11-01', type: 'in', cat: 'Rent', amount: 10000 });
  await db.doc('bookings/b').set({ pf: 'A', propId: 'P', checkIn: '2026-11-01', nights: 2, guest: 'Ana', payout: 20000 });
  await getStorage().bucket().file('docs/A/P/d').save(Buffer.from('%PDF-1.4'), { contentType: 'application/pdf' });
  await db.doc('documents/d').set({ pf: 'A', propId: 'P', name: 'Deed.pdf', cat: 'Deed', date: '2026-01-01', path: 'docs/A/P/d' });
};

it('moves records and converts them', async () => {
  await setup({ EUR: 1, MAD: 10.9 });
  const r = await runMove('u', 'P', 'B');
  expect(r).toEqual({ moved: { txs: 1, bookings: 1, docs: 1 }, rate: 10.9, code: 'MAR-01' });
  const get = async (p: string) => (await db.doc(p).get()).data()!;
  expect(await get('transactions/t')).toMatchObject({ pf: 'B', amount: 109000 });
  expect(await get('bookings/b')).toMatchObject({ pf: 'B', payout: 218000 });
  expect(await get('properties/P')).toMatchObject({ pf: 'B', price: 1090000, code: 'MAR-01' });
  expect(await get('properties/P/valuations/v1')).toMatchObject({ value: 981000 });
  expect(await get('documents/d')).toMatchObject({ pf: 'B', path: 'docs/B/P/d' });
  expect(await get('portfolios/B')).toMatchObject({ hasTx: true });
  const [moved] = await getStorage().bucket().file('docs/B/P/d').exists();
  const [old] = await getStorage().bucket().file('docs/A/P/d').exists();
  expect([moved, old]).toEqual([true, false]);
  const log = (await db.collection('activity').get()).docs.map(d => d.data());
  expect(log).toEqual([expect.objectContaining({ uid: 'u', name: 'Marta', pf: 'B', propId: 'P', text: 'Moved LIS-09 from Lisbon to Marrakech, now MAR-01' })]);
});

it('refuses when a rate is missing, changing nothing', async () => {
  await setup({ EUR: 1 });
  await expect(runMove('u', 'P', 'B')).rejects.toThrow('No exchange rate between EUR and MAD yet');
  expect((await db.doc('transactions/t').get()).data()).toMatchObject({ pf: 'A', amount: 10000 });
  expect((await db.doc('properties/P').get()).data()).toMatchObject({ pf: 'A', price: 100000 });
});

it('refuses without Full on both, and into an archived portfolio', async () => {
  await setup({ EUR: 1, MAD: 10.9 });
  await db.doc('access/u').set({ admin: false, levels: { A: 3, B: 2 } });
  await expect(runMove('u', 'P', 'B')).rejects.toThrow('You need Full access on both portfolios');
  await db.doc('access/u').set({ admin: true, levels: { A: 3, B: 3 } });
  await db.doc('portfolios/B').update({ archived: true });
  await expect(runMove('u', 'P', 'B')).rejects.toThrow("Archived portfolios can't take or give properties");
  await expect(runMove('u', 'P', 'A')).rejects.toThrow('It is already in that portfolio');
});

// A run that failed half-way: the transaction and the document record already went to B, the property did not.
const halfMoved = async () => {
  await db.doc('transactions/t').update({ pf: 'B', amount: 109000 });
  await getStorage().bucket().file('docs/B/P/d').save(Buffer.from('%PDF-1.4'), { contentType: 'application/pdf' });
  await db.doc('documents/d').update({ pf: 'B', path: 'docs/B/P/d' });
};

it('a re-run after a half-finished move completes it and leaves no file under the old path', async () => {
  await setup({ EUR: 1, MAD: 10.9 });
  await halfMoved();
  await runMove('u', 'P', 'B');
  expect((await db.doc('transactions/t').get()).data()).toMatchObject({ pf: 'B', amount: 109000 }); // not converted twice
  const [old] = await getStorage().bucket().file('docs/A/P/d').exists();
  expect(old).toBe(false);
});

it('refuses another target while a move is unfinished, changing nothing', async () => {
  await setup({ EUR: 1, MAD: 10.9 });
  await halfMoved();
  await expect(runMove('u', 'P', 'C')).rejects.toThrow('Finish moving it to Marrakech first');
  expect((await db.doc('properties/P').get()).get('pf')).toBe('A');
  expect((await db.doc('transactions/t').get()).data()).toMatchObject({ pf: 'B', amount: 109000 });
});

it('takes the next free code in the new portfolio', async () => {
  await setup({ EUR: 1, MAD: 10.9 });
  await db.doc('properties/Q').set({ pf: 'B', code: 'MAR-03', name: 'Riad', city: 'Marrakech', stage: 'ready', letting: 'none', price: 1, value: 1, loan: 0, loanPay: 0 });
  expect((await runMove('u', 'P', 'B')).code).toBe('MAR-04');
});
