import type { Property } from './types';

/** An amount in the new portfolio's currency, in whole cents. */
export const convertAmount = (cents: number, rate: number) => Math.round(cents * rate);

const MONEY = ['price', 'value', 'loan', 'loanPay', 'rent', 'adr', 'deposit', 'worksBudget'] as const;

/** Every amount of a property converted at the rate; everything else (the interest rate too) is kept. */
export const convertProperty = (p: Property, rate: number): Property => {
  if (rate === 1) return p;
  const q: Property = { ...p };
  for (const k of MONEY) if (typeof p[k] === 'number') q[k] = convertAmount(p[k], rate);
  if (p.fixed) q.fixed = Object.fromEntries(Object.entries(p.fixed).map(([k, v]) => [k, convertAmount(v, rate)]));
  if (p.sched) q.sched = p.sched.map(s => ({ ...s, amount: convertAmount(s.amount, rate) }));
  return q;
};

/** The three letters a portfolio's property codes start with: "Marrakech" gives MAR-01, MAR-02… */
export const prefixOf = (name: string) => name.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
