import { FieldValue, type DocumentReference } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { convert, convertAmount, convertProperty, prefixOf, type Fx, type Property } from '@keyring/shared';
import { caller, db } from './db';

const ID = /^[\w-]{1,64}$/; // ids end up in document and file paths

/**
 * Moves a property and everything recorded on it to another portfolio, converting amounts at today's stored rate.
 * Files are copied first and the property is written last, so a failed run leaves the property where it was and a
 * second run (which reads records by the old portfolio) finishes the job.
 */
export async function runMove(uid: string, propId: string, toPf: string) {
  const pRef = db().doc(`properties/${propId}`);
  const [pSnap, access, fxSnap] = await Promise.all([pRef.get(), db().doc(`access/${uid}`).get(), db().doc('config/fx').get()]);
  if (!pSnap.exists) throw new HttpsError('not-found', 'That property no longer exists');
  const p = pSnap.data() as Property, from = p.pf;
  if (from === toPf) throw new HttpsError('invalid-argument', 'It is already in that portfolio');
  const levels = access.get('levels') ?? {};
  if ((levels[from] ?? 0) < 3 || (levels[toPf] ?? 0) < 3) throw new HttpsError('permission-denied', 'You need Full access on both portfolios');
  const [a, b] = await Promise.all([db().doc(`portfolios/${from}`).get(), db().doc(`portfolios/${toPf}`).get()]);
  if (!b.exists) throw new HttpsError('not-found', 'That portfolio no longer exists');
  if (a.get('archived') || b.get('archived')) throw new HttpsError('failed-precondition', "Archived portfolios can't take or give properties");
  // A property with its own currency keeps it, so nothing converts; otherwise amounts follow the portfolio's currency.
  const ca = p.currency ?? a.get('currency') ?? 'EUR', cb = p.currency ?? b.get('currency') ?? 'EUR';
  const rate = convert(1, ca, cb, (fxSnap.data() as Fx | undefined) ?? null);
  if (!rate) throw new HttpsError('failed-precondition', `No exchange rate between ${ca} and ${cb} yet`);

  const q = (c: string) => db().collection(c).where('propId', '==', propId).get();
  const [allTx, allBk, allDocs, vals] = await Promise.all([q('transactions'), q('bookings'), q('documents'), pRef.collection('valuations').get()]);
  // A run that failed half-way left some records in another portfolio. Only the same target may finish it: their
  // amounts are already in that currency, so converting them again for a third portfolio would be wrong.
  const elsewhere = [...allTx.docs, ...allBk.docs, ...allDocs.docs].map(d => d.get('pf')).concat(vals.docs.map(d => d.get('pf')).filter(Boolean)).find(x => x !== from && x !== toPf);
  if (elsewhere) throw new HttpsError('failed-precondition', `Finish moving it to ${(await db().doc(`portfolios/${elsewhere}`).get()).get('name') ?? elsewhere} first`);
  const mine = (s: typeof allTx) => ({ docs: s.docs.filter(d => d.get('pf') === from), get size() { return this.docs.length; }, get empty() { return !this.docs.length; } });
  const [txs, bookings, docs] = [mine(allTx), mine(allBk), mine(allDocs)];
  // The code follows the new portfolio, numbered after every property there (including ones the mover can't see).
  const pre = prefixOf(b.get('name') ?? ''), taken = await db().collection('properties').where('code', '>=', `${pre}-`).where('code', '<', `${pre}.`).get();
  const code = `${pre}-${String(Math.max(0, ...taken.docs.map(d => parseInt(String(d.get('code')).slice(pre.length + 1)) || 0)) + 1).padStart(2, '0')}`;
  const bucket = getStorage().bucket(), to = (id: string) => `docs/${toPf}/${propId}/${id}`;
  const files = docs.docs.filter(d => d.get('path')).map(d => [d.get('path') as string, to(d.id)]);
  // 1. Copies first, so no record ever points at a file that isn't there. A record whose file is already gone keeps moving.
  for (const [o, n] of files) await bucket.file(o).copy(bucket.file(n)).catch(e => { if (e?.code !== 404) throw e; });
  // 2. The records. Valuations carry no portfolio, so each is marked with the one it was converted for.
  const writes: [DocumentReference, Record<string, unknown>][] = [
    ...txs.docs.map(d => [d.ref, { pf: toPf, amount: convertAmount(d.get('amount'), rate) }] as [DocumentReference, Record<string, unknown>]),
    ...bookings.docs.map(d => [d.ref, { pf: toPf, payout: convertAmount(d.get('payout'), rate) }] as [DocumentReference, Record<string, unknown>]),
    ...docs.docs.map(d => [d.ref, d.get('path') ? { pf: toPf, path: to(d.id) } : { pf: toPf }] as [DocumentReference, Record<string, unknown>]),
    ...vals.docs.filter(d => d.get('pf') !== toPf).map(d => [d.ref, { pf: toPf, value: convertAmount(d.get('value'), rate) }] as [DocumentReference, Record<string, unknown>]),
  ];
  for (let i = 0; i < writes.length; i += 400) {
    const batch = db().batch();
    for (const [ref, v] of writes.slice(i, i + 400)) batch.update(ref, v);
    await batch.commit();
  }
  // 3. The property itself, last.
  await pRef.set({ ...convertProperty(p, rate), pf: toPf, code, lastBy: uid, updatedAt: FieldValue.serverTimestamp() });
  // 4. Money is now recorded in the target's currency, so it locks.
  if (!txs.empty && !b.get('hasTx')) await b.ref.update({ hasTx: true });
  // 5. Everything under the old path, including files a half-finished earlier run copied but never removed.
  // onPropertyWritten does the same on the portfolio change, as a second chance if this fails.
  await bucket.deleteFiles({ prefix: `docs/${from}/${propId}/` });
  const name = (await db().doc(`members/${uid}`).get()).get('name') ?? 'Someone';
  await db().collection('activity').add({ at: FieldValue.serverTimestamp(), uid, name, pf: toPf, propId, text: `Moved ${p.code} from ${a.get('name')} to ${b.get('name')}, now ${code}` });
  return { moved: { txs: txs.size, bookings: bookings.size, docs: docs.size }, rate, code };
}

export const moveProperty = onCall({ timeoutSeconds: 300 }, async req => {
  const uid = await caller(req);
  const { propId, toPf } = (req.data ?? {}) as { propId?: unknown; toPf?: unknown };
  if (typeof propId !== 'string' || typeof toPf !== 'string' || !ID.test(propId) || !ID.test(toPf)) throw new HttpsError('invalid-argument', 'Pick a portfolio');
  return runMove(uid, propId, toPf);
});
