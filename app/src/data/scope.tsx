import { useMemo } from 'react';
import { t, convert, fdate, type Booking, type Cur, type Property, type Tx } from '@keyring/shared';
import { useStore } from './Store';

const MONEY: (keyof Property)[] = ['price', 'value', 'loan', 'loanPay', 'rent', 'adr', 'deposit', 'worksBudget'];

/**
 * Properties, transactions and stays for the page's portfolio filter, in one currency:
 * the portfolio's own when one is picked, otherwise the person's display currency at the latest rates.
 * Each property converts from its own currency (its portfolio's unless it has one), and its records with it.
 * Properties whose currency has no rate are left out and named in `missing`, never added unconverted.
 */
export function useScope() {
  const s = useStore();
  return useMemo(() => {
    const cur: Cur = s.scope !== 'all' ? s.curOf(s.scope) : s.displayCur;
    const inPf = s.props.filter(p => s.inScope(p.pf));
    const single = inPf.every(p => s.propCur(p) === cur);
    const rate = (c: Cur) => (c === cur ? 1 : convert(1, c, cur, s.fx) ?? 0);
    const props0 = inPf.filter(p => rate(s.propCur(p)) > 0), byId = new Map(props0.map(p => [p.id, p]));
    const missing = [...new Set(inPf.filter(p => !byId.has(p.id)).map(p => s.propCur(p)))];
    const r = (propId: string) => rate(s.propCur(byId.get(propId)!));
    const m = (c: number | undefined, k: number) => (c === undefined ? c : Math.round(c * k));
    const props: Property[] = props0.map(p => {
      const k = rate(s.propCur(p));
      if (k === 1) return p;
      const q: Property = { ...p, currency: cur };
      for (const f of MONEY) (q as Record<string, unknown>)[f] = m(p[f] as number | undefined, k);
      if (p.fixed) q.fixed = Object.fromEntries(Object.entries(p.fixed).map(([f, v]) => [f, m(v, k)!]));
      if (p.sched) q.sched = p.sched.map(x => ({ ...x, amount: m(x.amount, k)! }));
      return q;
    });
    const txs: Tx[] = s.txs.filter(t => byId.has(t.propId)).map(t => (r(t.propId) === 1 ? t : { ...t, amount: m(t.amount, r(t.propId))! }));
    const bookings: Booking[] = s.bookings.filter(b => byId.has(b.propId)).map(b => (r(b.propId) === 1 ? b : { ...b, payout: m(b.payout, r(b.propId))! }));
    const docs = s.docs.filter(d => s.inScope(d.pf));
    const blocked = !single && !s.fx; // several currencies and no rates yet: no honest total exists
    const left = inPf.filter(p => !byId.has(p.id)).map(p => p.code);
    return { props, txs, bookings, docs, cur, converted: !single, blocked, missing, left, fx: s.fx, curOf: () => cur };
  }, [s.scope, s.props, s.txs, s.bookings, s.docs, s.fx, s.displayCur, s.curOf, s.propCur, s.inScope]);
}

/** Says how totals across currencies were made, or why some are missing. */
export function FxNote({ scope }: { scope: ReturnType<typeof useScope> }) {
  if (!scope.converted) return null;
  if (scope.blocked) return <p className="fxnote warn">{t('Exchange rates not loaded yet, so totals in several currencies can\'t be made')}</p>;
  const left = scope.left;
  return (
    <p className="fxnote">{t('Converted to')} {scope.cur} {t('at rates of')} {fdate(scope.fx!.date)}{t('. Rates by exchangerate-api.com')}{scope.missing.length > 0 && <> · <span className="warn">{t('No exchange rate for')} {scope.missing.join(', ')} {t('yet, so')} {left.join(', ')} {left.length === 1 ? 'is' : 'are'} {t('left out')}</span></>}
    </p>
  );
}
