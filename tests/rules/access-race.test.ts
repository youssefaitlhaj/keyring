// recompute() against the emulator: overlapping runs must not leave a stale access record behind.
import { it, expect, beforeAll, vi } from 'vitest';
import { WriteBatch } from '@google-cloud/firestore';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { recompute } from '../../functions/src/access';

beforeAll(async () => {
  if (!getApps().length) initializeApp({ projectId: 'demo-race' });
  const db = getFirestore();
  await db.recursiveDelete(db.collection('access'));
  await db.doc('portfolios/a').set({ name: 'A', currency: 'EUR' });
  await db.doc('portfolios/b').set({ name: 'B', currency: 'EUR' });
  await db.doc('members/u').set({ name: 'U', roles: ['acc'] });
  await db.doc('roles/acc').set({ name: 'Accountant', levels: { a: 1, b: 1 } });
});

it('a slow recompute that read before a role change cannot overwrite the newer result', async () => {
  const db = getFirestore();
  await db.doc('roles/acc').update({ 'levels.b': 1 });
  await recompute();
  // The first commit (a batch or a transaction, both end in WriteBatch._commit) is held back 600 ms, like a slow function instance.
  const proto = WriteBatch.prototype as unknown as { _commit: (...a: unknown[]) => Promise<unknown> };
  const real = proto._commit;
  let first = true;
  const spy = vi.spyOn(proto, '_commit').mockImplementation(async function (this: unknown, ...a: unknown[]) {
    if (first) { first = false; await new Promise(r => setTimeout(r, 600)); }
    return real.apply(this, a);
  });
  const slow = recompute(); // reads levels.b = 1
  await new Promise(r => setTimeout(r, 150));
  await db.doc('roles/acc').update({ 'levels.b': 0 }); // the admin hides B
  await recompute(); // what onRoleWritten runs for that change
  await slow;
  spy.mockRestore();
  expect((await db.doc('access/u').get()).get('levels.b')).toBe(0);
});
