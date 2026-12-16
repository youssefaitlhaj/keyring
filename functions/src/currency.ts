import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { convert, convertAmount, convertProperty, type Fx, type Property } from '@keyring/shared';
import { caller, db } from './db';

const ID = /^[\w-]{1,64}$/, CUR = /^[A-Z]{3}$/;

/**
 * Gives a property another currency, converting its amounts and every record on it (money, stays, valuations)
 * at today's stored rate. One transaction, so it all converts or nothing does, and a retry never converts twice.
 */
export async function runCurrency(uid: string, propId: string, to: string) {
  const pRef = db().doc(`properties/${propId}`);
  return db().runTransaction(async t => {
    const [pSnap, access, fxSnap] = await Promise.all([t.get(pRef), t.get(db().doc(`access/${uid}`)), t.get(db().doc('config/fx'))]);
    if (!pSnap.exists) throw new HttpsError('not-found', 'That property no longer exists');
    const p = pSnap.data() as Property, pf = await t.get(db().doc(`portfolios/${p.pf}`));
    if ((access.get('levels')?.[p.pf] ?? 0) < 2) throw new HttpsError('permission-denied', 'You need Edit access on its portfolio');
    if (pf.get('archived')) throw new HttpsError('failed-precondition', 'Its portfolio is archived');
    const from: string = p.currency ?? pf.get('currency') ?? 'EUR';
    if (from === to) return { rate: 1 };
    const rate = convert(1, from, to, (fxSnap.data() as Fx | undefined) ?? null);
    if (!rate) throw new HttpsError('failed-precondition', `No exchange rate between ${from} and ${to} yet`);
    const q = (c: string) => t.get(db().collection(c).where('propId', '==', propId));
    const [txs, bookings, vals] = await Promise.all([q('transactions'), q('bookings'), t.get(pRef.collection('valuations'))]);
    const name = (await t.get(db().doc(`members/${uid}`))).get('name') ?? 'Someone';
    // shortcut: one transaction holds 500 writes; batch it like runMove if a property ever has more records
    if (txs.size + bookings.size + vals.size > 490) throw new HttpsError('failed-precondition', 'This property has too many records to convert at once');
    // lastBy 'currency' keeps the activity log to the one line below. A transaction amount stays above zero, as the rules ask.
    for (const d of txs.docs) t.update(d.ref, { amount: Math.max(1, convertAmount(d.get('amount'), rate)), lastBy: 'currency' });
    for (const d of bookings.docs) t.update(d.ref, { payout: convertAmount(d.get('payout'), rate) });
    for (const d of vals.docs) t.update(d.ref, { value: convertAmount(d.get('value'), rate) });
    t.set(pRef, { ...convertProperty(p, rate), currency: to, lastBy: 'currency', updatedAt: FieldValue.serverTimestamp() });
    t.create(db().collection('activity').doc(), {
      at: FieldValue.serverTimestamp(), uid, name, pf: p.pf, propId,
      text: `Changed the currency of ${p.code} from ${from} to ${to}, converting every amount at 1 ${from} = ${rate.toFixed(4)} ${to}`,
    });
    return { rate };
  });
}

export const changeCurrency = onCall(async req => {
  const uid = await caller(req);
  const { propId, to } = (req.data ?? {}) as { propId?: unknown; to?: unknown };
  if (typeof propId !== 'string' || !ID.test(propId) || typeof to !== 'string' || !CUR.test(to)) throw new HttpsError('invalid-argument', 'Pick a currency');
  return runCurrency(uid, propId, to);
});
