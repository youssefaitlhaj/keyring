import { useState } from 'react';
import { Copy } from 'lucide-react';
import { t, MFULL, MN, addMonths, fmt, io, pl, signed, todayISO, txCsv, type Tx } from '@keyring/shared';
import { useStore } from '../data/Store';
import { useScope, FxNote } from '../data/scope';
import { Dropdown } from '../ui/Dropdown';
import { Empty, Head, Tag } from '../ui/bits';
import { Scope } from '../ui/Scope';
import { toast } from '../ui/Toast';
import { Ledger } from './Ledger';
import { AddTxButton, View } from './common';

type Y = { i: number; o: number; n: number };

export default function Money() {
  const s = useStore(), sc = useScope(), { props: ps, txs: T, cur } = sc;
  const [f, setF] = useState({ type: 'all', p: 'all', cat: 'all', m: 'all' });
  const today = todayISO(), last = addMonths(today.slice(0, 7), -1), months = +last.slice(5), year = today.slice(0, 4);
  const acts = <><Scope /><button className="btn" onClick={copy}><Copy />{t('Copy as CSV')}</button><AddTxButton /></>;
  // Filter the converted list for totals and the original one for rows, so each row keeps its own currency
  const keep = (t: Tx) => (f.type === 'all' || t.type === f.type) && (f.p === 'all' || t.propId === f.p) && (f.cat === 'all' || t.cat === f.cat) && (f.m === 'all' || t.date.startsWith(f.m));
  const ids = new Set(T.filter(keep).map(t => t.id)), rows = s.txs.filter(t => ids.has(t.id)), fs = io(T.filter(keep));
  async function copy() {
    const byId = Object.fromEntries(s.props.map(p => [p.id, p]));
    await navigator.clipboard.writeText(txCsv(rows, byId, s.curOf));
    toast(t('{length} transactions copied as CSV', { length: rows.length }));
  }
  if (sc.blocked) return <View><Head title={t('Money')}>{acts}</Head><FxNote scope={sc} /></View>;
  if (!ps.length) return <View><Head title={t('Money')}>{acts}</Head><Empty>{t('No properties to show.')}</Empty></View>;

  const row = (key: string, name: React.ReactNode, y: Y, v: number, cls = '') => (
    <tr key={key} className={cls}><td>{name}</td><td className="r">{fmt(y.i, cur)}</td><td className="r">{fmt(y.o, cur)}</td>
      <td className={`r ${y.n < 0 ? 'neg' : ''}`}>{signed(y.n, cur)}</td><td className="r">{v ? (((y.n * 12) / months / v) * 100).toFixed(1).replace('-', '−') + '%' : 'n/a'}</td></tr>
  );
  const tot = { i: 0, o: 0, n: 0, v: 0 }, body: React.ReactNode[] = [];
  for (const pf of s.portfolios) {
    const fp = ps.filter(p => p.pf === pf.id);
    if (!fp.length) continue;
    const sub = { i: 0, o: 0, n: 0 }, val = fp.reduce((a, p) => a + (p.stage === 'ready' ? p.value : 0), 0);
    body.push(<tr key={pf.id} className="grp"><td colSpan={5}>{pf.name}</td></tr>);
    for (const p of fp) {
      const y = pl(T.filter(t => t.propId === p.id), today);
      sub.i += y.i; sub.o += y.o; sub.n += y.n;
      body.push(row(p.id, <div className="pn"><Tag code={p.code} />{p.name}</div>, y, p.stage === 'ready' ? p.value : 0));
    }
    tot.i += sub.i; tot.o += sub.o; tot.n += sub.n; tot.v += val;
    body.push(row(pf.id + '-t', t('{name} total', { name: pf.name }), sub, val, 'sub'));
  }
  const cats = [...new Set(T.map(t => t.cat))].sort(), set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  return (
    <View>
      <Head title={t('Money')} sub={t('Profit and loss per property, then every transaction. Net counts the full loan instalment as money out, so it is the cash you actually keep')}>{acts}</Head>
      <FxNote scope={sc} />
      <section className="card" style={{ marginBottom: 12 }}>
        <div className="ch"><h2>{t('Profit and loss, Jan to')} {MN[months - 1]} {last.slice(0, 4)}</h2><span className="sub">{t('Net yield is annualised net on current value')}</span></div>
        <div className="scroll"><table className="tbl pl" style={{ minWidth: 640 }}>
          <thead><tr><th>{t('Property')}</th><th className="r">{t('Income')}</th><th className="r">{t('Expenses')}</th><th className="r">{t('Net')}</th><th className="r">{t('Net yield')}</th></tr></thead>
          <tbody>{body}{row('all', t('All shown'), tot, tot.v, 'sub')}</tbody>
        </table></div>
      </section>
      <section className="card ledger">
        <div className="ch"><h2>{t('Transactions')}</h2><div className="totals"><span>{t('In')} <b>{fmt(fs.i, cur)}</b></span><span>{t('Out')} <b>{fmt(fs.o, cur)}</b></span><span>{t('Net')} <b className={fs.n < 0 ? 'neg' : ''}>{signed(fs.n, cur)}</b></span></div></div>
        <div className="filters">
          <Dropdown label={t('Type')} value={f.type} onChange={set('type')} options={[{ v: 'all', l: t('Income and expenses') }, { v: 'in', l: t('Income') }, { v: 'out', l: t('Expenses') }]} />
          <Dropdown label={t('Property')} value={f.p} onChange={set('p')} options={[{ v: 'all', l: t('All properties') }, ...ps.map(p => ({ v: p.id, l: `${p.code} ${p.name}` }))]} />
          <Dropdown label={t('Category')} value={f.cat} onChange={set('cat')} options={[{ v: 'all', l: t('All categories') }, ...cats.map(c => ({ v: c, l: t(c) }))]} />
          <Dropdown label={t('Month')} value={f.m} onChange={set('m')} options={[{ v: 'all', l: t('All of {year}', { year }) }, ...MFULL.map((m, i) => ({ v: `${year}-${String(i + 1).padStart(2, '0')}`, l: `${m} ${year}` }))]} />
        </div>
        <Ledger txs={rows} showProp />
      </section>
    </View>
  );
}
