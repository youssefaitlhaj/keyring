import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { t, active, fdate, fmt, owed, short, signed, worth, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { useScope, FxNote } from '../data/scope';
import { useDialog } from '../ui/Dialog';
import { Empty, Head, Stat, Tag, pct } from '../ui/bits';
import { Scope } from '../ui/Scope';
import { ValueForm } from '../forms/ValueForm';
import { STAGE, View } from './common';

export default function Worth() {
  const s = useStore(), sc = useScope(), { open } = useDialog(), { props: ps, cur } = sc;
  if (sc.blocked) return <View><Head title={t('Net worth')}><Scope /></Head><FxNote scope={sc} /></View>;
  if (!ps.length) return <View><Head title={t('Net worth')}><Scope /></Head><Empty>{t('No properties to see in this portfolio.')}</Empty></View>;
  const sum = (f: (p: Property) => number) => ps.reduce((a, p) => a + f(p), 0);
  const v = sum(p => p.value), l = sum(p => p.loan), o = sum(owed), nw = v - l - o, cost = sum(p => p.price), mx = Math.max(...ps.map(p => p.value), 1);
  const rows = [...ps].sort((a, b) => worth(b) - worth(a));
  const grp = (list: [string, Property[]][]) => list.filter(([, g]) => g.length).map(([n, g]) => {
    const w = g.reduce((a, p) => a + worth(p), 0);
    return <div className="row" key={n}><span>{n} <span className="muted">{g.length}</span></span><span>{short(w, cur)}</span><div className="bar"><b style={{ width: `${Math.max(0, (w / (nw || 1)) * 100)}%` }} /></div></div>;
  });
  const raw = (id: string) => s.props.find(p => p.id === id)!;
  return (
    <View>
      <Head title={t('Net worth')} sub={t('What your {length} properties are worth today, minus loans and what is still to pay on purchases', { length: ps.length })}><Scope /></Head>
      <FxNote scope={sc} />
      <div className="stats">
        <Stat k={t('Net worth')} v={short(nw, cur)} d={t('{v1} of market value is yours', { v1: pct(nw / (v || 1)) })} />
        <Stat k={t('Market value')} v={short(v, cur)} d={t('{v1} vs {v2} paid or contracted', { v1: signed(v - cost, cur), v2: short(cost, cur) })} />
        <Stat k={t('Loans')} v={short(l, cur)} d={t('{n} mortgages', { n: ps.filter(p => p.loan).length })} />
        <Stat k={t('Still to pay on purchases')} v={short(o, cur)} d={t('On {length} properties', { length: ps.filter(p => owed(p) > 0).length })} />
      </div>
      <div className="g2">
        <section className="card">
          <div className="ch"><h2>{t('What each property is worth to you')}</h2><span className="sub">{t('Bar length is market value')}</span></div>
          <div className="wrows">{rows.map(p => (
            <div className="wrow" key={p.id}>
              <Link to={`/properties/${encodeURIComponent(p.code)}`} className="pn"><span className="tag">{p.code}</span>{p.name}</Link>
              <span className="v"><b>{short(worth(p), cur)}</b> <span className="muted">{t('of')} {short(p.value, cur)}</span></span>
              <div className="wbar" style={{ width: `${(p.value / mx) * 100}%` }} title={t('Yours {v1}, loan {v2}, still due {v3}', { v1: fmt(worth(p), cur), v2: fmt(p.loan, cur), v3: fmt(owed(p), cur) })}>
                <b className="eq" style={{ flex: Math.max(0, worth(p)) }} />{p.loan > 0 && <b className="ln" style={{ flex: p.loan }} />}{owed(p) > 0 && <b className="ow" style={{ flex: owed(p) }} />}
              </div>
            </div>
          ))}</div>
          <div className="legend"><span><i style={{ background: 'var(--acc)' }} />{t('Yours')}</span><span><i style={{ background: 'var(--bar2)' }} />{t('Loan')}</span><span><i className="owi" />{t('Still to pay on the price')}</span></div>
        </section>
        <section className="card">
          <div className="ch"><h2>{t('By stage')}</h2><span className="sub">{t('Net worth')}</span></div>
          <div className="rank">{grp(Object.entries(STAGE).map(([k, n]) => [n, ps.filter(p => p.stage === k)]))}</div>
          <div className="hr" />
          <div className="ch"><h2>{t('Earning or not')}</h2></div>
          <div className="rank">{grp([[t('Active, rented or listed'), ps.filter(active)], [t('Inactive'), ps.filter(p => !active(p))]])}</div>
        </section>
      </div>
      <section className="card">
        <div className="ch"><h2>{t('Every property')}</h2><span className="sub">{t('Update a value when you get a valuation or a fair estimate')}</span></div>
        <div className="scroll"><table className="tbl" style={{ minWidth: 860 }}>
          <thead><tr><th>{t('Property')}</th><th>{t('Stage')}</th><th className="r">{t('Price')}</th><th className="r">{t('Value')}</th><th className="r">{t('Gain')}</th><th className="r">{t('Loan')}</th><th className="r">{t('Still due')}</th><th className="r">{t('Net worth')}</th><th><span className="vh">{t('Actions')}</span></th></tr></thead>
          <tbody>
            {rows.map(p => {
              const g = p.value - p.price;
              return (
                <tr key={p.id}>
                  <td><div className="pn"><Tag code={p.code} /><span>{p.name}</span></div></td>
                  <td className="nw">{STAGE[p.stage]}</td>
                  <td className="r">{fmt(p.price, cur)}</td>
                  <td className="r">{fmt(p.value, cur)}{p.valuedAt && <div className="muted" style={{ fontSize: 12 }}>{fdate(p.valuedAt)}</div>}</td>
                  <td className={`r ${g < 0 ? 'neg' : g > 0 ? 'up' : ''}`}>{signed(g, cur)}</td>
                  <td className="r">{p.loan ? fmt(p.loan, cur) : <span className="muted">{t('None')}</span>}</td>
                  <td className="r">{owed(p) ? fmt(owed(p), cur) : <span className="muted">{t('None')}</span>}</td>
                  <td className="r"><b style={{ fontWeight: 600 }}>{fmt(worth(p), cur)}</b></td>
                  <td className="r">{s.level(p.pf) >= 2 && <button className="ib" aria-label={t('Update value of {code}', { code: p.code })} data-tip={t('Update value')} onClick={() => open(<ValueForm p={raw(p.id)} />)}><Pencil /></button>}</td>
                </tr>
              );
            })}
            <tr className="sub"><td colSpan={2}>{t('All shown')}</td><td className="r">{fmt(cost, cur)}</td><td className="r">{fmt(v, cur)}</td><td className={`r ${v - cost < 0 ? 'neg' : 'up'}`}>{signed(v - cost, cur)}</td><td className="r">{fmt(l, cur)}</td><td className="r">{fmt(o, cur)}</td><td className="r">{fmt(nw, cur)}</td><td /></tr>
          </tbody>
        </table></div>
      </section>
    </View>
  );
}
