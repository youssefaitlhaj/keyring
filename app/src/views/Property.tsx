import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRightLeft, Eye, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import {
  addMonths, days, fdate, fmon, fmt, grossYield, io, monthName, nextInst, occupancy, overdue, owed, paid, pl, series,
  short, signed, status, todayISO, viaRole, worth, type Property as P,
} from '@keyring/shared';
import { useStore } from '../data/Store';
import { deleteBooking, deleteProperty, markPaid } from '../data/write';
import { CashChart } from '../ui/CashChart';
import { DForm, useDialog, errorText } from '../ui/Dialog';
import { Facade } from '../ui/Facade';
import { Empty, Stat, pct } from '../ui/bits';
import { toast } from '../ui/Toast';
import { PropertyForm } from '../forms/PropertyForm';
import { MoveForm } from '../forms/MoveForm';
import { BookingForm } from '../forms/BookingForm';
import { Ledger } from './Ledger';
import { DocTable } from './Documents';
import { UploadForm } from '../forms/UploadForm';
import { ActPill, Act, AddTxButton, LV, lockTip, useLabel, View } from './common';

const Dl = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="dl">{rows.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

function Schedule({ p, cur, locked }: { p: P; cur: string; locked: boolean }) {
  const pd = paid(p), n = nextInst(p), f = pd / (p.price || 1), today = todayISO();
  return (
    <section className="card">
      <div className="ch"><h2>Payments to the developer</h2><span className="sub">{fmt(pd, cur)} of {fmt(p.price, cur)} paid</span></div>
      <div className="prog" role="img" aria-label={`${pct(f)} of the price paid`}><b style={{ width: `${Math.min(100, f * 100)}%` }} /></div>
      <table className="tbl stack" style={{ marginTop: 16 }}>
        <thead><tr><th>Due</th><th>Milestone</th><th className="r">Amount</th><th>Status</th><th><span className="vh">Actions</span></th></tr></thead>
        <tbody>{(p.sched ?? []).map((s, i) => {
          const d = days(today, s.due);
          return (
            <tr key={i}>
              <td className="nw">{fdate(s.due)}</td><td>{s.label}</td><td className="r">{fmt(s.amount, cur)}</td>
              <td className="nw">{s.paidAt ? <span className="st ok">Paid {fdate(s.paidAt)}</span> : d < 0 ? <span className="st bad">{-d} days late</span> : <span className={`st${d <= 60 ? ' warn' : ''}`}>In {d} days</span>}</td>
              <td className="r">{s === n && !locked && <button className="btn sm" onClick={() => markPaid(p, i).then(() => toast(`${s.label} marked paid`), e => toast(errorText(e)))}>Mark paid</button>}</td>
            </tr>
          );
        })}</tbody>
      </table>
      <p className="note">Payments toward the price stay out of income and expenses. They become equity, not costs.</p>
    </section>
  );
}

export default function Property() {
  const { code = '' } = useParams(), s = useStore(), { open } = useDialog(), nav = useNavigate();
  const [tab, setTab] = useState('summary');
  const p = s.prop(code);
  const back = <Link className="back" to="/properties"><ArrowLeft />Properties</Link>;
  if (!p) return <View>{back}<Empty>This property doesn't exist, or its portfolio is hidden for your roles.</Empty></View>;

  const cur = s.curOf(p.pf), lv = s.level(p.pf), locked = lv < 2, tip = lockTip(s.pfName(p.pf), lv), today = todayISO(), last = addMonths(today.slice(0, 7), -1);
  const T = s.txs.filter(t => t.propId === p.id), stays = s.bookings.filter(b => b.propId === p.id).sort((a, b) => b.checkIn.localeCompare(a.checkIn));
  const docs = s.docs.filter(d => d.propId === p.id), log = s.activity.filter(a => a.propId === p.id);
  const [tone, text] = status(p, s.txs, today, () => cur, s.bookings), holiday = p.stage === 'ready' && p.letting === 'holiday';
  const tabs: [string, string, number?][] = [['summary', 'Summary'], ['money', 'Money'], ...(holiday ? [['stays', 'Stays', stays.length] as [string, string, number]] : []), ['docs', 'Documents', docs.length], ['activity', 'Activity']];
  const del = () => open(
    <DForm title={`Delete ${p.code}?`} submit="Delete property" danger onSubmit={async () => { await deleteProperty(p.id); toast(`${p.code} deleted`); nav('/properties'); }}>
      <p className="sec">This removes {p.name} with its {T.length} transactions, {stays.length} stays and {docs.length} documents. The activity log keeps a record.</p>
    </DForm>,
  );

  const top = (
    <>
      {back}
      <div className="phero">
        <div>
          <div className="pn"><span className="tag">{p.code}</span><span className={`st ${tone}`}>{text}</span><ActPill p={p} /></div>
          <h1>{p.name}</h1>
          <p>{s.typeName(p.type)} · {p.zip} {p.city} · {s.pfName(p.pf)} · {useLabel(p)}</p>
          <div className="acts">
            {locked && <span className="badge"><Eye />View only</span>}
            <AddTxButton prop={p} label={p.stage === 'ready' ? 'Add transaction' : 'Add expense'} />
            <Act ok={!locked} tip={tip} onClick={() => open(<PropertyForm p={p} />)}><Pencil />Edit details</Act>
            {lv === 3 && <Act ok={s.portfolios.some(f => f.id !== p.pf && s.live(f.id) && s.level(f.id) === 3)} tip="You need Full access on another portfolio" onClick={() => open(<MoveForm p={p} />)}><ArrowRightLeft />Move to another portfolio</Act>}
            {lv === 3 && <button className="btn ghost danger" onClick={del}><Trash2 />Delete</button>}
          </div>
        </div>
        <div className="facade"><Facade p={p} lit={occupancy(p, s.bookings, last) ?? 0} /></div>
      </div>
      <div className="tabs" role="tablist">
        {tabs.map(([k, n, c]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{n}{c !== undefined && <> <span className="muted">{c}</span></>}</button>)}
      </div>
    </>
  );

  if (tab === 'money') {
    const y = io(T, today.slice(0, 4));
    return <View>{top}<section className="card"><div className="toolbar"><div className="totals"><span>In <b>{fmt(y.i, cur)}</b></span><span>Out <b>{fmt(y.o, cur)}</b></span><span>Net <b className={y.n < 0 ? 'neg' : ''}>{signed(y.n, cur)}</b></span><span className="muted">{today.slice(0, 4)} to date</span></div></div><Ledger txs={T} showProp={false} /></section></View>;
  }
  if (tab === 'stays') return (
    <View>{top}
      <section className="card">
        <div className="ch"><h2>Guest stays</h2><Act className="btn sm" ok={!locked} tip={tip} onClick={() => open(<BookingForm p={p} />)}><Plus />Add stay</Act></div>
        {stays.length ? (
          <table className="tbl stack"><thead><tr><th>Check-in</th><th>Guest</th><th className="r">Nights</th><th className="r">Payout</th><th><span className="vh">Actions</span></th></tr></thead>
            <tbody>{stays.map(b => (
              <tr key={b.id}><td className="nw">{fdate(b.checkIn)}</td><td>{b.guest}</td><td className="r">{b.nights}</td><td className="r">{fmt(b.payout, cur)}</td>
                <td className="r">{lv === 3 && <button className="ib" aria-label="Delete stay" onClick={() => deleteBooking(b.id).then(() => toast('Stay deleted. Its payout stays in Money'))}><Trash2 /></button>}</td></tr>
            ))}</tbody></table>
        ) : <p className="sec">No stays recorded yet</p>}
      </section>
    </View>
  );
  if (tab === 'docs') return (
    <View>{top}<section className="card">
      <div className="ch"><h2>Documents</h2><Act className="btn sm" ok={!locked} tip={tip} onClick={() => open(<UploadForm props={[p]} />)}><Upload />Upload</Act></div>
      <DocTable docs={docs} showProp={false} />
    </section></View>
  );
  if (tab === 'activity') return (
    <View>{top}<section className="card">{log.length ? <div className="log">{log.map(x => <div key={x.id}><time>{x.at ? x.at.toDate().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Just now'}</time><span><b style={{ fontWeight: 600 }}>{x.name}</b> {x.text}</span></div>)}</div> : <p className="sec">No changes recorded yet</p>}</section></View>
  );

  const nw = worth(p), access: [string, ReactNode] = ['Your access', <>{LV[lv]} <span className="muted">via {viaRole(s.me?.roles ?? [], Object.fromEntries(s.roles.map(r => [r.id, r])), p.pf)}</span></>];
  const base: [string, ReactNode][] = [['Address', `${p.name}, ${p.zip ?? ''} ${p.city}`], ['Size', `${p.area ? p.area + ' m²' : 'Not set'}${p.rooms ? ' · ' + p.rooms : ''}`], access];
  if (p.stage === 'plan') {
    const pd = paid(p), ow = owed(p), n = nextInst(p), nd = n ? days(today, n.due) : 0, dv = p.delivery ? days(today, p.delivery) : null;
    return (
      <View>{top}
        <div className="figs">
          <Stat k="Estimated value" v={short(p.value, cur)} d={`Contract ${short(p.price, cur)}, ${signed(p.value - p.price, cur)}`} />
          <Stat k="Net worth" v={short(nw, cur)} d={`Value minus ${short(ow, cur)} still due`} />
          <Stat k="Paid so far" v={short(pd, cur)} d={`${pct(pd / (p.price || 1))} of the contract price`} />
          <Stat k="Next payment" v={n ? fmt(n.amount, cur) : 'None'} d={n ? `${fdate(n.due)}, ${nd < 0 ? `${-nd} days late` : `in ${nd} days`}` : 'Everything is paid'} />
          <Stat k="Costs so far" v={fmt(io(T).o, cur)} d="Fees and extras, on top of the price" />
          <Stat k="Delivery" v={p.delivery ? fmon(p.delivery) : 'Not set'} d={dv === null ? 'Add it in Edit details' : dv >= 0 ? `In about ${Math.max(1, Math.round(dv / 30.4))} months` : 'Date has passed'} />
        </div>
        <div className="g2"><Schedule p={p} cur={cur} locked={locked} />
          <section className="card"><div className="ch"><h2>Purchase</h2></div>
            <Dl rows={[['Developer', p.developer || 'Not set'], ['Contract signed', p.signedAt ? fdate(p.signedAt) : 'Not set'], ['Expected delivery', p.delivery ? fdate(p.delivery) : 'Not set'], ['Planned use', useLabel(p)]]} />
            <div className="hr" /><Dl rows={base} />
          </section>
        </div>
      </View>
    );
  }
  const yn = pl(T, today), gy = grossYield(p, T, today), lm = io(T, last), spent = io(T.filter(t => t.cat === 'Renovation')).o;
  const next = s.bookings.filter(b => b.propId === p.id && b.checkIn >= today).sort((a, b) => a.checkIn.localeCompare(b.checkIn))[0];
  const ten: [string, ReactNode][] = p.stage === 'reno' ? [['Works budget', fmt(p.worksBudget ?? 0, cur)], ['Spent', fmt(spent, cur)]]
    : p.letting === 'longterm' ? [['Tenant', p.tenant || 'Not set'], ['Rent', `${fmt(p.rent ?? 0, cur)} a month, due on day ${p.rentDay ?? 1}`], ['Lease ends', p.leaseEnd ? <>{fdate(p.leaseEnd)} <span className="muted">in {days(today, p.leaseEnd)} days</span></> : 'Not set'], ['Deposit held', fmt(p.deposit ?? 0, cur)], ['Rent status', overdue(p, s.txs, today) ? <span className="neg">{monthName(today.slice(0, 7))} not received</span> : 'Paid to date']]
    : p.letting === 'holiday' ? [['Nightly rate', fmt(p.adr ?? 0, cur)], [`Booked ${monthName(last)}`, pct(occupancy(p, s.bookings, last) ?? 0)], ['Next guest', next ? `${next.guest}, ${fdate(next.checkIn)}` : 'None booked']]
    : [['Asking rent', `${fmt(p.rent ?? 0, cur)} a month`], ['Vacant since', p.vacantSince ? fdate(p.vacantSince) : 'Not set'], ['Rent missed so far', fmt((p.rent ?? 0) * Math.max(1, Math.ceil(days(p.vacantSince ?? today, today) / 30)), cur)]];
  return (
    <View>{top}
      <div className="figs">
        <Stat k="Current value" v={short(p.value, cur)} d={`Bought for ${short(p.price, cur)}, ${signed(p.value - p.price, cur)}`} />
        <Stat k="Net worth" v={short(nw, cur)} d={`${p.value ? pct(nw / p.value) : '0%'} of value, after the loan`} />
        <Stat k="Loan balance" v={p.loan ? short(p.loan, cur) : 'None'} d={p.loan ? `${p.rate ?? 0}% · ${fmt(p.loanPay, cur)} a month` : 'Owned outright'} />
        <Stat k={`Net ${monthName(last)}`} v={signed(lm.n, cur)} d={`In ${fmt(lm.i, cur)}, out ${fmt(lm.o, cur)}`} />
        <Stat k="Net this year" v={signed(yn.n, cur)} d={`${fmt(yn.i, cur)} in, ${fmt(yn.o, cur)} out`} />
        <Stat k="Gross yield" v={gy === null ? 'n/a' : (gy * 100).toFixed(1) + '%'} d="Income this year, annualised, on current value" />
      </div>
      <div className="g2">
        <section className="card"><div className="ch"><h2>Net cash by month</h2><span className="sub">{today.slice(0, 4)}</span></div><CashChart data={series(T, +today.slice(0, 4))} kind="net" cur={cur} current={today.slice(0, 7)} /></section>
        <section className="card">
          <div className="ch"><h2>{p.stage === 'reno' ? 'Works' : p.letting === 'holiday' ? 'Bookings' : 'Tenancy'}</h2></div>
          {p.stage === 'reno' && <div className="prog" style={{ marginBottom: 16 }} role="img" aria-label={`${pct(spent / (p.worksBudget || 1))} of the works budget spent`}><b style={{ width: `${Math.min(100, (spent / (p.worksBudget || 1)) * 100)}%` }} /></div>}
          <Dl rows={ten} /><div className="hr" /><Dl rows={base} />
        </section>
      </div>
    </View>
  );
}
