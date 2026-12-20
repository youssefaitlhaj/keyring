import { FieldValue } from 'firebase-admin/firestore';
import { onDocumentWrittenWithAuthContext } from 'firebase-functions/v2/firestore';
import { fmt, fdate, type Instalment } from '@keyring/shared';
import { db } from './db';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type D = Record<string, any> | null;
const STAGE: Record<string, string> = { ready: 'Delivered', reno: 'Renovating', plan: 'Not delivered' };
const txText = (t: NonNullable<D>, cur: string) => `${String(t.cat).toLowerCase()} ${t.type === 'in' ? 'income' : 'expense'} ${fmt(t.amount, cur)}`;

/** Activity line for a change, in the prototype's wording. Null when the change is not worth logging. */
export const describeChange = (coll: string, b: D, a: D, cur: string): string | null => {
  if ((a ?? b)?.lastBy === 'seed') return null; // sample data; rules stop real users writing this value
  if (a && b && 'pf' in b && a.pf !== b.pf) return null; // a move: moveProperty writes one line for the whole of it
  if (a?.lastBy === 'currency') return null; // a currency change: changeCurrency writes one line for the whole of it
  if (a?.lastBy === 'category') return null; // a category renamed or removed: recategorize writes one line for the whole of it
  switch (coll) {
    case 'transactions':
      return !b ? `Added ${txText(a!, cur)}` : !a ? `Deleted ${txText(b, cur)} of ${fdate(b.date)}` : `Edited ${txText(a, cur)}`;
    case 'documents':
      return !b ? `Uploaded ${a!.name}` : !a ? `Deleted ${b.name}` : b.name !== a.name ? `Renamed ${b.name} to ${a.name}` : `Edited details of ${a.name}`;
    case 'properties': {
      if (!b) return `Added property ${a!.code}`;
      if (!a) return `Deleted property ${b.code}`;
      if (b.value !== a.value) return `Updated value from ${fmt(b.value, cur)} to ${fmt(a.value, cur)}`;
      const newlyPaid = (a.sched as Instalment[] | undefined)?.find((s, i) => s.paidAt && !b.sched?.[i]?.paidAt);
      if (newlyPaid) return newlyPaid.label === 'Payment' ? `Paid ${fmt(newlyPaid.amount, cur)} toward the price` : `Marked ${newlyPaid.label} paid`;
      // A payment changed or deleted on the Money tab
      const paidOf = (x?: Instalment[]) => (x ?? []).filter(s => s.paidAt).reduce((n, s) => n + s.amount, 0), pb = paidOf(b.sched), pa = paidOf(a.sched);
      if (pb !== pa) return `Changed what is paid toward the price from ${fmt(pb, cur)} to ${fmt(pa, cur)}`;
      if (JSON.stringify((b.sched ?? []).map((s: Instalment) => s.paidAt)) !== JSON.stringify((a.sched ?? []).map((s: Instalment) => s.paidAt))) return 'Changed the date of a payment toward the price';
      if (b.stage !== a.stage) return `Moved to ${STAGE[a.stage] ?? a.stage}`;
      return 'Edited property details';
    }
    case 'members':
      return !b ? `Added ${a!.name}` : !a ? `Removed ${b.name}` : JSON.stringify(b.roles) !== JSON.stringify(a.roles) ? `Changed the roles of ${a.name}` : null;
    case 'roles':
      return !b ? `Created role ${a!.name}` : !a ? `Deleted role ${b.name}` : `Changed what ${a.name} can see and do`;
    case 'portfolios':
      return !b ? `Created portfolio ${a!.name}` : !a ? `Deleted portfolio ${b.name}` : b.name !== a.name || b.currency !== a.currency ? `Edited portfolio ${a.name}` : null;
  }
  return null;
};

const log = (coll: string) => onDocumentWrittenWithAuthContext(`${coll}/{id}`, async e => {
  const b = e.data?.before.exists ? e.data.before.data()! : null, a = e.data?.after.exists ? e.data.after.data()! : null;
  const d = a ?? b!, pf = ['members', 'roles'].includes(coll) ? null : coll === 'portfolios' ? e.params.id : d.pf ?? null;
  // A property's amounts, and its records', are in its own currency when it has one.
  const own = coll === 'properties' ? d.currency : d.propId ? (await db().doc(`properties/${d.propId}`).get()).get('currency') : undefined;
  const cur = own ?? (pf ? ((await db().doc(`portfolios/${pf}`).get()).get('currency') ?? b?.currency ?? 'EUR') : 'EUR');
  const text = describeChange(coll, b, a, cur);
  if (!text) return;
  // lastBy is forced to the writer by the rules; deletes carry no document, so use the event's principal unless a function did it.
  const uid = a?.lastBy ?? (['service_account', 'system'].includes(e.authType) ? null : e.authId ?? null);
  const name = uid ? (await db().doc(`members/${uid}`).get()).get('name') ?? 'Someone' : 'System';
  await db().collection('activity').add({ at: FieldValue.serverTimestamp(), uid, name, pf, propId: coll === 'properties' ? e.params.id : d.propId ?? null, text });
});

export const logProperties = log('properties');
export const logTransactions = log('transactions');
export const logDocuments = log('documents');
export const logMembers = log('members');
export const logRoles = log('roles');
export const logPortfolios = log('portfolios');
