import type { Cur, Doc, Property, Tx } from './types';
import { days, fdate, addMonths, monthName } from './dates';
import { fmt } from './money';
import { io, nextInst, overdue, rentDueDate } from './numbers';
import { t } from './i18n';

export type Attn = { propId: string; icon: string; title: string; text: string; weight: number };

/** The prototype's "Needs attention" list, most urgent first. */
export const attention = (props: Property[], txs: Tx[], docs: Doc[], today: string, cur: (pf: string) => Cur): Attn[] => {
  const a: Attn[] = [], ids = new Set(props.map(p => p.id)), last = addMonths(today.slice(0, 7), -1);
  for (const p of props) {
    const c = p.currency ?? cur(p.pf), push = (icon: string, title: string, text: string, weight: number) => a.push({ propId: p.id, icon, title, text, weight });
    if (overdue(p, txs, today)) push('triangle-alert', t('Rent not received'), t('{v1} was due on {v2} from {v3}', { v1: fmt(p.rent ?? 0, c), v2: fdate(rentDueDate(p, today)), v3: p.tenant || t('the tenant') }), 0);
    const n = nextInst(p);
    if (n) {
      const d = days(today, n.due);
      if (d <= 90) push('landmark', p.stage === 'plan' ? (d < 0 ? t('Payment to the developer {v1} days late', { v1: -d }) : t('Payment to the developer in {d} days', { d }))
        : d < 0 ? t('Payment toward the price {v1} days late', { v1: -d }) : t('Payment toward the price in {d} days', { d }), `${fmt(n.amount, c)}, ${t(n.label)}`, d < 0 ? 0 : 1);
    }
    if (p.stage === 'ready' && p.letting === 'none')
      push('door-open', t('Vacant for {v1} days', { v1: days(p.vacantSince || today, today) }), p.rent ? t('Listed at {v1} a month while fixed costs keep running', { v1: fmt(p.rent, c) }) : t('Fixed costs keep running'), 1);
    if (p.stage === 'ready' && p.letting === 'longterm' && p.leaseEnd) {
      const d = days(today, p.leaseEnd);
      if (d >= 0 && d <= 120) push('calendar-clock', t('Lease ends in {d} days', { d }), t('{v1}, {v2}. Renew or relist', { v1: p.tenant || t('Tenant'), v2: fdate(p.leaseEnd) }), 2);
    }
    if (p.stage === 'ready' && p.letting === 'holiday') {
      const net = io(txs.filter(t => t.propId === p.id), last).n;
      if (net < 0) push('trending-down', t('Lost {v1} in {v2}', { v1: fmt(-net, c), v2: monthName(last) }), t('Below its running costs'), 3);
    }
  }
  for (const d of docs) {
    if (!d.expires || d.cat === 'Lease' || !ids.has(d.propId)) continue;
    const n = days(today, d.expires);
    if (n >= 0 && n <= 60) a.push({ propId: d.propId, icon: 'file-clock', title: t('{cat} expires in {n} days', { cat: t(d.cat), n }), text: d.name, weight: 2 });
  }
  return a.sort((x, y) => x.weight - y.weight);
};
