import { collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { todayISO, type Booking, type Doc, type Property, type Tx } from '@keyring/shared';
import { auth, db } from '../firebase';
import { upload } from './files';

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
  const receiptDocId = receipt ? await addDocument(p, receipt, { cat: t.type === 'in' ? 'Other' : 'Invoice', date: t.date }) : undefined;
  await setDoc(doc(db, 'transactions', newId('transactions')), { ...clean({ ...t, receiptDocId }), pf: p.pf, propId: p.id, ...stamp() });
}
export const deleteTx = (id: string) => deleteDoc(doc(db, 'transactions', id));

/** A guest stay, with its payout recorded as income on check-out. */
export async function addBooking(p: Property, b: Omit<Booking, 'id' | 'pf' | 'propId'>, payoutDate: string) {
  const batch = writeBatch(db), s = stamp();
  batch.set(doc(db, 'bookings', newId('bookings')), { ...b, pf: p.pf, propId: p.id, ...s });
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
