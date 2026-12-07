import type { Cur, Property, Tx } from './types';

const q = (s: unknown) => `"${String(s ?? '').replace(/"/g, '""')}"`;
export const txCsv = (txs: Tx[], propsById: Record<string, Property>, cur: (pf: string) => Cur) =>
  ['date,property,type,category,amount,currency,note',
    ...[...txs].sort((a, b) => a.date.localeCompare(b.date)).map(t =>
      [t.date, propsById[t.propId]?.code ?? t.propId, t.type === 'in' ? 'Income' : 'Expense', t.cat, (t.amount / 100).toFixed(2), cur(t.pf), t.note].map(q).join(','))].join('\n');
