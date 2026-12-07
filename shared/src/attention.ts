import type { Cur, Doc, Property, Tx } from './types';
import { days, fdate, addMonths, monthName } from './dates';
import { fmt } from './money';
import { io, nextInst, overdue, rentDueDate } from './numbers';

export type Attn = { propId: string; icon: string; title: string; text: string; weight: number };

/** The prototype's "Needs attention" list, most urgent first. */
export const attention = (props: Property[], txs: Tx[], docs: Doc[], today: string, cur: (pf: string) => Cur): Attn[] => {
  const a: Attn[] = [], ids = new Set(props.map(p => p.id)), last = addMonths(today.slice(0, 7), -1);
  for (const p of props) {
    const c = cur(p.pf), push = (icon: string, title: string, text: string, weight: number) => a.push({ propId: p.id, icon, title, text, weight });
    if (overdue(p, txs, today)) push('triangle-alert', 'Rent not received', `${fmt(p.rent ?? 0, c)} was due on ${fdate(rentDueDate(p, today))} from ${p.tenant || 'the tenant'}`, 0);
    const n = nextInst(p);
    if (n) {
      const d = days(today, n.due);
      if (d <= 90) push('landmark', d < 0 ? `Payment to the developer ${-d} days late` : `Payment to the developer in ${d} days`, `${fmt(n.amount, c)}, ${n.label}`, d < 0 ? 0 : 1);
    }
    if (p.stage === 'ready' && p.letting === 'none')
      push('door-open', `Vacant for ${days(p.vacantSince || today, today)} days`, p.rent ? `Listed at ${fmt(p.rent, c)} a month while fixed costs keep running` : 'Fixed costs keep running', 1);
    if (p.stage === 'ready' && p.letting === 'longterm' && p.leaseEnd) {
      const d = days(today, p.leaseEnd);
      if (d >= 0 && d <= 120) push('calendar-clock', `Lease ends in ${d} days`, `${p.tenant || 'Tenant'}, ${fdate(p.leaseEnd)}. Renew or relist`, 2);
    }
    if (p.stage === 'ready' && p.letting === 'holiday') {
      const net = io(txs.filter(t => t.propId === p.id), last).n;
      if (net < 0) push('trending-down', `Lost ${fmt(-net, c)} in ${monthName(last)}`, 'Below its running costs', 3);
    }
  }
  for (const d of docs) {
    if (!d.expires || d.cat === 'Lease' || !ids.has(d.propId)) continue;
    const n = days(today, d.expires);
    if (n >= 0 && n <= 60) a.push({ propId: d.propId, icon: 'file-clock', title: `${d.cat} expires in ${n} days`, text: d.name, weight: 2 });
  }
  return a.sort((x, y) => x.weight - y.weight);
};
