import type { Booking, Cur, Instalment, Property, Tx } from './types';
import { days, addMonths, addDays, fmon, monthName } from './dates';
import { short } from './money';
import { t } from './i18n';

export const stage = (p: Property) => p.stage;
/** Rented or listed right now. */
export const active = (p: Property) => p.stage === 'ready' && p.letting !== 'none';

const sum = (a: Instalment[]) => a.reduce((x, s) => x + s.amount, 0);
export const paid = (p: Property) => sum((p.sched ?? []).filter(s => s.paidAt));
export const owed = (p: Property) => sum((p.sched ?? []).filter(s => !s.paidAt));
export const nextInst = (p: Property) => (p.sched ?? []).find(s => !s.paidAt);
/** Something of the price is still to pay: a schedule with an open line, or an off-plan property with none yet. */
export const owes = (p: Property) => owed(p) > 0 || (p.stage === 'plan' && !p.sched?.length && p.price > 0);
/** The schedule after paying `amount` toward the price on `date`: a paid line, taken off the instalments still due, earliest first.
 *  An off-plan property without a schedule owes its whole price, due on delivery. */
export function pay(p: Property, amount: number, date: string, cur: Cur = p.currency ?? 'EUR'): Instalment[] {
  // i18n-skip-next: stored in English, shown through t()
  const base = p.sched?.length ? p.sched : p.stage === 'plan' && p.price > 0 ? [{ due: p.delivery || date, label: 'Rest on delivery', amount: p.price, paidAt: null }] : [];
  const left = sum(base.filter(s => !s.paidAt));
  if (!left) throw new Error(t('Nothing is left to pay on {code}', { code: p.code }));
  if (!(amount > 0) || amount > left) throw new Error(t('Only {v1} is left to pay', { v1: short(left, cur) }));
  let rest = amount;
  const due = base.map(s => { if (s.paidAt || !rest) return s; const off = Math.min(rest, s.amount); rest -= off; return { ...s, amount: s.amount - off }; }).filter(s => s.paidAt || s.amount > 0);
  const at = due.findIndex(s => !s.paidAt), line = { due: date, label: 'Payment', amount, paidAt: date }; // i18n-skip: stored
  return at < 0 ? [...due, line] : [...due.slice(0, at), line, ...due.slice(at)];
}
/** A line that records money paid (from pay() or the form's "Paid so far"), as opposed to a milestone of the contract. */
const PAYMENT = ['Payment', 'Paid so far']; // i18n-skip: stored labels
/** The schedule without paid line i. A payment goes and its amount is due again on the next open line;
 *  a milestone marked paid is simply due again. */
export function unpay(p: Property, i: number): Instalment[] {
  const s = p.sched ?? [], x = s[i];
  if (!x?.paidAt) return s;
  if (!PAYMENT.includes(x.label)) return s.map((y, j) => (j === i ? { ...y, paidAt: null } : y));
  const rest = s.filter((_, j) => j !== i), at = rest.findIndex(y => !y.paidAt);
  if (at >= 0) return rest.map((y, j) => (j === at ? { ...y, amount: y.amount + x.amount } : y));
  // i18n-skip-next: stored in English, shown through t()
  return [...rest, { due: p.delivery || x.due, label: p.stage === 'plan' ? 'Rest on delivery' : 'Rest to pay', amount: x.amount, paidAt: null }];
}
/** Paid line i, changed to `amount` paid on `date`. The same amount only moves the date; another one is spread like pay(). */
export function repay(p: Property, i: number, amount: number, date: string, cur?: Cur): Instalment[] {
  const s = p.sched ?? [], x = s[i];
  if (x?.paidAt && amount === x.amount) return s.map((y, j) => (j === i ? { ...y, paidAt: date, due: PAYMENT.includes(y.label) ? date : y.due } : y));
  return pay({ ...p, sched: unpay(p, i) }, amount, date, cur);
}
/** Market value minus loan minus what is still to pay on the price. */
export const worth = (p: Property) => p.value - p.loan - owed(p);

