import type { Booking, Cur, Doc, Property, Tx } from './types';
import { fmt } from './money';
import { overdue } from './numbers';
import { t } from './i18n';

export type EvKind = 'rent' | 'over' | 'loan' | 'stay' | 'lease' | 'exp' | 'buy';
export type Ev = { date: string; kind: EvKind; propId: string; label: string; text: string };

/** Dated items for one month; m is 0-based like Date. */
export const monthEvents = (props: Property[], txs: Tx[], bookings: Booking[], docs: Doc[], y: number, m: number, today: string, cur: (pf: string) => Cur): Ev[] => {
  const ym = `${y}-${String(m + 1).padStart(2, '0')}`, ids = new Set(props.map(p => p.id)), E: Ev[] = [];
  const dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const on = (p: Property, day: number, kind: EvKind, label: string, text: string) =>
    E.push({ date: `${ym}-${String(Math.min(day, dim)).padStart(2, '0')}`, kind, propId: p.id, label, text });
  for (const p of props) {
    const c = p.currency ?? cur(p.pf);
    if (p.stage === 'ready' && p.letting === 'longterm' && p.rent) {
      const ov = ym === today.slice(0, 7) && overdue(p, txs, today);
      on(p, p.rentDay ?? 1, ov ? 'over' : 'rent', ov ? t('Rent overdue') : t('Rent'), `${ov ? t('Rent overdue') : t('Rent due')} ${fmt(p.rent, c)}`);
    }
    if (p.loanPay) on(p, 8, 'loan', t('Loan'), t('Loan payment {v1}', { v1: fmt(p.loanPay, c) }));
    if (p.leaseEnd?.startsWith(ym)) on(p, +p.leaseEnd.slice(8), 'lease', t('Lease ends'), t('Lease ends, {v1}', { v1: p.tenant || t('tenant') }));
    for (const s of p.sched ?? [])
      if (!s.paidAt && s.due.startsWith(ym)) on(p, +s.due.slice(8), 'buy', t('Payment'), p.developer ? t('{label}: {amount} to {v1}', { label: t(s.label), amount: fmt(s.amount, c), v1: p.developer }) : t('{label}: {amount} to the developer', { label: t(s.label), amount: fmt(s.amount, c) }));
    if (p.stage === 'plan' && p.delivery?.startsWith(ym)) on(p, +p.delivery.slice(8), 'buy', t('Delivery'), t('Expected delivery from {v1}', { v1: p.developer || t('the developer') }));
  }
  for (const b of bookings)
    if (ids.has(b.propId) && b.checkIn.startsWith(ym)) E.push({ date: b.checkIn, kind: 'stay', propId: b.propId, label: t('Check-in'), text: t('{guest} checks in, {nights} nights', { guest: b.guest, nights: b.nights }) });
  for (const d of docs)
    if (ids.has(d.propId) && d.expires?.startsWith(ym)) E.push({ date: d.expires, kind: 'exp', propId: d.propId, label: t(d.cat), text: t('{cat} expires: {name}', { cat: t(d.cat), name: d.name }) });
  return E.sort((a, b) => a.date.localeCompare(b.date));
};
