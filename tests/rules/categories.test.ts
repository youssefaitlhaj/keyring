// runRecategorize() against the emulator: transactions follow a category renamed or removed, with one activity line.
import { it, expect, beforeEach } from 'vitest';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { runRecategorize } from '../../functions/src/categories';
import { describeChange } from '../../functions/src/activity';

if (!getApps().length) initializeApp({ projectId: 'demo-categories' });
const db = getFirestore();
const get = async (p: string) => (await db.doc(p).get()).data();
const log = async () => (await db.collection('activity').get()).docs.map(d => d.data().text);

beforeEach(async () => {
  for (const c of ['transactions', 'categories', 'activity']) await db.recursiveDelete(db.collection(c));
  await db.doc('members/u').set({ name: 'Marta' });
  await db.doc('categories/out-repairs').set({ name: 'Repairs', type: 'out' });
  await db.doc('categories/out-other-expense').set({ name: 'Other expense', type: 'out' });
  await db.doc('categories/in-other-income').set({ name: 'Other income', type: 'in' });
  await db.doc('categories/in-rent').set({ name: 'Rent', type: 'in' });
  await db.doc('transactions/a').set({ pf: 'A', propId: 'P', date: '2026-11-01', type: 'out', cat: 'Repairs', amount: 100 });
  await db.doc('transactions/b').set({ pf: 'B', propId: 'Q', date: '2026-11-02', type: 'out', cat: 'Repairs', amount: 200 });
  await db.doc('transactions/c').set({ pf: 'A', propId: 'P', date: '2026-11-03', type: 'in', cat: 'Repairs', amount: 300 }); // an income that happens to share the name
});

it('renaming moves every transaction of that kind, in every portfolio, and logs one line', async () => {
  expect(await runRecategorize('u', 'out-repairs', { name: 'Maintenance' })).toEqual({ moved: 2 });
  expect((await get('transactions/a'))?.cat).toBe('Maintenance');
  expect((await get('transactions/b'))?.cat).toBe('Maintenance');
  expect((await get('transactions/c'))?.cat).toBe('Repairs');
  expect((await get('categories/out-repairs'))?.name).toBe('Maintenance');
  expect(await log()).toEqual(['Renamed the category Repairs to Maintenance, moving 2 transactions']);
});

it('removing moves its transactions to the one picked, then it goes', async () => {
  await runRecategorize('u', 'out-repairs', { into: 'out-other-expense' });
  expect((await get('transactions/a'))?.cat).toBe('Other expense');
  expect(await get('categories/out-repairs')).toBeUndefined();
  expect(await log()).toEqual(['Removed the category Repairs, moving 2 transactions to Other expense']);
});

it('refuses a name already taken, a category of the other kind, and the ones the app relies on', async () => {
  await expect(runRecategorize('u', 'out-repairs', { name: 'other EXPENSE' })).rejects.toThrow('There is already a category with that name');
  await expect(runRecategorize('u', 'out-repairs', { into: 'in-other-income' })).rejects.toThrow('Pick another category of the same kind');
  await expect(runRecategorize('u', 'in-rent', { name: 'Rents' })).rejects.toThrow('The app relies on this category');
  expect((await get('transactions/a'))?.cat).toBe('Repairs');
  expect(await log()).toEqual([]);
});

it('keeps moved transactions out of the activity log', () => {
  const tx = { pf: 'A', propId: 'P', cat: 'Repairs', type: 'out', amount: 100, date: '2026-11-01' };
  expect(describeChange('transactions', tx, { ...tx, cat: 'Maintenance', lastBy: 'category' }, 'EUR')).toBeNull();
});
