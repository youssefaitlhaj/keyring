import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { APP_CATS } from '@keyring/shared';
import { caller, db } from './db';

const ID = /^[\w-]{1,64}$/;

/**
 * Renames a category (name) or removes it (into: the category its transactions move to). Transactions keep the
 * category's name, so they follow in batches; a run that stops half-way is finished by running it again.
 */
export async function runRecategorize(uid: string, id: string, change: { name?: string; into?: string }) {
  const ref = db().doc(`categories/${id}`), cat = await ref.get();
  if (!cat.exists) throw new HttpsError('not-found', 'That category no longer exists');
  const from: string = cat.get('name'), type: string = cat.get('type');
  if (APP_CATS.includes(from)) throw new HttpsError('failed-precondition', 'The app relies on this category, so it stays as it is');
  let to: string;
  if (change.name !== undefined) {
    to = change.name.trim();
    if (!to || to.length > 40) throw new HttpsError('invalid-argument', 'Enter a name of up to 40 characters');
    const same = await db().collection('categories').where('type', '==', type).get();
    if (same.docs.some(d => d.id !== id && String(d.get('name')).toLowerCase() === to.toLowerCase())) throw new HttpsError('already-exists', 'There is already a category with that name');
  } else {
    const into = change.into ? await db().doc(`categories/${change.into}`).get() : null;
    if (!into?.exists || into.id === id || into.get('type') !== type) throw new HttpsError('invalid-argument', 'Pick another category of the same kind');
    to = into.get('name');
  }
  const txs = await db().collection('transactions').where('type', '==', type).where('cat', '==', from).get();
  // lastBy 'category' keeps the activity log to the one line below.
  for (let i = 0; i < txs.size; i += 400) {
    const batch = db().batch();
    for (const d of txs.docs.slice(i, i + 400)) batch.update(d.ref, { cat: to, lastBy: 'category', updatedAt: FieldValue.serverTimestamp() });
    await batch.commit();
  }
  if (change.name !== undefined) await ref.update({ name: to, lastBy: uid, updatedAt: FieldValue.serverTimestamp() });
  else await ref.delete();
  const name = (await db().doc(`members/${uid}`).get()).get('name') ?? 'Someone', n = txs.size;
  const moved = n ? `, moving ${n} transaction${n === 1 ? '' : 's'}` : '';
  await db().collection('activity').add({
    at: FieldValue.serverTimestamp(), uid, name, pf: null, propId: null,
    text: change.name !== undefined ? `Renamed the category ${from} to ${to}${moved}` : `Removed the category ${from}${n ? `${moved} to ${to}` : ''}`,
  });
  return { moved: n };
}

export const recategorize = onCall({ timeoutSeconds: 300 }, async req => {
  const uid = await caller(req, true);
  const { id, name, into } = (req.data ?? {}) as { id?: unknown; name?: unknown; into?: unknown };
  if (typeof id !== 'string' || !ID.test(id)) throw new HttpsError('invalid-argument', 'Pick a category');
  if (typeof name === 'string') return runRecategorize(uid, id, { name });
  if (typeof into === 'string' && ID.test(into)) return runRecategorize(uid, id, { into });
  throw new HttpsError('invalid-argument', 'Give a new name or a category to move its transactions to');
});
