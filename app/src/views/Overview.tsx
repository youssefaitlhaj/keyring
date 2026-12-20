import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { t, addMonths, fmt, io, monthName, occupancy, pl, series, short, signed, todayISO, worth, owed, type Booking, type Property, monthTitle } from '@keyring/shared';
import { useScope, FxNote } from '../data/scope';
import { CashChart } from '../ui/CashChart';
import { Empty, Head, Stat, pct } from '../ui/bits';
import { Scope } from '../ui/Scope';
import { AddTxButton, View } from './common';
import { AttentionList, attentionOf } from './Attention';

const occAvg = (ps: Property[], bookings: Booking[], ym: string) => {
  const v = ps.map(p => occupancy(p, bookings, ym)).filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
};

export default function Overview() {
  const sc = useScope(), { props: ps, txs: T, bookings, cur } = sc;
  const today = todayISO(), last = addMonths(today.slice(0, 7), -1), prev = addMonths(last, -1), year = +today.slice(0, 4);
  const acts = <><Scope /><AddTxButton /></>;
  if (sc.blocked) return <View><Head title={t('Overview')}>{acts}</Head><FxNote scope={sc} /></View>;
  if (!ps.length) return <View><Head title={t('Overview')}>{acts}</Head><FxNote scope={sc} /><Empty>{t('No properties to see in this portfolio.')}</Empty></View>;

  const se = series(T, year), lm = io(T, last), pm = io(T, prev), yr = io(T, String(year)), ytd = pl(T, today);
  const value = ps.reduce((a, p) => a + p.value, 0), nw = ps.reduce((a, p) => a + worth(p), 0);
  const loans = ps.reduce((a, p) => a + p.loan, 0), due = ps.reduce((a, p) => a + owed(p), 0), part = (n: number) => `${Math.max(0, (n / (value || 1)) * 100)}%`;
  const of = (p: Property) => T.filter(t => t.propId === p.id);
  const cats: Record<string, number> = {};
  for (const t of T) if (t.type === 'out' && t.date.slice(0, 7) <= last && t.date >= `${last.slice(0, 4)}-01`) cats[t.cat] = (cats[t.cat] ?? 0) + t.amount;
  const cl = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const ranks = ps.map(p => ({ p, n: pl(of(p), today).n })).sort((a, b) => b.n - a.n), rmax = Math.max(1, ...ranks.map(r => Math.abs(r.n)));
  const att = attentionOf(sc);
  const oL = occAvg(ps, bookings, last), oP = occAvg(ps, bookings, prev), dO = Math.round((oL - oP) * 100);
  const vs = (a: number, b: number, inv = false) => {
    const d = a - b;
    return <><span className={Math.round(d / 100) === 0 ? '' : (inv ? d < 0 : d > 0) ? 'up' : 'neg'}>{signed(d, cur)}</span> {t('vs')} {monthName(prev)}</>;
  };
  const range = t('Jan to {v1}', { v1: monthName(last).slice(0, 3) });
  return (
    <div className="view home">
      <Head title={monthTitle(+last.slice(5) - 1, last.slice(0, 4))}>{acts}</Head>
      <FxNote scope={sc} />
      {/* On a phone the month's net leads, as one large figure, and net worth gets its own card */}
      <section className="mhero">
        <span>{t('Net cash flow, after all costs')}</span>
        <b>{signed(lm.n, cur)}</b>
        <span className={lm.n >= pm.n ? 'up' : 'neg'}>{lm.n >= pm.n ? t('{v1} more than {v2}', { v1: fmt(lm.n - pm.n, cur), v2: monthName(prev) }) : t('{v1} less than {v2}', { v1: fmt(pm.n - lm.n, cur), v2: monthName(prev) })}</span>
      </section>
      <div className="stats">
        <Stat k={t('Net cash flow')} v={signed(lm.n, cur)} d={vs(lm.n, pm.n)} />
        <Stat k={t('Income')} v={fmt(lm.i, cur)} d={vs(lm.i, pm.i)} />
        <Stat k={t('Expenses')} v={fmt(lm.o, cur)} d={vs(lm.o, pm.o, true)} />
        <Stat k={t('Occupancy')} v={pct(oL)} d={t('{v1}{v2} points vs {v3}', { v1: dO >= 0 ? '+' : '−', v2: Math.abs(dO), v3: monthName(prev) })} />
      </div>
      {/* Net worth: on a computer a strip with what makes it up, on a phone a compact card */}
      <Link className="card mworth" to="/worth">
        <span className="mw-main">
          <span className="k">{t('Net worth')}</span><b>{short(nw, cur)}</b>
          <span className="muted mw-sub">{t('{n} properties worth {v1}, after loans and payments still due', { n: ps.length, v1: short(value, cur) })}</span>
          <span className="muted mw-pct">{t('{v1} of market value is yours', { v1: pct(nw / (value || 1)) })}</span>
        </span>
        <span className="mw-bar" aria-hidden="true"><i style={{ width: part(nw) }} /><i style={{ width: part(loans) }} /><i style={{ width: part(due) }} /></span>
        <span className="mw-parts">
          <span><small>{t('Market value')}</small>{short(value, cur)}</span>
          <span><small>{t('Loans left')}</small>{loans ? `−${short(loans, cur)}` : short(0, cur)}</span>
          <span><small>{t('Still to pay')}</small>{due ? `−${short(due, cur)}` : short(0, cur)}</span>
        </span>
        <ChevronRight />
      </Link>
      <div className="g2">
        <section className="card cash">
          <div className="ch"><h2>{t('Cash flow')} {year}</h2><span className="sub">{t('Net')} {signed(yr.n, cur)} {t('to date')}</span></div>
          <CashChart data={se} kind="cash" cur={cur} current={today.slice(0, 7)} />
          <div className="legend"><span><i style={{ background: 'var(--bar)' }} />{t('Income')}</span><span><i style={{ background: 'var(--bar2)' }} />{t('Expenses')}</span><span><i style={{ background: 'var(--acc)', height: 3, verticalAlign: 3 }} />{t('Net')}</span></div>
        </section>
        <section className="card where">
          <div className="ch"><h2>{t('Where the money goes')}</h2><span className="sub">{range}, {fmt(ytd.o, cur)}</span></div>
          <div className="rank">{cl.slice(0, 8).map(([c, v]) => (
            <div className="row" key={c}><span>{t(c)}</span><span>{fmt(v, cur)} <span className="muted">{pct(v / (ytd.o || 1))}</span></span><div className="bar"><b style={{ width: `${(v / cl[0][1]) * 100}%` }} /></div></div>
          ))}</div>
        </section>
      </div>
      <div className="g2 even">
        <section className="card ranks">
          <div className="ch"><h2>{t('Making or losing money')}</h2><span className="sub">{t('Net')} {range}</span></div>
          <div className="rank">{ranks.map(r => (
            <div className="row" key={r.p.id}>
              <Link to={`/properties/${encodeURIComponent(r.p.code)}`} className="pn"><span className="tag">{r.p.code}</span>{r.p.name}</Link>
              <span className={r.n < 0 ? 'neg' : ''}>{signed(r.n, cur)}</span>
              <div className="dv"><span>{r.n < 0 && <b style={{ width: `${(-r.n / rmax) * 100}%` }} />}</span><span>{r.n > 0 && <b style={{ width: `${(r.n / rmax) * 100}%` }} />}</span></div>
            </div>
          ))}</div>
        </section>
        <section className="card attn" id="attention">
          <div className="ch"><h2>{t('Needs attention')}</h2><Link className="sub" to="/attention">{att.items.length} {t('items')}</Link></div>
          <AttentionList {...att} />
        </section>
      </div>
    </div>
  );
}
