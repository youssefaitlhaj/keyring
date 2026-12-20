import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRightLeft, Camera, Ellipsis, ExternalLink, Eye, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import {
  t, addMonths, days, fdate, fmon, fmt, grossYield, io, monthName, nextInst, occupancy, overdue, owed, paid, pl, series,
  rentDueDate, short, signed, status, todayISO, viaRole, worth, type Property as P,
} from '@keyring/shared';
import { useStore } from '../data/Store';
import { addTx, deleteBooking, deleteProperty, markPaid, setPhoto } from '../data/write';
import { CashChart } from '../ui/CashChart';
import { DForm, useDialog, errorText } from '../ui/Dialog';
import { PropPicture } from '../ui/Facade';
import { Empty, Stat, pct } from '../ui/bits';
import { toast } from '../ui/Toast';
import { MoveForm } from '../forms/MoveForm';
import { BookingForm } from '../forms/BookingForm';
import { Ledger } from './Ledger';
import { DocTable } from './Documents';
import { UploadForm } from '../forms/UploadForm';
import { DeletePayment, PaymentForm } from '../forms/PaymentForm';
import { ActPill, Act, AddTxButton, LV, addressOf, lockTip, useLabel, View } from './common';

const RENT = 'Rent'; // i18n-skip: a stored category
const Dl = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="dl">{rows.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

function Schedule({ p, cur, lv }: { p: P; cur: string; lv: number }) {
  const { open } = useDialog(), locked = lv < 2, pd = paid(p), n = nextInst(p), f = pd / (p.price || 1), today = todayISO();
  return (
    <section className="card">
      <div className="ch"><h2>{p.stage === 'plan' ? t('Payments to the developer') : t('Payments toward the price')}</h2><span className="sub">{fmt(pd, cur)} {t('of')} {fmt(p.price, cur)} {t('paid')}</span>{owed(p) > 0 && <AddTxButton prop={p} label={t('Add payment')} className="btn sm" quick pay />}</div>
      <div className="prog" role="img" aria-label={t('{v1} of the price paid', { v1: pct(f) })}><b style={{ width: `${Math.min(100, f * 100)}%` }} /></div>
      <table className="tbl stack" style={{ marginTop: 16 }}>
        <thead><tr><th>{t('Due')}</th><th>{t('Milestone')}</th><th className="r">{t('Amount')}</th><th>{t('Status')}</th><th><span className="vh">{t('Actions')}</span></th></tr></thead>
        <tbody>{(p.sched ?? []).map((s, i) => {
          const d = days(today, s.due);
          return (
            <tr key={i}>
              <td className="nw">{fdate(s.due)}</td><td>{t(s.label)}</td><td className="r">{fmt(s.amount, cur)}</td>
              <td className="nw">{s.paidAt ? <span className="st ok">{t('Paid')} {fdate(s.paidAt)}</span> : d < 0 ? <span className="st bad">{-d} {t('days late')}</span> : <span className={`st${d <= 60 ? ' warn' : ''}`}>{t('In')} {d} {t('days')}</span>}</td>
              <td className="r nw">
                {s === n && !locked && <button className="btn sm" onClick={() => markPaid(p, i).then(() => toast(t('{label} marked paid', { label: t(s.label) })), e => toast(errorText(e)))}>{t('Mark paid')}</button>}
                {s.paidAt && !locked && <button className="ib" aria-label={t('Edit payment')} onClick={() => open(<PaymentForm p={p} i={i} />)}><Pencil /></button>}
                {s.paidAt && lv === 3 && <button className="ib" aria-label={t('Delete payment')} onClick={() => open(<DeletePayment p={p} i={i} />)}><Trash2 /></button>}
              </td>
            </tr>
          );
        })}</tbody>
      </table>
      <p className="note">{t('Payments toward the price stay out of income and expenses. They become equity, not costs.')}</p>
    </section>
  );
}

export default function Property() {
  const { code = '' } = useParams(), s = useStore(), { open } = useDialog(), nav = useNavigate();
  const [tab, setTab] = useState('summary'), [busy, setBusy] = useState(false);
  const p = s.prop(code);
  const back = <Link className="back" to="/properties"><ArrowLeft />{t('Properties')}</Link>;
  if (!p) return <View>{back}<Empty>{t('This property doesn\'t exist, or its portfolio is hidden for your roles.')}</Empty></View>;

  const cur = s.propCur(p), lv = s.level(p.pf), locked = lv < 2, tip = lockTip(s.pfName(p.pf), lv), today = todayISO(), last = addMonths(today.slice(0, 7), -1);
  const T = s.txs.filter(t => t.propId === p.id), stays = s.bookings.filter(b => b.propId === p.id).sort((a, b) => b.checkIn.localeCompare(a.checkIn));
  const docs = s.docs.filter(d => d.propId === p.id), log = s.activity.filter(a => a.propId === p.id);
  const [tone, text] = status(p, s.txs, today, () => cur, s.bookings), holiday = p.stage === 'ready' && p.letting === 'holiday';
  const tabs: [string, string, number?][] = [['summary', t('Summary')], ['money', t('Money')], ...(holiday ? [['stays', t('Stays'), stays.length] as [string, string, number]] : []), ['docs', t('Documents'), docs.length], ['activity', t('Activity')]];
  const del = () => open(
    <DForm title={t('Delete {code}?', { code: p.code })} submit={t('Delete property')} danger onSubmit={async () => { await deleteProperty(p.id); toast(t('{name} deleted', { name: p.code })); nav('/properties'); }}>
      <p className="sec">{t('This removes')} {p.name} {t('with its')} {T.length} {t('transactions,')} {stays.length} {t('stays and')} {docs.length} {t('documents. The activity log keeps a record.')}</p>
    </DForm>,
  );

  const picture = (f: File) => { setBusy(true); setPhoto(p, f).then(() => toast(t('Picture saved')), e => toast(errorText(e))).finally(() => setBusy(false)); };
  // Rent that is late gets a banner with a one-tap way to record it.
  const late = overdue(p, s.txs, today) && (p.rent ?? 0) > 0, dueOn = rentDueDate(p, today);
  const received = () => addTx(p, { date: today, type: 'in', cat: RENT, amount: p.rent!, note: '' })
    .then(() => toast(t('{amount} rent recorded for {code}', { amount: fmt(p.rent!, cur), code: p.code })), e => toast(errorText(e)));
  const top = (
    <>
      <div className="ptop">{back}<button type="button" className="ib pmore" popoverTarget="pacts" aria-label={t('More actions')}><Ellipsis /></button></div>
      <div className="phero">
        <div>
          <div className="pn"><span className="tag">{p.code}</span><span className={`st ${tone}`}>{text}</span><ActPill p={p} /></div>
          <h1>{p.name}</h1>
          <p>{[addressOf(p), p.type && s.typeName(p.type), s.pfName(p.pf), useLabel(p)].filter(Boolean).join(' · ')}</p>
          {/* A row of buttons on a computer; on a phone the … button opens them as a sheet */}
          <div className="acts pacts" id="pacts" popover="auto">
            {locked && <span className="badge"><Eye />{t('View only')}</span>}
            <AddTxButton prop={p} label={p.stage === 'ready' ? t('Add transaction') : t('Add expense')} />
            <Act ok={!locked} tip={tip} onClick={() => nav(`/properties/${encodeURIComponent(p.code)}/edit`)}><Pencil />{t('Edit details')}</Act>
            {lv === 3 && <Act ok={s.portfolios.some(f => f.id !== p.pf && s.live(f.id) && s.level(f.id) === 3)} tip={t('You need Full access on another portfolio')} onClick={() => open(<MoveForm p={p} />)}><ArrowRightLeft />{t('Move to another portfolio')}</Act>}
            {lv === 3 && <button className="btn ghost danger" onClick={del}><Trash2 />{t('Delete')}</button>}
          </div>
        </div>
        <div className={`facade${p.photo ? ' has-photo' : ''}`}>
          <PropPicture p={p} lit={occupancy(p, s.bookings, last) ?? 0} />
          {/* On a phone the file picker offers the camera or the library */}
          {!locked && <label className="ib photo-btn" aria-busy={busy}><Camera />
            <input type="file" accept="image/*" aria-label={p.photo ? t('Change picture') : t('Add a picture')} className="vh" disabled={busy} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) picture(f); }} />
          </label>}
        </div>
      </div>
      {late && (
        <section className="due" role="status">
          <div><b>{t('Rent not received')}</b><span>{t('{amount} was due on {date} from {tenant}, {n} days ago', { amount: fmt(p.rent!, cur), date: fdate(dueOn), tenant: p.tenant || t('the tenant'), n: days(dueOn, today) })}</span></div>
          {!locked && <button type="button" className="btn pri" onClick={received}>{t('Mark {amount} as received', { amount: fmt(p.rent!, cur) })}</button>}
        </section>
      )}
      <div className="tabs" role="tablist">
        {tabs.map(([k, n, c]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{n}{c !== undefined && <> <span className="muted">{c}</span></>}</button>)}
      </div>
    </>
  );

  if (tab === 'money') {
    const y = io(T, today.slice(0, 4));
    return <View>{top}<section className="card"><div className="toolbar"><div className="totals"><span>{t('In')} <b>{fmt(y.i, cur)}</b></span><span>{t('Out')} <b>{fmt(y.o, cur)}</b></span><span>{t('Net')} <b className={y.n < 0 ? 'neg' : ''}>{signed(y.n, cur)}</b></span><span className="muted">{today.slice(0, 4)} {t('to date')}</span></div></div><Ledger txs={T} showProp={false} /></section>{!!p.sched?.length && <Schedule p={p} cur={cur} lv={lv} />}</View>;
  }
  if (tab === 'stays') return (
    <View>{top}
      <section className="card">
        <div className="ch"><h2>{t('Guest stays')}</h2><Act className="btn sm" ok={!locked} tip={tip} onClick={() => open(<BookingForm p={p} />)}><Plus />{t('Add stay')}</Act></div>
        {stays.length ? (
          <table className="tbl stack"><thead><tr><th>{t('Check-in')}</th><th>{t('Guest')}</th><th>{t('Booked on')}</th><th className="r">{t('Nights')}</th><th className="r">{t('Payout')}</th><th><span className="vh">{t('Actions')}</span></th></tr></thead>
            <tbody>{stays.map(b => (
              <tr key={b.id}><td className="nw">{fdate(b.checkIn)}</td><td>{b.guest}</td>
                <td>{b.link ? <a className="lnk" href={b.link} target="_blank" rel="noopener noreferrer">{t(b.site || 'Reservation')}<ExternalLink /></a> : b.site ? t(b.site) : <span className="muted">{t('Not set')}</span>}</td>
                <td className="r">{b.nights}</td><td className="r">{fmt(b.payout, cur)}</td>
                <td className="r nw">{!locked && <button className="ib" aria-label={t('Edit stay')} onClick={() => open(<BookingForm p={p} b={b} />)}><Pencil /></button>}
                  {lv === 3 && <button className="ib" aria-label={t('Delete stay')} onClick={() => deleteBooking(b.id).then(() => toast(t('Stay deleted. Its payout stays in Money')))}><Trash2 /></button>}</td></tr>
            ))}</tbody></table>
        ) : <p className="sec">{t('No stays recorded yet')}</p>}
      </section>
    </View>
  );
  if (tab === 'docs') return (
    <View>{top}<section className="card">
      <div className="ch"><h2>{t('Documents')}</h2><Act className="btn sm" ok={!locked} tip={tip} onClick={() => open(<UploadForm props={[p]} />)}><Upload />{t('Upload')}</Act></div>
      <DocTable docs={docs} showProp={false} />
    </section></View>
  );
  if (tab === 'activity') return (
    <View>{top}<section className="card">{log.length ? <div className="log">{log.map(x => <div key={x.id}><time>{x.at ? x.at.toDate().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : t('Just now')}</time><span><b style={{ fontWeight: 600 }}>{x.name}</b> {x.text}</span></div>)}</div> : <p className="sec">{t('No changes recorded yet')}</p>}</section></View>
  );

  const nw = worth(p), access: [string, ReactNode] = [t('Your access'), <>{LV[lv]} <span className="muted">{t('via')} {viaRole(s.me?.roles ?? [], Object.fromEntries(s.roles.map(r => [r.id, r])), p.pf)}</span></>];
  const base: [string, ReactNode][] = [[t('Address'), addressOf(p) || t('Not set')], [t('Currency'), cur], [t('Size'), `${p.area ? p.area + ' m²' : t('Not set')}${p.rooms ? ' · ' + p.rooms : ''}`], access];
  if (p.stage === 'plan') {
    const pd = paid(p), ow = owed(p), n = nextInst(p), nd = n ? days(today, n.due) : 0, dv = p.delivery ? days(today, p.delivery) : null;
    return (
      <View>{top}
        <div className="figs">
          <Stat k={t('Estimated value')} v={short(p.value, cur)} d={t('Contract {v1}, {v2}', { v1: short(p.price, cur), v2: signed(p.value - p.price, cur) })} />
          <Stat k={t('Net worth')} v={short(nw, cur)} d={t('Value minus {v1} still due', { v1: short(ow, cur) })} />
          <Stat k={t('Paid so far')} v={short(pd, cur)} d={t('{v1} of the contract price', { v1: pct(pd / (p.price || 1)) })} />
          <Stat k={t('Next payment')} v={n ? fmt(n.amount, cur) : t('None')} d={n ? `${fdate(n.due)}, ${nd < 0 ? t('{v1} days late', { v1: -nd }) : t('in {nd} days', { nd })}` : t('Everything is paid')} />
          <Stat k={t('Costs so far')} v={fmt(io(T).o, cur)} d={t('Fees and extras, on top of the price')} />
          <Stat k={t('Delivery')} v={p.delivery ? fmon(p.delivery) : t('Not set')} d={dv === null ? t('Add it in Edit details') : dv >= 0 ? t('In about {v1} months', { v1: Math.max(1, Math.round(dv / 30.4)) }) : t('Date has passed')} />
        </div>
        <div className="g2"><Schedule p={p} cur={cur} lv={lv} />
          <section className="card"><div className="ch"><h2>{t('Purchase')}</h2></div>
            <Dl rows={[[t('Developer'), p.developer || t('Not set')], [t('Contract signed'), p.signedAt ? fdate(p.signedAt) : t('Not set')], [t('Expected delivery'), p.delivery ? fdate(p.delivery) : t('Not set')], [t('Planned use'), useLabel(p)]]} />
            <div className="hr" /><Dl rows={base} />
          </section>
        </div>
      </View>
    );
  }
  const yn = pl(T, today), gy = grossYield(p, T, today), lm = io(T, last), spent = io(T.filter(t => t.cat === 'Renovation')).o;
  const tn = s.tenants.find(x => x.id === p.tenantId);
  const next = s.bookings.filter(b => b.propId === p.id && b.checkIn >= today).sort((a, b) => a.checkIn.localeCompare(b.checkIn))[0];
  const ten: [string, ReactNode][] = p.stage === 'reno' ? [[t('Works budget'), fmt(p.worksBudget ?? 0, cur)], [t('Spent'), fmt(spent, cur)]]
    : p.letting === 'longterm' ? [[t('Tenant'), tn ? <>{p.tenant}{tn.phone && <> · <a className="lnk" href={`tel:${tn.phone.replace(/[^+\d]/g, '')}`}>{tn.phone}</a></>}</> : p.tenant || t('Not set')], [t('Rent'), t('{v1} a month, due on day {v2}', { v1: fmt(p.rent ?? 0, cur), v2: p.rentDay ?? 1 })], [t('Lease ends'), p.leaseEnd ? <>{fdate(p.leaseEnd)} <span className="muted">{t('in')} {days(today, p.leaseEnd)} {t('days')}</span></> : t('Not set')], [t('Deposit held'), fmt(p.deposit ?? 0, cur)], [t('Rent status'), overdue(p, s.txs, today) ? <span className="neg">{monthName(today.slice(0, 7))} {t('not received')}</span> : t('Paid to date')]]
    : p.letting === 'holiday' ? [[t('Nightly rate'), fmt(p.adr ?? 0, cur)], ...(p.cleaningFee ? [[t('Cleaning fee'), fmt(p.cleaningFee, cur)] as [string, ReactNode]] : []), [t('Booked {v1}', { v1: monthName(last) }), pct(occupancy(p, s.bookings, last) ?? 0)], [t('Next guest'), next ? `${next.guest}, ${fdate(next.checkIn)}${next.site ? ` · ${t(next.site)}` : ''}` : t('None booked')]]
    : [[t('Asking rent'), t('{v1} a month', { v1: fmt(p.rent ?? 0, cur) })], [t('Vacant since'), p.vacantSince ? fdate(p.vacantSince) : t('Not set')], [t('Rent missed so far'), fmt((p.rent ?? 0) * Math.max(1, Math.ceil(days(p.vacantSince ?? today, today) / 30)), cur)]];
  return (
    <View>{top}
      <div className="figs">
        <Stat k={t('Current value')} v={short(p.value, cur)} d={t('Bought for {v1}, {v2}', { v1: short(p.price, cur), v2: signed(p.value - p.price, cur) })} />
        <Stat k={t('Net worth')} v={short(nw, cur)} d={t('{v1} of value, after the loan', { v1: p.value ? pct(nw / p.value) : '0%' })} />
        <Stat k={t('Loan balance')} v={p.loan ? short(p.loan, cur) : t('None')} d={p.loan ? t('{rate}% · {v1} a month', { rate: p.rate ?? 0, v1: fmt(p.loanPay, cur) }) : t('Owned outright')} />
        <Stat k={t('Net {v1}', { v1: monthName(last) })} v={signed(lm.n, cur)} d={t('In {v1}, out {v2}', { v1: fmt(lm.i, cur), v2: fmt(lm.o, cur) })} />
        <Stat k={t('Net this year')} v={signed(yn.n, cur)} d={t('{v1} in, {v2} out', { v1: fmt(yn.i, cur), v2: fmt(yn.o, cur) })} />
        <Stat k={t('Gross yield')} v={gy === null ? 'n/a' : (gy * 100).toFixed(1) + '%'} d={t('Income this year, annualised, on current value')} />
      </div>
      <div className="g2">
        <section className="card"><div className="ch"><h2>{t('Net cash by month')}</h2><span className="sub">{today.slice(0, 4)}</span></div><CashChart data={series(T, +today.slice(0, 4))} kind="net" cur={cur} current={today.slice(0, 7)} /></section>
        <section className="card">
          <div className="ch"><h2>{p.stage === 'reno' ? t('Works') : p.letting === 'holiday' ? t('Bookings') : t('Tenancy')}</h2></div>
          {p.stage === 'reno' && <div className="prog" style={{ marginBottom: 16 }} role="img" aria-label={t('{v1} of the works budget spent', { v1: pct(spent / (p.worksBudget || 1)) })}><b style={{ width: `${Math.min(100, (spent / (p.worksBudget || 1)) * 100)}%` }} /></div>}
          <Dl rows={ten} /><div className="hr" /><Dl rows={base} />
        </section>
      </div>
      {owed(p) > 0 && <Schedule p={p} cur={cur} lv={lv} />}
    </View>
  );
}
