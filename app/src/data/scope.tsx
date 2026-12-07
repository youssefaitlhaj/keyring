import { useMemo } from 'react';
import { convert, fdate, type Booking, type Cur, type Property, type Tx } from '@keyring/shared';
import { useStore } from './Store';

const MONEY: (keyof Property)[] = ['price', 'value', 'loan', 'loanPay', 'rent', 'adr', 'deposit', 'worksBudget'];

/**
 * Properties, transactions and stays for the page's portfolio filter, in one currency:
 * the portfolio's own when one is picked, otherwise the person's display currency at the latest rates.
 * Portfolios whose currency has no rate are left out and named in `missing`, never added unconverted.
 */
export function useScope() {
  const s = useStore();
  return useMemo(() => {
    const inScope = (pf: string) => s.scope === 'all' || pf === s.scope;
    const pfs = s.portfolios.filter(p => inScope(p.id));
    const curs = new Set(pfs.map(p => p.currency));
    const single = s.scope !== 'all' || (curs.size === 1 && curs.has(s.displayCur));
    const cur: Cur = s.scope !== 'all' ? s.curOf(s.scope) : s.displayCur;
    const rate = (pf: string) => (single ? 1 : convert(1, s.curOf(pf), cur, s.fx) ?? 0);
    const ok = new Set(pfs.filter(p => single || rate(p.id) > 0).map(p => p.id));
    const missing = [...new Set(pfs.filter(p => !ok.has(p.id)).map(p => p.currency))];
    const m = (c: number | undefined, pf: string) => (c === undefined ? c : Math.round(c * rate(pf)));
    const props: Property[] = s.props.filter(p => ok.has(p.pf)).map(p => {
      if (single) return p;
      const q: Property = { ...p };
      for (const k of MONEY) (q as Record<string, unknown>)[k] = m(p[k] as number | undefined, p.pf);
      if (p.fixed) q.fixed = Object.fromEntries(Object.entries(p.fixed).map(([k, v]) => [k, m(v, p.pf)!]));
      if (p.sched) q.sched = p.sched.map(x => ({ ...x, amount: m(x.amount, p.pf)! }));
      return q;
    });
    const txs: Tx[] = s.txs.filter(t => ok.has(t.pf)).map(t => (single ? t : { ...t, amount: m(t.amount, t.pf)! }));
    const bookings: Booking[] = s.bookings.filter(b => ok.has(b.pf)).map(b => (single ? b : { ...b, payout: m(b.payout, b.pf)! }));
    const docs = s.docs.filter(d => ok.has(d.pf));
    const blocked = !single && !s.fx; // several currencies and no rates yet: no honest total exists
    return { props, txs, bookings, docs, cur, converted: !single, blocked, missing, fx: s.fx, curOf: () => cur };
  }, [s.scope, s.portfolios, s.props, s.txs, s.bookings, s.docs, s.fx, s.displayCur, s.curOf]);
}

/** Says how totals across currencies were made, or why some are missing. */
export function FxNote({ scope }: { scope: ReturnType<typeof useScope> }) {
  const { pfName, portfolios } = useStore();
  if (!scope.converted) return null;
  if (scope.blocked) return <p className="fxnote warn">Exchange rates not loaded yet. Pick a single portfolio to see its figures</p>;
  const left = portfolios.filter(p => scope.missing.includes(p.currency)).map(p => pfName(p.id));
  return (
    <p className="fxnote">
      Converted to {scope.cur} at rates of {fdate(scope.fx!.date)}. Rates by exchangerate-api.com
      {scope.missing.length > 0 && <> · <span className="warn">No exchange rate for {scope.missing.join(', ')} yet, so {left.join(', ')} {left.length === 1 ? 'is' : 'are'} left out</span></>}
    </p>
  );
}
