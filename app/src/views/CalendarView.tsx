import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { t, fdate, monthEvents, todayISO, type Ev, type EvKind, monthTitle, MFULL } from '@keyring/shared';
import { useStore } from '../data/Store';
import { Head } from '../ui/bits';
import { Dropdown } from '../ui/Dropdown';
import { MultiSelect } from '../ui/MultiSelect';
import { Scope } from '../ui/Scope';
import { View } from './common';

const KINDS: [EvKind, string][] = [['rent', t('Rent')], ['loan', t('Loan payments')], ['stay', t('Guest stays')], ['lease', t('Lease ends')], ['exp', t('Expiries')], ['buy', t('Purchase payments')]];
const DAYS = [t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat'), t('Sun')];

export default function CalendarView() {
  const s = useStore(), today = todayISO();
  const [ym, setYm] = useState({ y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 }), [sel, setSel] = useState(today);
  const [kinds, setKinds] = useState(new Set<EvKind>(KINDS.map(k => k[0])));
  const ps = s.props.filter(p => s.inScope(p.pf)), code = (id: string) => s.props.find(p => p.id === id);
  const E = monthEvents(ps, s.txs, s.bookings, s.docs, ym.y, ym.m, today, s.curOf).filter(e => kinds.has(e.kind === 'over' ? 'rent' : e.kind));
  const by: Record<string, Ev[]> = {};
  for (const e of E) (by[e.date] ??= []).push(e);
  const start = (new Date(Date.UTC(ym.y, ym.m, 1)).getUTCDay() + 6) % 7, dim = new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate(), n = Math.ceil((start + dim) / 7) * 7;
  const go = (d: number) => {
    if (!d) { setYm({ y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 }); setSel(today); return; }
    const t = new Date(Date.UTC(ym.y, ym.m + d, 1));
    setYm({ y: t.getUTCFullYear(), m: t.getUTCMonth() }); setSel(t.toISOString().slice(0, 10));
  };
  // Jump straight to a month and year; the selected day moves to its first.
  const pick = (y: number, m: number) => { setYm({ y, m }); setSel(`${y}-${String(m + 1).padStart(2, '0')}-01`); };
  const y0 = +today.slice(0, 4), years = Array.from({ length: 21 }, (_, i) => String(y0 - 10 + i));
  const toggle = (k: EvKind) => { const x = new Set(kinds); if (x.has(k)) x.delete(k); else x.add(k); setKinds(x); };
  const picked = by[sel] ?? [];
  return (
    <View>
      <Head title={monthTitle(ym.m, ym.y)}>
        <Scope />
        <div className="ympick">
          <Dropdown label={t('Month')} value={String(ym.m)} onChange={v => pick(ym.y, +v)} options={MFULL.map((n, i) => ({ v: String(i), l: n[0].toUpperCase() + n.slice(1) }))} />
          <Dropdown label={t('Year')} value={String(ym.y)} onChange={v => pick(+v, ym.m)} options={(years.includes(String(ym.y)) ? years : [String(ym.y), ...years]).map(y => ({ v: y, l: y }))} />
        </div>
        <div className="seg">
          <button onClick={() => go(-1)} aria-label={t('Previous month')}><ChevronLeft /></button>
          <button onClick={() => go(0)}>{t('Today')}</button>
          <button onClick={() => go(1)} aria-label={t('Next month')}><ChevronRight /></button>
        </div>
      </Head>
      <div className="toolbar"><div className="chips web-only">
        {KINDS.map(([k, l]) => <button key={k} className="chip tog" aria-pressed={kinds.has(k)} onClick={() => toggle(k)}><i className={`dot ${k}`} />{l}</button>)}
      </div>
      {/* On a phone the six kinds fold into one list where several can be ticked */}
      <div className="phone-only cal-kinds"><MultiSelect label={t('Show')} all={t('All events')} value={KINDS.map(k => k[0]).filter(k => kinds.has(k))} onChange={v => setKinds(new Set(v as EvKind[]))}
        options={KINDS.map(([v, l]) => ({ v, l, html: <><i className={`dot ${v}`} />{l}</> }))} /></div></div>
      <div className="g2">
        <section className="card" style={{ padding: 16 }}>
          <div className="cw">{DAYS.map(d => <span key={d}>{d}</span>)}</div>
          <div className="cg">{Array.from({ length: n }, (_, i) => {
            const d = new Date(Date.UTC(ym.y, ym.m, 1 - start + i)), iso = d.toISOString().slice(0, 10), ev = by[iso] ?? [];
            return (
              <button key={iso} type="button" className={`cday${d.getUTCMonth() !== ym.m ? ' out' : ''}${iso === today ? ' today' : ''}`} aria-pressed={iso === sel} aria-label={t('{date}, {n} items', { date: fdate(iso), n: ev.length })} onClick={() => setSel(iso)}>
                <span className="dnum">{d.getUTCDate()}</span>
                <span className="evs">{ev.slice(0, 3).map((e, j) => <span key={j} className={`ev ${e.kind}`} title={e.text}>{code(e.propId)?.code} {e.label}</span>)}{ev.length > 3 && <span className="more-ev">{ev.length - 3} {t('more')}</span>}</span>
                <span className="dots">{ev.slice(0, 4).map((e, j) => <i key={j} className={`dot ${e.kind}`} />)}</span>
              </button>
            );
          })}</div>
        </section>
        <section className="card">
          <div className="ch"><h2>{fdate(sel)}</h2><span className="sub">{picked.length} {picked.length === 1 ? 'item' : 'items'}</span></div>
          {picked.length ? <div className="agenda">{picked.map((e, i) => {
            const p = code(e.propId)!;
            return <Link key={i} to={`/properties/${encodeURIComponent(p.code)}`}><i className={`dot ${e.kind}`} /><div><div className="t">{e.text}</div><div className="m">{p.name}</div></div><span className="tag">{p.code}</span></Link>;
          })}</div> : <p className="sec">{t('Nothing due on this day. Pick another day in the month')}</p>}
        </section>
      </div>
    </View>
  );
}
