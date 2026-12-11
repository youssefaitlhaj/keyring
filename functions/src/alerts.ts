import { getMessaging } from 'firebase-admin/messaging';
import type { QueryDocumentSnapshot, QuerySnapshot } from 'firebase-admin/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { alertsFor, setLang, type Booking, type Doc, type Property, type Tx } from '@keyring/shared';
import { db } from './db';

const DEAD = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'];
const rows = <T>(q: QuerySnapshot) => q.docs.map(d => ({ id: d.id, ...d.data() }) as T);

/**
 * One browser has one push token. If a sign-out could not remove its record (offline), the next person to turn on
 * alerts there saves the same token; only the newest record may receive alerts, or the first person's would reach them.
 */
export function latestOwners<R extends { token: string; at: number }>(rows: R[]) {
  const newest = new Map<string, R>();
  for (const r of rows) { const n = newest.get(r.token); if (!n || r.at > n.at) newest.set(r.token, r); }
  const keep = [...newest.values()];
  return { keep, stale: rows.filter(r => !keep.includes(r)) };
}

/** Sends each person with a registered device what matters to them today, within what they may see. */
/** The portfolios a person's alerts may mention: at least View, and not archived (whatever their level there). */
export const visibleFor = (pf: Map<string, { archived: boolean }>, levels: Record<string, number>) =>
  [...pf].filter(([id, p]) => !p.archived && (levels[id] ?? 0) >= 1).map(([id]) => id);

export async function runAlerts(today: string) {
  const devices = await db().collectionGroup('devices').get();
  const { keep, stale } = latestOwners(devices.docs.map(d => ({ d, token: String(d.get('token')), at: d.updateTime.toMillis() }))); // server-set, unlike createdAt
  await Promise.all(stale.map(r => r.d.ref.delete()));
  const byUid = new Map<string, QueryDocumentSnapshot[]>();
  for (const { d } of keep) { const uid = d.ref.parent.parent!.id; byUid.set(uid, [...(byUid.get(uid) ?? []), d]); }
  if (!byUid.size) return 0;
  const [pfs, props, txs, bookings, docs] = await Promise.all(['portfolios', 'properties', 'transactions', 'bookings', 'documents'].map(c => db().collection(c).get()));
  const pf = new Map(pfs.docs.map(p => [p.id, { cur: p.get('currency') ?? 'EUR', archived: !!p.get('archived') }]));
  const data = { props: rows<Property>(props), txs: rows<Tx>(txs), bookings: rows<Booking>(bookings), docs: rows<Doc>(docs) };
  let sent = 0;
  for (const [uid, ds] of byUid) {
    const [m, a] = await Promise.all([db().doc(`members/${uid}`).get(), db().doc(`access/${uid}`).get()]);
    if (!m.exists) { await Promise.all(ds.map(d => d.ref.delete())); continue; } // removed from the workspace
    const levels: Record<string, number> = a.get('levels') ?? {};
    const visible = visibleFor(pf, levels);
    setLang(m.get('lang') === 'fr' ? 'fr' : 'en');
    const alerts = alertsFor({ ...data, visible, notif: m.get('notif') ?? {}, today, cur: id => pf.get(id)?.cur ?? 'EUR' });
    const dead = new Set<QueryDocumentSnapshot>();
    for (const al of alerts) {
      const live = ds.filter(d => !dead.has(d));
      if (!live.length) break;
      const r = await getMessaging().sendEachForMulticast({ tokens: live.map(d => d.get('token')), data: { title: al.title, body: al.body, link: al.link } });
      r.responses.forEach((x, i) => { if (!x.success && DEAD.includes(x.error?.code ?? '')) dead.add(live[i]); });
      sent += r.successCount;
    }
    await Promise.all([...dead].map(d => d.ref.delete())); // uninstalled apps and cleared browsers
  }
  setLang('en');
  return sent;
}

export const sendAlerts = onSchedule({ schedule: '0 8 * * *', timeZone: 'Europe/Lisbon' }, async () => {
  await runAlerts(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date())); // YYYY-MM-DD in Lisbon
});
