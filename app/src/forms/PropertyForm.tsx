import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { t, todayISO, type Letting, type Property, type Stage } from '@keyring/shared';
import { useStore } from '../data/Store';
import { saveProperty } from '../data/write';
import { DForm } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { toast } from '../ui/Toast';
import { MoneyField, toCents } from './fields';

const prefixOf = (name: string) => name.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');

/** Add or edit a property. Fields follow the stage, as in the prototype. */
export function PropertyForm({ p }: { p?: Property }) {
  const { portfolios, level, curOf, props, types } = useStore(), nav = useNavigate();
  const pfs = portfolios.filter(f => level(f.id) >= 2);
  const [pf, setPf] = useState(p?.pf ?? pfs[0]?.id), [stage, setStage] = useState<Stage>(p?.stage ?? 'ready'), [letting, setLetting] = useState<Letting>(p?.letting ?? 'longterm');
  const [type, setType] = useState(p?.type ?? '');
  const [delivery, setDelivery] = useState(p?.delivery ?? ''), [leaseEnd, setLeaseEnd] = useState(p?.leaseEnd ?? '');
  const cur = curOf(pf), plan = stage === 'plan', reno = stage === 'reno';
  return (
    <DForm title={p ? t('Edit property') : t('Add property')} submit={p ? t('Save changes') : t('Add property')} onSubmit={async f => {
      const s = (k: string) => String(f.get(k) ?? '').trim(), name = s('name'), city = s('city');
      if (!name || !city) return t('Address and city are required');
      const money = Object.fromEntries(['rent', 'adr', 'price', 'value', 'loan', 'loanPay', 'worksBudget', 'paidSoFar', 'deposit'].map(k => [k, toCents(f.get(k))]));
      if (Object.values(money).some(v => !(v >= 0))) return t('Amounts must be numbers, zero or more');
      const rentDay = s('rentDay') ? Number(s('rentDay')) : 1, rate = s('rate') ? Number(s('rate').replace(',', '.')) : 0, area = s('area') ? Number(s('area')) : undefined;
      if (!Number.isInteger(rentDay) || rentDay < 1 || rentDay > 28) return t('Rent due day is between 1 and 28');
      if (!(rate >= 0 && rate < 100)) return t('Interest rate is a percentage, like 3.5');
      if (area !== undefined && !(area > 0)) return t('Size is in square metres');
      if (plan && !delivery) return t('Add the expected delivery date');
      if (plan && !(money.price > 0)) return t('Enter the contract price');
      if (plan && !p?.sched && money.paidSoFar > money.price) return t('Paid so far is more than the price');
      if (!(money.value > 0) && !(money.price > 0)) return t('Enter the price or the current value');
      const today = todayISO();
      let sched = p?.sched;
      if (plan && !sched) sched = [{ due: today, label: t('Paid so far'), amount: money.paidSoFar, paidAt: today }, { due: delivery, label: t('Rest on delivery'), amount: money.price - money.paidSoFar, paidAt: null }].filter(x => x.amount > 0);
      if (!plan && sched?.some(x => !x.paidAt)) sched = sched.map(x => (x.paidAt ? x : { ...x, paidAt: today })); // delivered means the developer is paid
      // Next free number after the highest, so a deleted property never gives its code to a new one
      const pre = prefixOf(portfolios.find(x => x.id === pf)!.name), n = Math.max(0, ...props.filter(x => x.code.startsWith(pre + '-')).map(x => parseInt(x.code.slice(pre.length + 1)) || 0));
      const code = p?.code ?? `${pre}-${String(n + 1).padStart(2, '0')}`;
      const next: Omit<Property, 'id'> & { id?: string } = {
        ...p, pf, code, type: type || undefined, name, city, zip: s('zip') || undefined, area, rooms: s('rooms') || undefined, stage, letting,
        rent: money.rent || undefined, rentDay, adr: money.adr || undefined, deposit: money.deposit || undefined, tenant: s('tenant') || undefined, leaseEnd: leaseEnd || undefined,
        price: money.price, value: money.value || money.price, valuedAt: p?.valuedAt ?? today, loan: money.loan, rate, loanPay: money.loanPay,
        worksBudget: money.worksBudget || undefined, developer: plan ? s('developer') || undefined : p?.developer, delivery: plan ? delivery : p?.delivery, sched,
        vacantSince: letting === 'none' && stage === 'ready' ? p?.vacantSince ?? today : undefined, fixed: p?.fixed ?? {},
      };
      await saveProperty(next);
      toast(p ? t('Changes saved') : `${code} added`);
      if (!p) nav(`/properties/${encodeURIComponent(code)}`);
    }}>
      <label className="full">{t('Street address')}<input className="ctl" name="name" required maxLength={80} defaultValue={p?.name} /></label>
      <label>{t('Postcode')}<input className="ctl" name="zip" maxLength={12} defaultValue={p?.zip} /></label>
      <label>{t('City')}<input className="ctl" name="city" required maxLength={40} defaultValue={p?.city} /></label>
      <label>{t('Type')}<Dropdown label={t('Type')} required value={type} onChange={setType} options={types.map(t => ({ v: t.id, l: t.name }))} /></label>
      <label>{t('Portfolio')}<Dropdown label={t('Portfolio')} value={pf} onChange={setPf} disabled={!!p} options={pfs.map(f => ({ v: f.id, l: f.name, sub: f.currency }))} /></label>
      <label>{t('Stage')}<Dropdown label={t('Stage')} value={stage} onChange={v => setStage(v as Stage)} options={[
        { v: 'ready', l: t('Delivered'), sub: t('Yours and ready to use') }, { v: 'reno', l: t('Renovating'), sub: t('Delivered, works under way') }, { v: 'plan', l: t('Not delivered'), sub: t('Still paying the developer') }]} /></label>
      <label>{t('Rented as, or planned')}<Dropdown label={t('Rented as')} value={letting} onChange={v => setLetting(v as Letting)} options={[{ v: 'longterm', l: t('Long-term let') }, { v: 'holiday', l: t('Holiday let') }, { v: 'none', l: t('Not rented') }]} /></label>
      <label>{t('Size')}<span className="ctl affix"><input name="area" type="text" inputMode="numeric" defaultValue={p?.area} aria-label={t('Size in square metres')} /><span className="muted">m²</span></span></label>
      <label>{t('Rooms')}<input className="ctl" name="rooms" maxLength={40} placeholder="2 bedrooms" defaultValue={p?.rooms} /></label>
      <label hidden={!plan}>{t('Developer')}<input className="ctl" name="developer" maxLength={60} defaultValue={p?.developer} /></label>
      <label hidden={!plan}>{t('Expected delivery')}<DatePicker label={t('Expected delivery')} value={delivery} onChange={setDelivery} optional /></label>
      {!p?.sched && <MoneyField name="paidSoFar" label={t('Paid so far')} cur={cur} hidden={!plan} />}
      <MoneyField name="worksBudget" label={t('Works budget')} cur={cur} value={p?.worksBudget} hidden={!reno} />
      <MoneyField name="rent" label={letting === 'none' ? t('Asking rent a month') : t('Monthly rent')} cur={cur} value={p?.rent} hidden={letting === 'holiday'} />
      <label hidden={letting !== 'longterm'}>{t('Rent due day')}<input className="ctl" name="rentDay" type="number" min={1} max={28} defaultValue={p?.rentDay ?? 1} /></label>
      <MoneyField name="adr" label={t('Nightly rate')} cur={cur} value={p?.adr} hidden={letting !== 'holiday'} />
      <label hidden={letting !== 'longterm'}>{t('Tenant')}<input className="ctl" name="tenant" maxLength={60} defaultValue={p?.tenant} /></label>
      <label hidden={letting !== 'longterm'}>{t('Lease ends')}<DatePicker label={t('Lease ends')} value={leaseEnd} onChange={setLeaseEnd} optional /></label>
      <MoneyField name="deposit" label={t('Deposit held')} cur={cur} value={p?.deposit} hidden={letting !== 'longterm'} />
      <MoneyField name="price" label={t('Purchase or contract price')} cur={cur} value={p?.price} required />
      <MoneyField name="value" label={t('Current value')} cur={cur} value={p?.value} />
      <MoneyField name="loan" label={t('Loan balance')} cur={cur} value={p?.loan ?? 0} />
      <MoneyField name="loanPay" label={t('Loan payment a month')} cur={cur} value={p?.loanPay ?? 0} />
      <label>{t('Interest rate')}<span className="ctl affix"><input name="rate" type="text" inputMode="decimal" defaultValue={p?.rate ?? ''} aria-label={t('Interest rate in percent')} /><span className="muted">%</span></span></label>
    </DForm>
  );
}
