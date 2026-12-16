import { collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { DEFAULT_TYPES, pay, todayISO, type Booking, type Cur, type Doc, type Fx, type Level, type Property, type Tx } from '@keyring/shared';
import { httpsCallable } from 'firebase/functions';
import { sendSignInLinkToEmail } from 'firebase/auth';
import { auth, db, fns } from '../firebase';
import { remove, upload } from './files';

/** Every change says who made it; the rules check lastBy is the signed-in person. */
const stamp = () => ({ lastBy: auth.currentUser!.uid, updatedAt: serverTimestamp() });
/** Firestore refuses undefined values; drop them. */
const clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const newId = (c: string) => doc(collection(db, c)).id;

export async function saveProperty(p: Omit<Property, 'id'> & { id?: string }) {
  const { id, ...data } = p;
  const ref = doc(db, 'properties', id ?? newId('properties'));
  await setDoc(ref, { ...clean(data), ...stamp() });
  return ref.id;
}
export const deleteProperty = (id: string) => deleteDoc(doc(db, 'properties', id));

/** Records a payment toward the property's price; see pay() for how it is spread. */
export const addPayment = (p: Property, amount: number, date: string, cur: Cur) =>
  updateDoc(doc(db, 'properties', p.id), { sched: pay(p, amount, date, cur), ...stamp() });

export async function markPaid(p: Property, index: number) {
  const sched = (p.sched ?? []).map((s, i) => (i === index ? { ...s, paidAt: todayISO() } : s));
  await updateDoc(doc(db, 'properties', p.id), { sched, ...stamp() });
}

/** Uploads a file and records it as a document of the property. */
export async function addDocument(p: Property, f: File, meta: { cat: string; date?: string; expires?: string | null; name?: string }) {
  const id = newId('documents'), path = `docs/${p.pf}/${p.id}/${id}`;
  const { size, contentType } = await upload(path, f);
  const d: Omit<Doc, 'id'> = { pf: p.pf, propId: p.id, name: meta.name ?? f.name, cat: meta.cat, date: meta.date ?? todayISO(), expires: meta.expires ?? null, size, contentType, path };
  await setDoc(doc(db, 'documents', id), { ...d, ...stamp() });
  return id;
}

export async function addTx(p: Property, t: Omit<Tx, 'id' | 'pf' | 'propId'>, receipt?: File) {
  const receiptDocId = receipt ? await addDocument(p, receipt, { cat: t.type === 'in' ? 'Other' : 'Invoice', date: t.date }) : undefined; // i18n-skip: stored
  await setDoc(doc(db, 'transactions', newId('transactions')), { ...clean({ ...t, receiptDocId }), pf: p.pf, propId: p.id, ...stamp() });
}
export const deleteTx = (id: string) => deleteDoc(doc(db, 'transactions', id));

/** A guest stay, with its payout recorded as income on check-out. */
export async function addBooking(p: Property, b: Omit<Booking, 'id' | 'pf' | 'propId'>, payoutDate: string) {
  const batch = writeBatch(db), s = stamp();
  batch.set(doc(db, 'bookings', newId('bookings')), { ...b, pf: p.pf, propId: p.id, ...s });
  // i18n-skip-next: stored category and note
  if (b.payout > 0) batch.set(doc(db, 'transactions', newId('transactions')), { pf: p.pf, propId: p.id, date: payoutDate, type: 'in', cat: 'Booking payouts', amount: b.payout, note: `${b.guest}, ${b.nights} nights`, ...s });
  await batch.commit();
}
export const deleteBooking = (id: string) => deleteDoc(doc(db, 'bookings', id));

/** A new market value, kept as a dated valuation and copied onto the property. */
export async function addValuation(p: Property, v: { value: number; date: string; source?: string }) {
  const batch = writeBatch(db), s = stamp();
  batch.set(doc(collection(db, 'properties', p.id, 'valuations')), { ...clean(v), ...s });
  batch.update(doc(db, 'properties', p.id), { value: v.value, valuedAt: v.date, ...s });
  await batch.commit();
}

/* People, roles and portfolios: the rules allow these only to someone with Full on every portfolio. */
export const setRoleLevel = (roleId: string, name: string, pf: string, level: Level) =>
  updateDoc(doc(db, 'roles', roleId), { name, [`levels.${pf}`]: level, ...stamp() });

/** Records the invite, then emails a sign-in link; the invite becomes a member when they sign in with that email. */
export async function invite(email: string, name: string, roles: string[]) {
  const e = email.trim().toLowerCase();
  await setDoc(doc(db, 'invites', e), { email: e, name, roles, ...stamp() });
  await sendSignInLinkToEmail(auth, e, { url: location.origin + '/', handleCodeInApp: true });
}
export const revokeInvite = (email: string) => deleteDoc(doc(db, 'invites', email));
/** Roles change through a function that refuses to leave the workspace without an Owner. */
export const updateMember = (uid: string, roles: string[]) => httpsCallable(fns, 'setMemberRoles')({ uid, roles });
export const removeMember = (uid: string) => httpsCallable(fns, 'setMemberRoles')({ uid, roles: null });

export async function savePortfolio(p: { id?: string; name: string; currency: string }) {
  if (p.id) return updateDoc(doc(db, 'portfolios', p.id), { name: p.name, currency: p.currency, ...stamp() });
  await setDoc(doc(collection(db, 'portfolios')), { name: p.name, currency: p.currency, hasTx: false, propCount: 0, ...stamp() });
}
export const deletePortfolio = (id: string) => deleteDoc(doc(db, 'portfolios', id));

export const updateDocMeta = (id: string, m: { name: string; cat: string; expires: string | null }) => updateDoc(doc(db, 'documents', id), { ...m, ...stamp() });
/** The file goes first: a record without a file would show a broken preview, a file without a record is only clutter. */
export async function deleteDocs(list: Doc[]) {
  for (const d of list) {
    if (d.path) await remove(d.path);
    await deleteDoc(doc(db, 'documents', d.id));
  }
}

/** Your own member record; the rules allow only these fields. */
export const updateProfile = (p: Partial<{ name: string; phone: string; email: string; displayCurrency: string; notif: Record<string, boolean>; photoPath: string | null; mustChangePassword: false; theme: 'light' | 'dark' | 'system'; lang: 'en' | 'fr' }>) =>
  updateDoc(doc(db, 'members', auth.currentUser!.uid), { ...p, ...stamp() });

/** Fetches today's rates now (admin only); the daily job does the same at 06:00. */
export const refreshRates = () => httpsCallable<void, Fx>(fns, 'refreshRatesNow')();

/** Admin only: a sign-in account with a password, a member at once. */
export const createAccount = (a: { email: string; password: string; name: string; roles: string[]; mustChange: boolean }) => httpsCallable(fns, 'createAccount')(a);

/** Property types: a new one goes to the end of the list. Admins only (rules). */
export const saveType = (t: { id?: string; name: string; order: number }) =>
  t.id ? updateDoc(doc(db, 'types', t.id), { name: t.name, ...stamp() }) : setDoc(doc(collection(db, 'types')), { name: t.name, order: t.order, ...stamp() });
export const deleteType = (id: string) => deleteDoc(doc(db, 'types', id));

/** Archived: read-only and out of every total until restored. Admins only (rules). */
export const archivePortfolio = (id: string, archived: boolean) => updateDoc(doc(db, 'portfolios', id), { archived, ...stamp() });

/** Server-side, since it rewrites records in two portfolios and copies files: see functions/src/move.ts. */
export const moveProperty = async (propId: string, toPf: string) =>
  (await httpsCallable<{ propId: string; toPf: string }, { code: string }>(fns, 'moveProperty')({ propId, toPf })).data;

/** The standard property types, under fixed ids, for a workspace that has none. */
export function seedTypes() {
  const b = writeBatch(db);
  DEFAULT_TYPES.forEach(([id, name], order) => b.set(doc(db, 'types', id), { name, order, ...stamp() }));
  return b.commit();
}
/** Server-side, since it converts the property and every record on it in one transaction: see functions/src/currency.ts. */
export const changeCurrency = async (propId: string, to: string) =>
  (await httpsCallable<{ propId: string; to: string }, { rate: number }>(fns, 'changeCurrency')({ propId, to })).data;
