import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Camera, ChevronDown, ExternalLink, UserPlus } from 'lucide-react';
import { addDays, days, fmon, fmt, t, todayISO, prefixOf, type Letting, type Property, type Stage } from '@keyring/shared';
import { useStore } from '../data/Store';
import { addBooking, changeCurrency, saveProperty, setPhoto, tenantName, updateBooking } from '../data/write';
import { REQUIRED, clearMark, errorText, markMissing, useDialog } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { Empty } from '../ui/bits';
import { usePhoto } from '../ui/Facade';
import { toast } from '../ui/Toast';
import { MoneyField, SITES, linkProblem, toCents } from '../forms/fields';
import { COMMON } from '../forms/PortfolioForm';
import { TenantForm } from '../forms/TenantForm';
import { LET, STAGE, View, addressOf } from './common';

const LEGACY = '~'; // a tenant typed as a name before tenants had their own records

/** One collapsible part of the form. Every part starts open; closing one keeps its values. */
const Sec = ({ id, title, sub, children }: { id: string; title: string; sub?: string; children: ReactNode }) => (
  <details className="card psec" id={id} open>
    <summary><span><b>{title}</b>{sub && <small>{sub}</small>}</span><ChevronDown /></summary>
    <div className="fields pfields">{children}</div>
  </details>
);

/** Add a property (/properties/new) or edit one (/properties/:code/edit), on a page of its own. */
export default function PropertyEdit() {
  const { code } = useParams(), s = useStore(), p = code ? s.prop(code) : undefined;
  if (code && !p) return <View><Link className="back" to="/properties"><ArrowLeft />{t('Properties')}</Link><Empty>{t('This property doesn\'t exist, or its portfolio is hidden for your roles.')}</Empty></View>;
  if (p && s.level(p.pf) < 2) return <View><Link className="back" to={`/properties/${encodeURIComponent(p.code)}`}><ArrowLeft />{p.name}</Link><Empty>{t('Your access to {name} is {v1}', { name: s.pfName(p.pf), v1: t('View') })}</Empty></View>;
  return <EditForm key={p?.id ?? 'new'} p={p} />;
}

