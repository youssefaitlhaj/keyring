import { getAuth } from 'firebase-admin/auth';
import { FieldPath } from 'firebase-admin/firestore';
import { recompute } from './access';
import { profile } from './bootstrap';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { db, caller } from './db';

/** True when the change would leave the workspace without an Owner. newRoles null means removing the person. */
export const leavesNoOwner = (ownerUids: string[], uid: string, newRoles: string[] | null) =>
  ownerUids.includes(uid) && !(newRoles ?? []).includes('owner') && ownerUids.length === 1;

/** Changes a person's roles, or removes them (roles null). Counts owners inside the transaction, so two admins can't remove the last two owners at once. */
export const setMemberRoles = onCall<{ uid?: string; roles?: string[] | null }>(async req => {
  await caller(req, true);
  const { uid, roles } = req.data ?? {};
  if (typeof uid !== 'string' || !(roles === null || (Array.isArray(roles) && roles.every(r => typeof r === 'string') && roles.length <= 20)))
    throw new HttpsError('invalid-argument', 'Give a person and a list of roles');
  await db().runTransaction(async t => {
    const member = db().doc(`members/${uid}`);
    if (!(await t.get(member)).exists) throw new HttpsError('not-found', 'That person is no longer a member');
    if (roles) {
      const known = await t.get(db().collection('roles').where(FieldPath.documentId(), 'in', roles.length ? roles : ['-']));
      if (known.size !== roles.length) throw new HttpsError('invalid-argument', 'One of those roles no longer exists');
    }
    const owners = (await t.get(db().collection('members').where('roles', 'array-contains', 'owner'))).docs.map(d => d.id);
    if (leavesNoOwner(owners, uid, roles)) throw new HttpsError('failed-precondition', 'At least one person must keep the Owner role');
    if (roles) t.update(member, { roles });
    else t.delete(member);
  });
  return { ok: true };
});

type NewAccount = { email?: unknown; password?: unknown; name?: unknown; roles?: unknown; mustChange?: unknown };

/** An admin creates a sign-in account with a password and makes it a member straight away, optionally asking for a new password at first sign-in. */
export const createAccount = onCall<NewAccount>(async req => {
  const by = await caller(req, true);
  const { email, password, name, roles, mustChange } = req.data ?? {};
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new HttpsError('invalid-argument', 'Enter a valid email');
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) throw new HttpsError('invalid-argument', 'Use at least 10 characters for the password');
  if (typeof name !== 'string' || !name.trim() || name.length > 100) throw new HttpsError('invalid-argument', 'Enter a name');
  if (!Array.isArray(roles) || !roles.length || roles.length > 20 || !roles.every(r => typeof r === 'string')) throw new HttpsError('invalid-argument', 'Tick at least one role');
  const known = await db().collection('roles').where(FieldPath.documentId(), 'in', roles).get();
  if (known.size !== roles.length) throw new HttpsError('invalid-argument', 'One of those roles no longer exists');
  const address = email.toLowerCase();
  const user = await getAuth().createUser({ email: address, password, displayName: name.trim() }).catch(e => {
    if (e?.code === 'auth/email-already-exists') throw new HttpsError('already-exists', 'An account with that email already exists. Invite it instead, so they keep their own password');
    throw e;
  });
  const batch = db().batch();
  batch.set(db().doc(`members/${user.uid}`), { ...profile(address, name.trim(), roles), mustChangePassword: mustChange === true, lastBy: by });
  batch.delete(db().doc(`invites/${address}`)); // an earlier invite to the same address is now done
  await batch.commit();
  await recompute(user.uid); // so their access is ready the moment they first sign in
  return { uid: user.uid };
});
