import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LayoutGrid, List, Plus, Search } from 'lucide-react';
import { t, active, addMonths, fmon, grossYield, io, monthName, occupancy, owed, paid, pl, short, signed, status, todayISO, worth, type Booking, type Property, type Tx } from '@keyring/shared';
import { useStore } from '../data/Store';
import { useDialog } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { Facade } from '../ui/Facade';
import { Empty, Head, pct } from '../ui/bits';
import { Scope } from '../ui/Scope';
import { PropertyForm } from '../forms/PropertyForm';
import { ActPill, Act, STAGE, addressOf, useLabel, View } from './common';

const FILTERS = { All: () => true, Active: active, Inactive: (p: Property) => !active(p) } as const;

function Card({ p, T, bookings, cur, pfName }: { p: Property; T: Tx[]; bookings: Booking[]; cur: string; pfName: string }) {
  const { typeName } = useStore();
  const today = todayISO(), last = addMonths(today.slice(0, 7), -1), pt = T.filter(t => t.propId === p.id), n = io(pt, last).n, y = pl(pt, today).n;
  const [tone, text] = status(p, T, today, () => cur, bookings), gy = grossYield(p, T, today);
  const figs: [string, string, boolean?][] = p.stage === 'plan'
    ? [[t('Paid'), pct(paid(p) / (p.price || 1))], [t('Still to pay'), short(owed(p), cur)], [t('Delivery'), p.delivery ? fmon(p.delivery) : t('Not set')]]
    : [[t('Net {v1}', { v1: monthName(last).slice(0, 3) }), signed(n, cur), n < 0], [t('This year'), signed(y, cur), y < 0], [t('Gross yield'), gy === null ? 'n/a' : (gy * 100).toFixed(1) + '%']];
  return (
    <Link className="pcard" to={`/properties/${encodeURIComponent(p.code)}`}>
      <div className="facade"><Facade p={p} lit={occupancy(p, bookings, last) ?? 0} /><ActPill p={p} /></div>
      <div className="pbody">
        <div className="pn"><span className="tag">{p.code}</span><span className={`st ${tone}`}>{text}</span></div>
        <h3>{p.name}</h3>
        <div className="muted">{[addressOf(p), p.type && typeName(p.type), pfName, useLabel(p)].filter(Boolean).join(' · ')}</div>
        <div className="pfig">{figs.map(([k, v, ng]) => <div key={k}><span>{k}</span><b className={ng ? 'neg' : ''}>{v}</b></div>)}</div>
      </div>
    </Link>
  );
}

export default function Properties() {
  const s = useStore(), { open } = useDialog(), nav = useNavigate();
  const [act, setAct] = useState<keyof typeof FILTERS>('All' /* i18n-skip: a key */), [stage, setStage] = useState('all'), [type, setType] = useState('all'), [q, setQ] = useState(''), [view, setView] = useState<'cards' | 'list'>('cards');
  const all = s.props.filter(p => s.inScope(p.pf)), today = todayISO(), last = addMonths(today.slice(0, 7), -1), needle = q.trim().toLowerCase();
  const ps = all.filter(p => FILTERS[act](p) && (stage === 'all' || p.stage === stage) && (type === 'all' || p.type === type) && (!needle || `${p.code} ${p.name} ${addressOf(p)} ${p.tenant ?? ''}`.toLowerCase().includes(needle)));
  const canAdd = s.portfolios.some(f => s.inScope(f.id) && s.level(f.id) >= 2);
  return (
    <View>
      <Head title={t('Properties')} sub={t('{length} properties across {size} portfolios. A lit window means the place is earning this month, a crane means it is still being built', { length: all.length, size: new Set(all.map(p => p.pf)).size })}>
        <Scope />
        <Act className="btn pri" ok={canAdd} tip={s.live(s.scope) ? t('Your roles only allow viewing') : t('{v1} is archived', { v1: s.pfName(s.scope) })} onClick={() => open(<PropertyForm />)}><Plus />{t('Add property')}</Act>
      </Head>
      <div className="toolbar">
        <div className="acts">
          <div className="chips" role="group" aria-label={t('Filter by status')}>
            {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map(k => (
              <button key={k} className="chip" aria-pressed={act === k} onClick={() => setAct(k)}>{t(k)}<span className="n">{all.filter(FILTERS[k]).length}</span></button>
            ))}
          </div>
          <div style={{ width: 190 }}>
            <Dropdown label={t('Stage')} value={stage} onChange={setStage} options={[{ v: 'all', l: t('All stages') }, ...Object.entries(STAGE).map(([v, l]) => ({ v, l, sub: `${all.filter(p => p.stage === v).length} of ${all.length}` }))]} />
          </div>
          <div style={{ width: 190 }}>
            <Dropdown label={t('Type')} value={type} onChange={setType} options={[{ v: 'all', l: t('All types') }, ...s.types.map(t => ({ v: t.id, l: t.name, sub: `${all.filter(p => p.type === t.id).length} of ${all.length}` }))]} />
          </div>
        </div>
        <div className="acts">
          <label className="search"><Search /><span className="vh">{t('Search properties')}</span><input className="ctl" type="search" placeholder={t('Search')} value={q} onChange={e => setQ(e.target.value)} /></label>
          <div className="seg icons" role="group" aria-label={t('Layout')}>
            <button aria-pressed={view === 'cards'} aria-label={t('Cards')} data-tip={t('Cards')} onClick={() => setView('cards')}><LayoutGrid /></button>
            <button aria-pressed={view === 'list'} aria-label={t('List')} data-tip={t('List')} onClick={() => setView('list')}><List /></button>
          </div>
        </div>
      </div>
      {!ps.length ? <Empty>{t('No property matches. Clear the search or change the filters')}</Empty> : view === 'cards' ? (
        <div className="pgrid">{ps.map(p => <Card key={p.id} p={p} T={s.txs} bookings={s.bookings} cur={s.propCur(p)} pfName={s.pfName(p.pf)} />)}</div>
      ) : (
        <section className="card">
          <table className="tbl stack">
            <thead><tr><th>{t('Property')}</th><th>{t('Stage')}</th><th>{t('Status')}</th><th className="r">{t('Net')} {monthName(last)}</th><th className="r">{t('Net this year')}</th><th className="r">{t('Net worth')}</th></tr></thead>
            <tbody>{ps.map(p => {
              const c = s.propCur(p), pt = s.txs.filter(t => t.propId === p.id), n = io(pt, last).n, y = pl(pt, today).n, [tone, text] = status(p, s.txs, today, () => c, s.bookings);
              return (
                <tr key={p.id} className="go" onClick={e => !(e.target as Element).closest('a') && nav(`/properties/${encodeURIComponent(p.code)}`)}>
                  <td><div className="pn"><span className="tag">{p.code}</span><Link to={`/properties/${encodeURIComponent(p.code)}`}><b>{p.name}</b></Link></div><div className="muted" style={{ marginTop: 4 }}>{[addressOf(p), s.pfName(p.pf)].filter(Boolean).join(' · ')}</div></td>
                  <td>{STAGE[p.stage]}<div className="muted">{active(p) ? t('Active') : t('Inactive')} · {useLabel(p)}</div></td>
                  <td><span className={`st ${tone}`}>{text}</span></td>
                  <td className={`r ${n < 0 ? 'neg' : ''}`}>{signed(n, c)}</td>
                  <td className={`r ${y < 0 ? 'neg' : ''}`}>{signed(y, c)}</td>
                  <td className="r">{short(worth(p), c)}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </section>
      )}
    </View>
  );
}