function EditForm({ p }: { p?: Property }) {
  const { portfolios, level, curOf, propCur, props, types, fx, tenants, bookings } = useStore(), nav = useNavigate(), { open } = useDialog();
  const pfs = portfolios.filter(f => level(f.id) >= 2), today = todayISO();
  const [pf, setPf] = useState(p?.pf ?? pfs[0]?.id), [stage, setStage] = useState<Stage>(p?.stage ?? 'ready'), [letting, setLetting] = useState<Letting>(p?.letting ?? 'longterm');
  const [type, setType] = useState(p?.type ?? '');
  // A picture chosen here is saved with the rest: a File to set, null to remove, undefined to keep.
  const [pic, setPic] = useState<File | null>(), stored = usePhoto(p?.photo), [preview, setPreview] = useState('');
  const choosePic = (f: File | null) => { if (preview) URL.revokeObjectURL(preview); setPreview(f ? URL.createObjectURL(f) : ''); setPic(f); };
  const shown = pic === undefined ? stored : preview;
  const [delivery, setDelivery] = useState(p?.delivery ?? ''), [signedAt, setSignedAt] = useState(p?.signedAt ?? '');
  const [leaseStart, setLeaseStart] = useState(p?.leaseStart ?? ''), [leaseEnd, setLeaseEnd] = useState(p?.leaseEnd ?? ''), [vacant, setVacant] = useState(p?.vacantSince ?? '');
  const [loanStart, setLoanStart] = useState(p?.loanStart ?? ''), [loanEnd, setLoanEnd] = useState(p?.loanEnd ?? '');
  const [tenant, setTenant] = useState(p?.tenantId ?? (p?.tenant ? LEGACY : ''));
  // '' follows the portfolio's currency; a code gives the property its own.
  const [own, setOwn] = useState(p?.currency ?? ''), [convert, setConvert] = useState(true);
  const next = own || curOf(pf), was = p ? propCur(p) : next, changing = !!p && next !== was;
  const cur = changing && convert ? was : next, plan = stage === 'plan', reno = stage === 'reno';
  // A new property says what is paid; after that, payments are on its Money tab.
  const [priceIn, setPriceIn] = useState(''), [paidIn, setPaidIn] = useState(''), [restDue, setRestDue] = useState('');
  const left = plan || paidIn ? toCents(priceIn) - toCents(paidIn) : 0;
  const [hasLoan, setHasLoan] = useState((p?.loan ?? 0) > 0 || (p?.loanPay ?? 0) > 0);
  // The stay going on now, or the next one: edited here, or added when a guest is filled in.
  const stay = p && bookings.filter(b => b.propId === p.id && addDays(b.checkIn, b.nights) >= today).sort((a, b) => a.checkIn.localeCompare(b.checkIn))[0];
  const [checkIn, setCheckIn] = useState(stay?.checkIn ?? ''), [checkOut, setCheckOut] = useState(stay ? addDays(stay.checkIn, stay.nights) : ''), [site, setSite] = useState(stay?.site ?? '');
  // Stays can load a moment after the page: take the stay's values when it arrives.
  const [stayId, setStayId] = useState(stay?.id);
  if (stay?.id !== stayId) { setStayId(stay?.id); setCheckIn(stay?.checkIn ?? ''); setCheckOut(stay ? addDays(stay.checkIn, stay.nights) : ''); setSite(stay?.site ?? ''); }
  const curs = [...new Set([...COMMON, ...Object.keys(fx?.rates ?? {}).sort()])].filter(c => c !== curOf(pf));
  const mine = tenants.filter(x => x.pf === pf);
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const back = p ? `/properties/${encodeURIComponent(p.code)}` : '/properties';
  const show = (id: string) => { const d = document.getElementById(id) as HTMLDetailsElement | null; if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };

  const save = async (f: FormData) => {
    const sv = (k: string) => String(f.get(k) ?? '').trim(), name = sv('name');
    if (!name) return t('Enter a name');
    const money = Object.fromEntries(['rent', 'adr', 'price', 'value', 'loan', 'loanPay', 'borrowed', 'worksBudget', 'paidSoFar', 'deposit', 'cleaningFee'].map(k => [k, toCents(f.get(k))]));
    if (Object.values(money).some(v => !(v >= 0))) return t('Amounts must be numbers, zero or more');
    const rentDay = sv('rentDay') ? Number(sv('rentDay')) : 1, rate = sv('rate') ? Number(sv('rate').replace(',', '.')) : 0, area = sv('area') ? Number(sv('area')) : undefined;
    if (!Number.isInteger(rentDay) || rentDay < 1 || rentDay > 28) return t('Rent due day is between 1 and 28');
    if (!(rate >= 0 && rate < 100)) return t('Interest rate is a percentage, like 3.5');
    if (area !== undefined && !(area > 0)) return t('Size is in square metres');
    if (leaseStart && leaseEnd && leaseEnd < leaseStart) return t('The lease ends before it starts');
    if (hasLoan && loanStart && loanEnd && loanEnd < loanStart) return t('The last loan payment is before the first');
    let sched = p?.sched;
    if (!p) {
      const paidC = !plan && !sv('paidSoFar') ? money.price : money.paidSoFar;
      if (paidC > money.price) return t('Paid so far is more than the price');
      if (!plan && paidC < money.price && !restDue) return t('Pick when the rest is due');
      // i18n-skip-next: stored in English, shown through t() like every other stored label
      if (plan || paidC < money.price) sched = [{ due: today, label: 'Paid so far', amount: paidC, paidAt: today }, { due: plan ? delivery : restDue, label: plan ? 'Rest on delivery' : 'Rest to pay', amount: money.price - paidC, paidAt: null }].filter(x => x.amount > 0 && x.due);
    }
    if (p?.stage === 'plan' && !plan && sched?.some(x => !x.paidAt)) sched = sched.map(x => (x.paidAt ? x : { ...x, paidAt: today })); // delivered means the developer is paid
    // A stay needs a guest and both dates; a half-filled one says what is missing rather than being dropped.
    const holiday = letting === 'holiday' && stage === 'ready', guest = sv('guest'), link = sv('link');
    const nights = checkIn && checkOut ? days(checkIn, checkOut) : 0, stayOn = holiday && (guest || checkIn || checkOut || link);
    if (stayOn && !guest) return t('Enter the guest name');
    if (stayOn && !nights) return t('Pick the check-in and check-out dates');
    if (stayOn && (nights < 1 || nights > 365)) return t('Check-out is 1 to 365 nights after check-in');
    const bad = stayOn ? linkProblem(link) : '';
    if (bad) return bad;
    const longterm = letting === 'longterm', tn = mine.find(x => x.id === tenant);
    // Next free number after the highest, so a deleted property never gives its code to a new one
    const pre = prefixOf(portfolios.find(x => x.id === pf)!.name), n = Math.max(0, ...props.filter(x => x.code.startsWith(pre + '-')).map(x => parseInt(x.code.slice(pre.length + 1)) || 0));
    const code = p?.code ?? `${pre}-${String(n + 1).padStart(2, '0')}`;
    const data: Omit<Property, 'id'> & { id?: string } = {
      ...p, pf, code, type: type || undefined, name, address: sv('address') || undefined, city: sv('city') || undefined, zip: sv('zip') || undefined,
      // Converting keeps the old currency here; changeCurrency then converts the property and its records together.
      currency: changing && convert ? p!.currency : own || undefined, area, rooms: sv('rooms') || undefined, stage, letting,
      rent: letting !== 'holiday' ? money.rent || undefined : p?.rent, rentDay, adr: letting === 'holiday' ? money.adr || undefined : p?.adr, cleaningFee: letting === 'holiday' ? money.cleaningFee || undefined : p?.cleaningFee,
      deposit: longterm ? money.deposit || undefined : undefined, leaseStart: longterm ? leaseStart || undefined : undefined, leaseEnd: longterm ? leaseEnd || undefined : undefined,
      tenantId: longterm && tn ? tn.id : undefined, tenant: !longterm ? undefined : tn ? tenantName(tn) : tenant === LEGACY ? p?.tenant : undefined,
      price: money.price, value: money.value || money.price, valuedAt: p?.valuedAt ?? today,
      loan: hasLoan ? money.loan : 0, rate: hasLoan ? rate : 0, loanPay: hasLoan ? money.loanPay : 0, lender: hasLoan ? sv('lender') || undefined : undefined,
      borrowed: hasLoan ? money.borrowed || undefined : undefined, loanStart: hasLoan ? loanStart || undefined : undefined, loanEnd: hasLoan ? loanEnd || undefined : undefined,
      worksBudget: reno ? money.worksBudget || undefined : p?.worksBudget, developer: plan ? sv('developer') || undefined : p?.developer, signedAt: plan ? signedAt || undefined : p?.signedAt, delivery: plan ? delivery || undefined : p?.delivery, sched,
      vacantSince: letting === 'none' && stage === 'ready' ? vacant || p?.vacantSince || today : undefined, fixed: p?.fixed ?? {},
    };
    const id = await saveProperty(data);
    if (pic !== undefined) try { await setPhoto({ ...data, id } as Property, pic); } catch (e) { return t('Details saved, but not the picture: {why}', { why: errorText(e) }); }
    if (stayOn) {
      const b = { guest, checkIn, nights, site, link };
      if (stay) { if (stay.guest !== guest || stay.checkIn !== checkIn || stay.nights !== nights || (stay.site ?? '') !== site || (stay.link ?? '') !== link) await updateBooking(stay.id, b); }
      else await addBooking({ ...data, id } as Property, { ...b, payout: 0, site: site || undefined, link: link || undefined }, checkOut);
    }
    if (changing && convert) try { await changeCurrency(p!.id, next); } catch (e) { return t('Details saved, but the currency did not change: {why}', { why: errorText(e) }); }
    toast(p ? t('Changes saved') : t('{code} added', { code }));
    nav(`/properties/${encodeURIComponent(code)}`, { replace: true });
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErr('');
    const el = e.currentTarget;
    const fail = (m: string) => {
      setErr(m);
      // The field at fault may sit in a closed part, or far up the page.
      const bad = el.querySelector<HTMLElement>('[aria-invalid=true]');
      if (bad) { const d = bad.closest('details'); if (d) d.open = true; bad.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    };
    if (markMissing(el)) return fail(REQUIRED);
    setBusy(true);
    try { const r = await save(new FormData(el)); if (r) fail(r); } catch (x) { fail(errorText(x)); } finally { setBusy(false); }
  };

  const secs: [string, string][] = [['ps-details', t('Details')], ...(plan ? [['ps-plan', t('Off-plan purchase')] as [string, string]] : []), ['ps-loan', t('Loan')], ['ps-rent', t('Renting')]];
  const rentSub = letting === 'longterm' ? [LET.longterm, tenant && tenant !== LEGACY ? tenantName(mine.find(x => x.id === tenant) ?? { first: '', last: '' }) : p?.tenant].filter(Boolean).join(' · ')
    : letting === 'holiday' ? [LET.holiday, stay && `${stay.guest}${stay.site ? ` · ${t(stay.site)}` : ''}`].filter(Boolean).join(' · ') : LET.none;
  return (
    <View>
      <form className="pedit" onSubmit={submit} onInput={clearMark} onChange={clearMark} noValidate>
        <div className="pe-top">
          <div>
            <Link className="back" to={back}><ArrowLeft />{p ? p.name : t('Properties')}</Link>
            <h1>{p ? t('Edit {name}', { name: p.name }) : t('Add property')}</h1>
          </div>
          <div className="pe-bar">
            <p className="err" role="alert">{err}</p>
            <button type="button" className="btn ghost" onClick={() => nav(back)}>{t('Cancel')}</button>
            <button className="btn pri" disabled={busy} aria-busy={busy}>{p ? t('Save changes') : t('Add property')}</button>
          </div>
        </div>
        <div className="pe-body">
          <nav className="pe-nav" aria-label={t('Parts of the form')}>
            {secs.map(([id, n]) => <button key={id} type="button" onClick={() => show(id)}>{n}</button>)}
            {p && <p className="muted">{t('What is paid and left to pay is on the property\'s Money tab, where every payment can be changed or deleted.')}</p>}
          </nav>
          <div className="pe-secs">
            <Sec id="ps-details" title={t('Details')} sub={[addressOf(p ?? ({} as Property)), STAGE[stage]].filter(Boolean).join(' · ')}>
              <div className="full pic">
                <span className="pic-img">{shown ? <img src={shown} alt="" /> : <Camera />}</span>
                <span className="pic-t"><b>{t('Picture')}</b><small className="muted">{t('Shown on the property and in the list. A phone offers its camera too')}</small>
                  <span className="pic-acts">
                    <label className="btn sm">{shown ? t('Replace') : t('Choose a picture')}<input type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) choosePic(f); }} /></label>
                    {shown && <button type="button" className="btn sm ghost danger" onClick={() => choosePic(null)}>{t('Remove')}</button>}
                  </span>
                </span>
              </div>
              <label className="full">{t('Name')}<input className="ctl" name="name" required maxLength={80} defaultValue={p?.name} placeholder={t('Riad Zitoun, Flat in Alfama…')} /></label>
              <label className="w2">{t('Street address')}<input className="ctl" name="address" maxLength={120} defaultValue={p?.address} /></label>
              <label>{t('Postcode')}<input className="ctl" name="zip" maxLength={12} defaultValue={p?.zip} /></label>
              <label>{t('City')}<input className="ctl" name="city" maxLength={40} defaultValue={p?.city} /></label>
              <label>{t('Portfolio')}<Dropdown label={t('Portfolio')} value={pf} onChange={v => { setPf(v); setTenant(''); }} disabled={!!p} options={pfs.map(f => ({ v: f.id, l: f.name, sub: f.currency }))} /></label>
              <label>{t('Stage')}<Dropdown label={t('Stage')} value={stage} onChange={v => setStage(v as Stage)} options={[
                { v: 'ready', l: t('Delivered'), sub: t('Yours and ready to use') }, { v: 'reno', l: t('Renovating'), sub: t('Delivered, works under way') }, { v: 'plan', l: t('Not delivered'), sub: t('Still paying the developer') }]} /></label>
              <label>{t('Type')}<Dropdown label={t('Type')} value={type} onChange={setType} options={[{ v: '', l: t('No type') }, ...types.map(x => ({ v: x.id, l: x.name }))]} /></label>
              <label>{t('Currency')}<Dropdown label={t('Currency')} value={own} onChange={setOwn} options={[{ v: '', l: curOf(pf), sub: t('Same as the portfolio') }, ...curs.map(c => ({ v: c, l: c }))]} /></label>
              {changing && (
                <fieldset className="full choice">
                  <legend>{t('Amounts already recorded in {was}', { was })}</legend>
                  <label><input type="radio" name="conv" checked={convert} onChange={() => setConvert(true)} /> {t('Convert them to {next} at today\'s rate', { next })}</label>
                  <label><input type="radio" name="conv" checked={!convert} onChange={() => setConvert(false)} /> {t('Keep the figures, they were meant in {next}', { next })}</label>
                </fieldset>
              )}
              <label>{t('Rooms')}<input className="ctl" name="rooms" maxLength={40} placeholder="2 bedrooms" defaultValue={p?.rooms} /></label>
              <label>{t('Size')}<span className="ctl affix"><input name="area" type="text" inputMode="numeric" defaultValue={p?.area} aria-label={t('Size in square metres')} /><span className="muted">m²</span></span></label>
              <MoneyField name="price" label={t('Purchase price')} cur={cur} value={p?.price} onValue={setPriceIn} />
              <MoneyField name="value" label={t('Current value')} cur={cur} value={p?.value} />
              {reno && <MoneyField name="worksBudget" label={t('Works budget')} cur={cur} value={p?.worksBudget} />}
              {!p && <>
                <MoneyField name="paidSoFar" label={t('Paid so far')} cur={cur} onValue={setPaidIn} />
                <label>{t('Left to pay')}<output className="ctl" aria-live="polite">{left >= 0 ? fmt(left, cur) : '—'}</output></label>
                {!plan && left > 0 && <label>{t('Rest due on')}<DatePicker label={t('Rest due on')} value={restDue} onChange={setRestDue} /></label>}
              </>}
            </Sec>

            {plan && (
              <Sec id="ps-plan" title={t('Off-plan purchase')} sub={[p?.developer, delivery && t('delivery {v1}', { v1: fmon(delivery) })].filter(Boolean).join(' · ')}>
                <label className="w2">{t('Developer')}<input className="ctl" name="developer" maxLength={60} defaultValue={p?.developer} /></label>
                <label>{t('Contract signed')}<DatePicker label={t('Contract signed')} value={signedAt} onChange={setSignedAt} max={today} optional /></label>
                <label>{t('Expected delivery')}<DatePicker label={t('Expected delivery')} value={delivery} onChange={setDelivery} optional /></label>
              </Sec>
            )}

            <Sec id="ps-loan" title={t('Loan')} sub={hasLoan ? [p?.lender, p?.loanPay && t('{v1} a month', { v1: fmt(p.loanPay, cur) })].filter(Boolean).join(' · ') : t('No loan')}>
              <label className="sw full"><input type="checkbox" role="switch" checked={hasLoan} onChange={e => setHasLoan(e.target.checked)} />{t('Has a loan')}</label>
              {hasLoan && <>
                <label className="w2">{t('Lender')}<input className="ctl" name="lender" maxLength={100} defaultValue={p?.lender} placeholder={t('Bank name')} /></label>
                <MoneyField name="borrowed" label={t('Amount borrowed')} cur={cur} value={p?.borrowed} />
                <MoneyField name="loan" label={t('Left to repay')} cur={cur} value={p?.loan ?? 0} />
                <MoneyField name="loanPay" label={t('Monthly payment')} cur={cur} value={p?.loanPay ?? 0} />
                <label>{t('Interest rate')}<span className="ctl affix"><input name="rate" type="text" inputMode="decimal" defaultValue={p?.rate ?? ''} aria-label={t('Interest rate in percent')} /><span className="muted">%</span></span></label>
                <label>{t('First payment')}<DatePicker label={t('First payment')} value={loanStart} onChange={setLoanStart} optional /></label>
                <label>{t('Last payment')}<DatePicker label={t('Last payment')} value={loanEnd} onChange={setLoanEnd} optional /></label>
              </>}
            </Sec>

            <Sec id="ps-rent" title={t('Renting')} sub={rentSub}>
              <div className="full">
                <span className="flbl" id="rent-as">{plan || reno ? t('Rented as, or planned') : t('Rented as')}</span>
                <div className="seg wide" role="group" aria-labelledby="rent-as">
                  {(['longterm', 'holiday', 'none'] as const).map(k => <button key={k} type="button" aria-pressed={letting === k} onClick={() => setLetting(k)}>{LET[k]}</button>)}
                </div>
              </div>
              {letting === 'longterm' && <>
                <div className="w2 tpick">
                  <label>{t('Tenant')}<Dropdown label={t('Tenant')} value={tenant} onChange={setTenant} options={[
                    { v: '', l: t('No tenant') }, ...(p?.tenant && !p.tenantId ? [{ v: LEGACY, l: p.tenant, sub: t('Not in Tenants yet') }] : []), ...mine.map(x => ({ v: x.id, l: tenantName(x), sub: x.phone }))]} /></label>
                  <button type="button" className="btn" onClick={() => open(<TenantForm pf={pf} onSaved={setTenant} />)}><UserPlus />{t('New tenant')}</button>
                </div>
                <MoneyField name="rent" label={t('Monthly rent')} cur={cur} value={p?.rent} />
                <label>{t('Rent due day')}<input className="ctl" name="rentDay" type="number" inputMode="numeric" min={1} max={28} defaultValue={p?.rentDay ?? 1} /></label>
                <label>{t('Lease starts')}<DatePicker label={t('Lease starts')} value={leaseStart} onChange={setLeaseStart} optional /></label>
                <label>{t('Lease ends')}<DatePicker label={t('Lease ends')} value={leaseEnd} onChange={setLeaseEnd} min={leaseStart || undefined} optional /></label>
                <MoneyField name="deposit" label={t('Deposit held')} cur={cur} value={p?.deposit} />
              </>}
              {letting === 'holiday' && <>
                <MoneyField name="adr" label={t('Nightly rate')} cur={cur} value={p?.adr} />
                <MoneyField name="cleaningFee" label={t('Cleaning fee')} cur={cur} value={p?.cleaningFee} />
                {stage === 'ready' && <>
                  <p className="full fsec">{stay ? (stay.checkIn <= today ? t('Staying now') : t('Next stay')) : t('Next stay')}<span className="muted"> · {t('All stays are on the Stays tab')}</span></p>
                  <label className="w2">{t('Guest')}<input className="ctl" name="guest" maxLength={100} defaultValue={stay?.guest} /></label>
                  <label>{t('Booked on')}<Dropdown label={t('Booked on')} value={site} onChange={setSite} options={[{ v: '', l: t('Not set') }, ...SITES.map(x => ({ v: x, l: t(x) }))]} /></label>
                  <span aria-hidden="true" className="pfill" />
                  <label>{t('Check-in')}<DatePicker label={t('Check-in')} value={checkIn} onChange={setCheckIn} optional /></label>
                  <label>{t('Check-out')}<DatePicker label={t('Check-out')} value={checkOut} onChange={setCheckOut} min={checkIn || undefined} optional /></label>
                  <div className="full">
                    <label htmlFor="pe-link" className="flbl">{t('Link to the reservation')}</label>
                    <div className="linkrow"><input id="pe-link" className="ctl" name="link" type="url" inputMode="url" maxLength={500} placeholder="https://" defaultValue={stay?.link} />
                      {stay?.link && <a className="btn" href={stay.link} target="_blank" rel="noopener noreferrer"><ExternalLink />{t('Open')}</a>}</div>
                  </div>
                </>}
              </>}
              {letting === 'none' && <>
                <MoneyField name="rent" label={t('Asking rent a month')} cur={cur} value={p?.rent} />
                {stage === 'ready' && <label>{t('Empty since')}<DatePicker label={t('Empty since')} value={vacant} onChange={setVacant} max={today} optional /></label>}
              </>}
            </Sec>
          </div>
        </div>
      </form>
    </View>
  );
}
