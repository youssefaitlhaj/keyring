import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { active, fdate, fmt, owed, short, signed, worth, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { useScope, FxNote } from '../data/scope';
import { useDialog } from '../ui/Dialog';
import { Empty, Head, Stat, Tag, pct } from '../ui/bits';
import { Scope } from '../ui/Scope';
import { ValueForm } from '../forms/ValueForm';
import { STAGE, View } from './common';

export default function Worth() {
  const s = useStore(), sc = useScope(), { open } = useDialog(), { props: ps, cur } = sc;
  if (sc.blocked) return <View><Head title="Net worth"><Scope /></Head><FxNote scope={sc} /></View>;
  if (!ps.length) return <View><Head title="Net worth"><Scope /></Head><Empty>No properties to see in this portfolio.</Empty></View>;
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
      <Head title="Net worth" sub={`What your ${ps.length} properties are worth today, minus loans and what you still owe developers`}><Scope /></Head>
      <FxNote scope={sc} />
      <div className="stats">
        <Stat k="Net worth" v={short(nw, cur)} d={`${pct(nw / (v || 1))} of market value is yours`} />
        <Stat k="Market value" v={short(v, cur)} d={`${signed(v - cost, cur)} vs ${short(cost, cur)} paid or contracted`} />
        <Stat k="Loans" v={short(l, cur)} d={`${ps.filter(p => p.loan).length} mortgages`} />
        <Stat k="Still due to developers" v={short(o, cur)} d={`${ps.filter(p => owed(p) > 0).length} not delivered yet`} />
      </div>
      <div className="g2">
        <section className="card">
          <div className="ch"><h2>What each property is worth to you</h2><span className="sub">Bar length is market value</span></div>
          <div className="wrows">{rows.map(p => (
            <div className="wrow" key={p.id}>
              <Link to={`/properties/${encodeURIComponent(p.code)}`} className="pn"><span className="tag">{p.code}</span>{p.name}</Link>
              <span className="v"><b>{short(worth(p), cur)}</b> <span className="muted">of {short(p.value, cur)}</span></span>
              <div className="wbar" style={{ width: `${(p.value / mx) * 100}%` }} title={`Yours ${fmt(worth(p), cur)}, loan ${fmt(p.loan, cur)}, still due ${fmt(owed(p), cur)}`}>
                <b className="eq" style={{ flex: Math.max(0, worth(p)) }} />{p.loan > 0 && <b className="ln" style={{ flex: p.loan }} />}{owed(p) > 0 && <b className="ow" style={{ flex: owed(p) }} />}
              </div>
            </div>
          ))}</div>
          <div className="legend"><span><i style={{ background: 'var(--acc)' }} />Yours</span><span><i style={{ background: 'var(--bar2)' }} />Loan</span><span><i className="owi" />Still due to the developer</span></div>
        </section>
        <section className="card">
          <div className="ch"><h2>By stage</h2><span className="sub">Net worth</span></div>
          <div className="rank">{grp(Object.entries(STAGE).map(([k, n]) => [n, ps.filter(p => p.stage === k)]))}</div>
          <div className="hr" />
          <div className="ch"><h2>Earning or not</h2></div>
          <div className="rank">{grp([['Active, rented or listed', ps.filter(active)], ['Inactive', ps.filter(p => !active(p))]])}</div>
        </section>
      </div>
      <section className="card">
        <div className="ch"><h2>Every property</h2><span className="sub">Update a value when you get a valuation or a fair estimate</span></div>
        <div className="scroll"><table className="tbl" style={{ minWidth: 860 }}>
          <thead><tr><th>Property</th><th>Stage</th><th className="r">Price</th><th className="r">Value</th><th className="r">Gain</th><th className="r">Loan</th><th className="r">Still due</th><th className="r">Net worth</th><th><span className="vh">Actions</span></th></tr></thead>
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
                  <td className="r">{p.loan ? fmt(p.loan, cur) : <span className="muted">None</span>}</td>
                  <td className="r">{owed(p) ? fmt(owed(p), cur) : <span className="muted">None</span>}</td>
                  <td className="r"><b style={{ fontWeight: 600 }}>{fmt(worth(p), cur)}</b></td>
                  <td className="r">{s.level(p.pf) >= 2 && <button className="ib" aria-label={`Update value of ${p.code}`} data-tip="Update value" onClick={() => open(<ValueForm p={raw(p.id)} />)}><Pencil /></button>}</td>
                </tr>
              );
            })}
            <tr className="sub"><td colSpan={2}>All shown</td><td className="r">{fmt(cost, cur)}</td><td className="r">{fmt(v, cur)}</td><td className={`r ${v - cost < 0 ? 'neg' : 'up'}`}>{signed(v - cost, cur)}</td><td className="r">{fmt(l, cur)}</td><td className="r">{fmt(o, cur)}</td><td className="r">{fmt(nw, cur)}</td><td /></tr>
          </tbody>
        </table></div>
      </section>
    </View>
  );
}
