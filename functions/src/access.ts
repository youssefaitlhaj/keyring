import { FieldValue } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { mergeLevels, isAdmin, type Level, type Role } from '@keyring/shared';
import { db } from './db';

/** Levels on every portfolio (0 where no role grants one) and the admin flag, per member. */
export const computeAccess = (memberRoles: Record<string, string[]>, roles: Record<string, Role>, pfIds: string[]) =>
  Object.fromEntries(Object.entries(memberRoles).map(([uid, r]) => {
    const merged = mergeLevels(r, roles);
    const levels = Object.fromEntries(pfIds.map(pf => [pf, merged[pf] ?? 0])) as Record<string, Level>;
    return [uid, { levels, admin: isAdmin(levels, pfIds) }];
  }));

/** Rewrites access/{uid} for every member, or one. Removes access records of people who are no longer members. */
export const recompute = async (onlyUid?: string) => {
  const [rs, ps, ms, as] = await Promise.all(['roles', 'portfolios', 'members', 'access'].map(c => db().collection(c).get()));
  const roles = Object.fromEntries(rs.docs.map(d => [d.id, { id: d.id, ...d.data() } as Role]));
  const members = Object.fromEntries(ms.docs.filter(d => !onlyUid || d.id === onlyUid).map(d => [d.id, (d.get('roles') as string[]) ?? []]));
  const out = computeAccess(members, roles, ps.docs.map(d => d.id));
  const batch = db().batch();
  for (const [uid, a] of Object.entries(out)) batch.set(db().doc(`access/${uid}`), { ...a, updatedAt: FieldValue.serverTimestamp() });
  for (const d of as.docs) if ((!onlyUid || d.id === onlyUid) && !ms.docs.some(m => m.id === d.id)) batch.delete(d.ref);
  // The rules read this list to refuse removing the last owner.
  const owners = ms.docs.filter(d => ((d.get('roles') as string[]) ?? []).includes('owner')).map(d => d.id);
  if (owners.length) batch.set(db().doc('config/app'), { ownerUids: owners }, { merge: true });
  await batch.commit();
};

export const onRoleWritten = onDocumentWritten('roles/{id}', () => recompute());

export const onMemberWritten = onDocumentWritten('members/{uid}', async e => {
  const before = e.data?.before.get('roles'), after = e.data?.after.get('roles');
  if (e.data?.before.exists && e.data?.after.exists && JSON.stringify(before) === JSON.stringify(after)) return; // profile edit only
  await recompute(e.params.uid);
});

/** A new portfolio is Full for locked (Owner) roles; a deleted one leaves every role. Both change who is admin. */
export const onPortfolioWritten = onDocumentWritten('portfolios/{pf}', async e => {
  const created = !e.data?.before.exists && e.data?.after.exists, deleted = e.data?.before.exists && !e.data?.after.exists;
  if (!created && !deleted) return;
  const roles = await db().collection('roles').get(), batch = db().batch();
  for (const r of roles.docs) {
    if (created && r.get('locked')) batch.update(r.ref, { [`levels.${e.params.pf}`]: 3 });
    if (deleted) batch.update(r.ref, { [`levels.${e.params.pf}`]: FieldValue.delete() });
  }
  await batch.commit();
  await recompute();
});
