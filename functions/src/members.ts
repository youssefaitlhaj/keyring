import { FieldPath } from 'firebase-admin/firestore';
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
