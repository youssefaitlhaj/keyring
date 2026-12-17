import { attention } from './attention';
import { days, fdate } from './dates';
import { t } from './i18n';
import { fmt } from './money';
import { overdue, rentDueDate } from './numbers';
import type { Booking, Cur, Doc, Property, Tx } from './types';

export type AlertKind = 'checkin' | 'rent' | 'pay' | 'docs' | 'week' | 'many';
export type Alert = { kind: AlertKind; title: string; body: string; link: string };
type Input = { props: Property[]; txs: Tx[]; bookings: Booking[]; docs: Doc[]; visible: string[]; notif: Record<string, boolean>; today: string; cur: (pf: string) => Cur };

/**
 * What to tell one person this morning. Only portfolios in `visible` (level View or more, not archived) count,
 * so an alert never reveals a property the person can't open. More than three become one summary.
 */
export function alertsFor({ props, txs, bookings, docs, visible, notif, today, cur }: Input): Alert[] {
  const vis = new Set(visible), ps = props.filter(p => vis.has(p.pf)), byId = new Map(ps.map(p => [p.id, p]));
  const link = (p: Property) => `/properties/${encodeURIComponent(p.code)}`;
  const out: Alert[] = [];
  if (notif.checkin) for (const b of bookings) {
    const p = byId.get(b.propId), d = days(today, b.checkIn);
    if (p && vis.has(b.pf) && (d === 0 || d === 1))
      out.push({ kind: 'checkin', title: d === 0 ? t('{guest} checks in today', { guest: b.guest }) : t('{guest} checks in tomorrow', { guest: b.guest }), body: t('{code}, {nights} nights', { code: p.code, nights: b.nights }), link: link(p) });
  }
  // The day after it was due, once, as the setting promises; the Overview keeps showing it after that.
  if (notif.rent) for (const p of ps) if (overdue(p, txs, today) && days(rentDueDate(p, today), today) === 1)
    out.push({ kind: 'rent', title: t('Rent not received for {code}', { code: p.code }), body: t('{amount} was due on {date} from {tenant}', { amount: fmt(p.rent ?? 0, p.currency ?? cur(p.pf)), date: fdate(rentDueDate(p, today)), tenant: p.tenant ?? t('the tenant') }), link: link(p) });
  if (notif.pay) for (const p of ps) for (const s of p.sched ?? []) {
    const d = days(today, s.due);
    if (!s.paidAt && d >= 0 && d <= 7)
      out.push({ kind: 'pay', title: d === 0 ? t('{label} due today', { label: t(s.label) }) : t('{label} due in {n} days', { label: t(s.label), n: d }), body: t(p.stage === 'plan' ? '{amount} to the developer for {code}' : '{amount} toward the price of {code}', { amount: fmt(s.amount, p.currency ?? cur(p.pf)), code: p.code }), link: link(p) });
  }
  if (notif.docs) for (const doc of docs) {
    const p = byId.get(doc.propId), d = doc.expires ? days(today, doc.expires) : -1;
    if (p && vis.has(doc.pf) && [60, 30, 7].includes(d))
      out.push({ kind: 'docs', title: t('{cat} expires in {n} days', { cat: t(doc.cat), n: d }), body: t('{name}, {code}', { name: doc.name, code: p.code }), link: link(p) });
  }
  if (notif.week && new Date(`${today}T00:00:00Z`).getUTCDay() === 1) {
    const n = attention(ps, txs.filter(x => vis.has(x.pf)), docs.filter(x => vis.has(x.pf)), today, cur).length;
    out.push({ kind: 'week', title: t('Your week'), body: n ? t('{n} things need attention, week of {date}', { n, date: fdate(today) }) : t('Nothing needs attention this week'), link: '/' });
  }
  if (out.length <= 3) return out;
  return [{ kind: 'many', title: t('{n} things need attention', { n: out.length }), body: out.slice(0, 3).map(a => a.title).join('; ') + '…', link: '/' }];
}
