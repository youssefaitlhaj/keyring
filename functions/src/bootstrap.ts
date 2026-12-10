import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import { db, caller } from './db';
import { recompute } from './access';
import { fetchRates, saveRates } from './fx';
import { DEFAULT_TYPES } from '@keyring/shared';

/** The name typed at sign-up (sent with the claim) wins over the token, which may not carry it yet. */
const nameOf = (data: unknown, token: Record<string, unknown>) => {
  const n = (data as { name?: unknown })?.name;
  return typeof n === 'string' && n.trim() ? n.trim().slice(0, 100) : (token.name as string | undefined);
};
export const profile = (email: string, name: string | undefined, roles: string[]) => ({
  name: name || email.split('@')[0], email, phone: '', photoPath: null, roles, notif: {}, displayCurrency: 'EUR', status: 'active', createdAt: FieldValue.serverTimestamp(),
});

/** The first person to sign in becomes Owner. Works once: refused when config/app exists. */
export const claimWorkspace = onCall(async req => {
  const uid = await caller(req), email = req.auth!.token.email ?? '';
  const pf = db().collection('portfolios').doc();
  await db().runTransaction(async t => {
    if ((await t.get(db().doc('config/app'))).exists) throw new HttpsError('failed-precondition', 'This workspace already has an owner');
    t.set(db().doc('config/app'), { ownerUids: [uid], createdAt: FieldValue.serverTimestamp() });
    t.set(pf, { name: 'My properties', currency: 'EUR', hasTx: false, propCount: 0, createdAt: FieldValue.serverTimestamp() });
    t.set(db().doc('roles/owner'), { name: 'Owner', levels: { [pf.id]: 3 }, locked: true });
    DEFAULT_TYPES.forEach(([id, name], order) => t.set(db().doc(`types/${id}`), { name, order }));
    t.set(db().doc(`members/${uid}`), profile(email, nameOf(req.data, req.auth!.token), ['owner']));
    t.set(db().doc(`access/${uid}`), { levels: { [pf.id]: 3 }, admin: true, updatedAt: FieldValue.serverTimestamp() });
  });
  try { await saveRates(await fetchRates()); } catch (e) { logger.warn('First exchange rate fetch failed; the daily job will retry', e); }
  return { ok: true };
});

/** Turns invites/{email} into a member. Needs a verified email, so nobody can claim someone else's invite. */
export const claimInvite = onCall(async req => {
  const uid = await caller(req), token = req.auth!.token, email = (token.email ?? '').toLowerCase();
  if ((await db().doc(`members/${uid}`).get()).exists) return { ok: true };
  // Same answer whether the email is unverified or uninvited, so nobody can probe which addresses are invited.
  const refused = new HttpsError('not-found', 'Ask the owner to invite you, then open the link in the invitation email or sign in with Google');
  if (!email || !token.email_verified) throw refused;
  const invite = db().doc(`invites/${email}`);
  const snap = await invite.get();
  if (!snap.exists) throw refused;
  await db().runTransaction(async t => {
    t.set(db().doc(`members/${uid}`), profile(email, nameOf(req.data, token), snap.get('roles') ?? []));
    t.delete(invite);
  });
  await recompute(uid);
  return { ok: true };
});