/** Income, expenses and net; optionally only dates starting with a 'YYYY-MM' or 'YYYY' prefix. */
export const io = (txs: Tx[], prefix?: string) => {
  let i = 0, o = 0;
  for (const t of txs) if (!prefix || t.date.startsWith(prefix)) t.type === 'in' ? (i += t.amount) : (o += t.amount);
  return { i, o, n: i - o };
};
export const series = (txs: Tx[], year: number) =>
  Array.from({ length: 12 }, (_, k) => {
    const m = `${year}-${String(k + 1).padStart(2, '0')}`;
    return { m, ...io(txs, m) };
  });

/** January to the last full month before today. In January, the whole previous year. */
const plWindow = (today: string) => {
  const ym = today.slice(0, 7), y = +today.slice(0, 4);
  return ym.endsWith('-01') ? { from: `${y - 1}-01`, to: `${y - 1}-12`, months: 12 } : { from: `${y}-01`, to: addMonths(ym, -1), months: +ym.slice(5) - 1 };
};
export const pl = (txs: Tx[], today: string) => {
  const w = plWindow(today);
  return io(txs.filter(t => t.date.slice(0, 7) >= w.from && t.date.slice(0, 7) <= w.to));
};
const yieldOf = (p: Property, txs: Tx[], today: string, key: 'i' | 'n') => {
  if (p.stage !== 'ready' || !p.value) return null;
  const w = plWindow(today);
  return (pl(txs.filter(t => t.propId === p.id), today)[key] * 12) / w.months / p.value;
};
export const grossYield = (p: Property, txs: Tx[], today: string) => yieldOf(p, txs, today, 'i');
export const netYield = (p: Property, txs: Tx[], today: string) => yieldOf(p, txs, today, 'n');

/** Share of the month let: null while not delivered or under works. */
export const occupancy = (p: Property, bookings: Booking[], ym: string): number | null => {
  if (p.stage !== 'ready') return null;
  if (p.letting === 'longterm') return 1;
  if (p.letting === 'none') return p.vacantSince && ym < p.vacantSince.slice(0, 7) ? 1 : 0;
  const first = `${ym}-01`, next = `${addMonths(ym, 1)}-01`, dim = days(first, next);
  let nights = 0;
  for (const b of bookings) {
    if (b.propId !== p.id) continue;
    const end = addDays(b.checkIn, b.nights);
    const from = b.checkIn > first ? b.checkIn : first, to = end < next ? end : next;
    if (to > from) nights += days(from, to);
  }
  return nights / dim;
};

export const rentDueDate = (p: Property, today: string) => `${today.slice(0, 7)}-${String(p.rentDay ?? 1).padStart(2, '0')}`;
/** A long-term let with no rent recorded this month after its due day. */
export const overdue = (p: Property, txs: Tx[], today: string) =>
  active(p) && p.letting === 'longterm' && today > rentDueDate(p, today) &&
  !txs.some(t => t.propId === p.id && t.cat === 'Rent' && t.date.startsWith(today.slice(0, 7)));

const pct = (n: number) => Math.round(n * 100) + '%';
export type Tone = '' | 'ok' | 'warn' | 'bad';
export const status = (p: Property, txs: Tx[], today: string, cur: (pf: string) => Cur, bookings: Booking[] = []): [Tone, string] => {
  const c = p.currency ?? cur(p.pf);
  if (p.stage === 'plan') return ['', t('{v1} paid, delivery {v2}', { v1: pct(paid(p) / (p.price || 1)), v2: p.delivery ? fmon(p.delivery) : t('not set') })];
  if (p.stage === 'reno') {
    const spent = io(txs.filter(t => t.propId === p.id && t.cat === 'Renovation')).o;
    return ['', t('Works {v1} of {v2} spent', { v1: short(spent, c), v2: short(p.worksBudget ?? 0, c) })];
  }
  if (p.letting === 'longterm')
    return overdue(p, txs, today) ? ['warn', t('Rent {v1} days overdue', { v1: days(rentDueDate(p, today), today) })] : ['ok', t('Let to {v1}{v2}', { v1: p.tenant || t('tenant'), v2: p.leaseEnd ? t(' until {v1}', { v1: fmon(p.leaseEnd) }) : '' })];
  if (p.letting === 'holiday') {
    const last = addMonths(today.slice(0, 7), -1);
    return ['ok', t('{v1} booked in {v2}', { v1: pct(occupancy(p, bookings, last) ?? 0), v2: monthName(last) })];
  }
  return ['bad', t('Vacant {v1} days', { v1: days(p.vacantSince || today, today) })];
};
