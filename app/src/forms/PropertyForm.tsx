import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmt, owed, paid, pay, t, todayISO, type Letting, type Property, type Stage, prefixOf } from '@keyring/shared';
import { useStore } from '../data/Store';
import { changeCurrency, saveProperty } from '../data/write';
import { DForm, errorText } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { toast } from '../ui/Toast';
import { MoneyField, toCents } from './fields';
import { COMMON } from './PortfolioForm';


/** Add or edit a property. Only the name is needed; the other fields follow the stage, as in the prototype. */
export function PropertyForm({ p }: { p?: Property }) {
  const { portfolios, level, curOf, propCur, props, types, fx } = useStore(), nav = useNavigate();
  const pfs = portfolios.filter(f => level(f.id) >= 2);
  const [pf, setPf] = useState(p?.pf ?? pfs[0]?.id), [stage, setStage] = useState<Stage>(p?.stage ?? 'ready'), [letting, setLetting] = useState<Letting>(p?.letting ?? 'longterm');
  const [type, setType] = useState(p?.type ?? '');
  const [delivery, setDelivery] = useState(p?.delivery ?? ''), [leaseEnd, setLeaseEnd] = useState(p?.leaseEnd ?? '');
  // '' follows the portfolio's currency; a code gives the property its own.
  const [own, setOwn] = useState(p?.currency ?? ''), [convert, setConvert] = useState(true);
  const next = own || curOf(pf), was = p ? propCur(p) : next, changing = !!p && next !== was;
  const cur = changing && convert ? was : next, plan = stage === 'plan', reno = stage === 'reno';
  // Price, what is paid and what is left. A delivered property with nothing entered as paid is paid in full.
  const [priceIn, setPriceIn] = useState(p ? String(p.price / 100) : ''), [paidIn, setPaidIn] = useState(''), [restDue, setRestDue] = useState('');
  const left = plan || paidIn ? toCents(priceIn) - toCents(paidIn) : 0;
  const [hasLoan, setHasLoan] = useState((p?.loan ?? 0) > 0 || (p?.loanPay ?? 0) > 0);
  const curs = [...new Set([...COMMON, ...Object.keys(fx?.rates ?? {}).sort()])].filter(c => c !== curOf(pf));
  return (
    <DForm title={p ? t('Edit property') : t('Add property')} submit={p ? t('Save changes') : t('Add property')} onSubmit={async f => {
      const s = (k: string) => String(f.get(k) ?? '').trim(), name = s('name');
      if (!name) return t('Enter a name');
      const money = Object.fromEntries(['rent', 'adr', 'price', 'value', 'loan', 'loanPay', 'worksBudget', 'paidSoFar', 'deposit', 'payNow'].map(k => [k, toCents(f.get(k))]));
      if (Object.values(money).some(v => !(v >= 0))) return t('Amounts must be numbers, zero or more');
      const rentDay = s('rentDay') ? Number(s('rentDay')) : 1, rate = s('rate') ? Number(s('rate').replace(',', '.')) : 0, area = s('area') ? Number(s('area')) : undefined;
      if (!Number.isInteger(rentDay) || rentDay < 1 || rentDay > 28) return t('Rent due day is between 1 and 28');
      if (!(rate >= 0 && rate < 100)) return t('Interest rate is a percentage, like 3.5');
      if (area !== undefined && !(area > 0)) return t('Size is in square metres');
      const paidC = !plan && !s('paidSoFar') ? money.price : money.paidSoFar;
      if (!p?.sched && paidC > money.price) return t('Paid so far is more than the price');
      if (!p?.sched && !plan && paidC < money.price && !restDue) return t('Pick when the rest is due');
      const today = todayISO();
      let sched = p?.sched;
      // i18n-skip-next: stored in English, shown through t() like every other stored label
      if (!sched && (plan || paidC < money.price)) sched = [{ due: today, label: 'Paid so far', amount: paidC, paidAt: today }, { due: plan ? delivery : restDue, label: plan ? 'Rest on delivery' : 'Rest to pay', amount: money.price - paidC, paidAt: null }].filter(x => x.amount > 0 && x.due);
      if (money.payNow) try { sched = pay({ ...p!, sched }, money.payNow, today, cur); } catch (e) { return errorText(e); }
      if (p?.stage === 'plan' && !plan && sched?.some(x => !x.paidAt)) sched = sched.map(x => (x.paidAt ? x : { ...x, paidAt: today })); // delivered means the developer is paid
      // Next free number after the highest, so a deleted property never gives its code to a new one
      const pre = prefixOf(portfolios.find(x => x.id === pf)!.name), n = Math.max(0, ...props.filter(x => x.code.startsWith(pre + '-')).map(x => parseInt(x.code.slice(pre.length + 1)) || 0));
      const code = p?.code ?? `${pre}-${String(n + 1).padStart(2, '0')}`;
      const data: Omit<Property, 'id'> & { id?: string } = {
        ...p, pf, code, type: type || undefined, name, address: s('address') || undefined, city: s('city') || undefined, zip: s('zip') || undefined,
        // Converting keeps the old currency here; changeCurrency then converts the property and its records together.
        currency: changing && convert ? p!.currency : own || undefined, area, rooms: s('rooms') || undefined, stage, letting,
        rent: money.rent || undefined, rentDay, adr: money.adr || undefined, deposit: money.deposit || undefined, tenant: s('tenant') || undefined, leaseEnd: leaseEnd || undefined,
        price: money.price, value: money.value || money.price, valuedAt: p?.valuedAt ?? today, loan: hasLoan ? money.loan : 0, rate: hasLoan ? rate : 0, loanPay: hasLoan ? money.loanPay : 0,
        worksBudget: money.worksBudget || undefined, developer: plan ? s('developer') || undefined : p?.developer, delivery: plan ? delivery : p?.delivery, sched,
        vacantSince: letting === 'none' && stage === 'ready' ? p?.vacantSince ?? today : undefined, fixed: p?.fixed ?? {},
      };
      await saveProperty(data);
      if (changing && convert) try { await changeCurrency(p!.id, next); } catch (e) { return t('Details saved, but the currency did not change: {why}', { why: errorText(e) }); }
      toast(p ? t('Changes saved') : t('{code} added', { code }));
      if (!p) nav(`/properties/${encodeURIComponent(code)}`);
    }}>
      <label className="full">{t('Name')}<input className="ctl" name="name" required maxLength={80} defaultValue={p?.name} placeholder={t('Riad Zitoun, Flat in Alfama…')} /></label>
      <label className="full">{t('Street address')}<input className="ctl" name="address" maxLength={120} defaultValue={p?.address} /></label>
      <label>{t('Postcode')}<input className="ctl" name="zip" maxLength={12} defaultValue={p?.zip} /></label>
      <label>{t('City')}<input className="ctl" name="city" maxLength={40} defaultValue={p?.city} /></label>
      <label>{t('Portfolio')}<Dropdown label={t('Portfolio')} value={pf} onChange={setPf} disabled={!!p} options={pfs.map(f => ({ v: f.id, l: f.name, sub: f.currency }))} /></label>
      <label>{t('Stage')}<Dropdown label={t('Stage')} value={stage} onChange={v => setStage(v as Stage)} options={[
        { v: 'ready', l: t('Delivered'), sub: t('Yours and ready to use') }, { v: 'reno', l: t('Renovating'), sub: t('Delivered, works under way') }, { v: 'plan', l: t('Not delivered'), sub: t('Still paying the developer') }]} /></label>
      <label>{t('Rented as, or planned')}<Dropdown label={t('Rented as')} value={letting} onChange={v => setLetting(v as Letting)} options={[{ v: 'longterm', l: t('Long-term let') }, { v: 'holiday', l: t('Holiday let') }, { v: 'none', l: t('Not rented') }]} /></label>
      <MoneyField name="rent" label={letting === 'none' ? t('Asking rent a month') : t('Monthly rent')} cur={cur} value={p?.rent} hidden={letting === 'holiday'} />
      <MoneyField name="adr" label={t('Nightly rate')} cur={cur} value={p?.adr} hidden={letting !== 'holiday'} />
      <MoneyField name="price" label={t('Purchase price')} cur={cur} value={p?.price} onValue={setPriceIn} />
      {p?.sched ? <>
        <p>{t('{v1} paid, {v2} left to pay', { v1: fmt(paid(p), cur), v2: fmt(owed(p), cur) })}</p>
        {owed(p) > 0 && <MoneyField name="payNow" label={t('Add a payment made today')} cur={cur} />}
      </> : <>
        <MoneyField name="paidSoFar" label={t('Paid so far')} cur={cur} onValue={setPaidIn} />
        <label>{t('Left to pay')}<output className="ctl" aria-live="polite">{left >= 0 ? fmt(left, cur) : '—'}</output></label>
        {!plan && left > 0 && <label>{t('Rest due on')}<DatePicker label={t('Rest due on')} value={restDue} onChange={setRestDue} /></label>}
      </>}
      <label hidden={!plan}>{t('Expected delivery')}<DatePicker label={t('Expected delivery')} value={delivery} onChange={setDelivery} optional /></label>
      <label className="ck full"><input type="checkbox" checked={hasLoan} onChange={e => setHasLoan(e.target.checked)} /> {t('Has a loan')}</label>
      <MoneyField name="loan" label={t('Loan balance')} cur={cur} hidden={!hasLoan} value={p?.loan ?? 0} />
      <MoneyField name="loanPay" label={t('Loan payment a month')} cur={cur} hidden={!hasLoan} value={p?.loanPay ?? 0} />
      <label hidden={!hasLoan}>{t('Interest rate')}<span className="ctl affix"><input name="rate" type="text" inputMode="decimal" defaultValue={p?.rate ?? ''} aria-label={t('Interest rate in percent')} /><span className="muted">%</span></span></label>
      {/* What most properties need comes first; the rest waits under Other details */}
      <details className="full more-f">
        <summary>{t('Other details')}</summary>
        <div className="fields2">
          <label>{t('Type')}<Dropdown label={t('Type')} value={type} onChange={setType} options={[{ v: '', l: t('No type') }, ...types.map(t => ({ v: t.id, l: t.name }))]} /></label>
          <label>{t('Currency')}<Dropdown label={t('Currency')} value={own} onChange={setOwn} options={[{ v: '', l: curOf(pf), sub: t('Same as the portfolio') }, ...curs.map(c => ({ v: c, l: c }))]} /></label>
          {changing && (
            <fieldset className="full choice">
              <legend>{t('Amounts already recorded in {was}', { was })}</legend>
              <label><input type="radio" name="conv" checked={convert} onChange={() => setConvert(true)} /> {t('Convert them to {next} at today\'s rate', { next })}</label>
              <label><input type="radio" name="conv" checked={!convert} onChange={() => setConvert(false)} /> {t('Keep the figures, they were meant in {next}', { next })}</label>
            </fieldset>
          )}
          <MoneyField name="value" label={t('Current value')} cur={cur} value={p?.value} />
          <label>{t('Size')}<span className="ctl affix"><input name="area" type="text" inputMode="numeric" defaultValue={p?.area} aria-label={t('Size in square metres')} /><span className="muted">m²</span></span></label>
          <label>{t('Rooms')}<input className="ctl" name="rooms" maxLength={40} placeholder="2 bedrooms" defaultValue={p?.rooms} /></label>
          <label hidden={!plan}>{t('Developer')}<input className="ctl" name="developer" maxLength={60} defaultValue={p?.developer} /></label>
          <MoneyField name="worksBudget" label={t('Works budget')} cur={cur} value={p?.worksBudget} hidden={!reno} />
          <label hidden={letting !== 'longterm'}>{t('Rent due day')}<input className="ctl" name="rentDay" type="number" min={1} max={28} defaultValue={p?.rentDay ?? 1} /></label>
          <label hidden={letting !== 'longterm'}>{t('Tenant')}<input className="ctl" name="tenant" maxLength={60} defaultValue={p?.tenant} /></label>
          <label hidden={letting !== 'longterm'}>{t('Lease ends')}<DatePicker label={t('Lease ends')} value={leaseEnd} onChange={setLeaseEnd} optional /></label>
          <MoneyField name="deposit" label={t('Deposit held')} cur={cur} value={p?.deposit} hidden={letting !== 'longterm'} />
        </div>
      </details>
    </DForm>
  );
}
