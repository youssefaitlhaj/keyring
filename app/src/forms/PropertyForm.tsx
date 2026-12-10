import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { todayISO, type Letting, type Property, type Stage } from '@keyring/shared';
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
    <DForm title={p ? 'Edit property' : 'Add property'} submit={p ? 'Save changes' : 'Add property'} onSubmit={async f => {
      const s = (k: string) => String(f.get(k) ?? '').trim(), name = s('name'), city = s('city');
      if (!name || !city) return 'Address and city are required';
      const money = Object.fromEntries(['rent', 'adr', 'price', 'value', 'loan', 'loanPay', 'worksBudget', 'paidSoFar', 'deposit'].map(k => [k, toCents(f.get(k))]));
      if (Object.values(money).some(v => !(v >= 0))) return 'Amounts must be numbers, zero or more';
      const rentDay = s('rentDay') ? Number(s('rentDay')) : 1, rate = s('rate') ? Number(s('rate').replace(',', '.')) : 0, area = s('area') ? Number(s('area')) : undefined;
      if (!Number.isInteger(rentDay) || rentDay < 1 || rentDay > 28) return 'Rent due day is between 1 and 28';
      if (!(rate >= 0 && rate < 100)) return 'Interest rate is a percentage, like 3.5';
      if (area !== undefined && !(area > 0)) return 'Size is in square metres';
      if (plan && !delivery) return 'Add the expected delivery date';
      if (plan && !(money.price > 0)) return 'Enter the contract price';
      if (plan && !p?.sched && money.paidSoFar > money.price) return 'Paid so far is more than the price';
      if (!(money.value > 0) && !(money.price > 0)) return 'Enter the price or the current value';
      const today = todayISO();
      let sched = p?.sched;
      if (plan && !sched) sched = [{ due: today, label: 'Paid so far', amount: money.paidSoFar, paidAt: today }, { due: delivery, label: 'Rest on delivery', amount: money.price - money.paidSoFar, paidAt: null }].filter(x => x.amount > 0);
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
      toast(p ? 'Changes saved' : `${code} added`);
      if (!p) nav(`/properties/${encodeURIComponent(code)}`);
    }}>
      <label className="full">Street address<input className="ctl" name="name" required maxLength={80} defaultValue={p?.name} /></label>
      <label>Postcode<input className="ctl" name="zip" maxLength={12} defaultValue={p?.zip} /></label>
      <label>City<input className="ctl" name="city" required maxLength={40} defaultValue={p?.city} /></label>
      <label>Type<Dropdown label="Type" required value={type} onChange={setType} options={types.map(t => ({ v: t.id, l: t.name }))} /></label>
      <label>Portfolio<Dropdown label="Portfolio" value={pf} onChange={setPf} disabled={!!p} options={pfs.map(f => ({ v: f.id, l: f.name, sub: f.currency }))} /></label>
      <label>Stage<Dropdown label="Stage" value={stage} onChange={v => setStage(v as Stage)} options={[
        { v: 'ready', l: 'Delivered', sub: 'Yours and ready to use' }, { v: 'reno', l: 'Renovating', sub: 'Delivered, works under way' }, { v: 'plan', l: 'Not delivered', sub: 'Still paying the developer' }]} /></label>
      <label>Rented as, or planned<Dropdown label="Rented as" value={letting} onChange={v => setLetting(v as Letting)} options={[{ v: 'longterm', l: 'Long-term let' }, { v: 'holiday', l: 'Holiday let' }, { v: 'none', l: 'Not rented' }]} /></label>
      <label>Size<span className="ctl affix"><input name="area" type="text" inputMode="numeric" defaultValue={p?.area} aria-label="Size in square metres" /><span className="muted">m²</span></span></label>
      <label>Rooms<input className="ctl" name="rooms" maxLength={40} placeholder="2 bedrooms" defaultValue={p?.rooms} /></label>
      <label hidden={!plan}>Developer<input className="ctl" name="developer" maxLength={60} defaultValue={p?.developer} /></label>
      <label hidden={!plan}>Expected delivery<DatePicker label="Expected delivery" value={delivery} onChange={setDelivery} optional /></label>
      {!p?.sched && <MoneyField name="paidSoFar" label="Paid so far" cur={cur} hidden={!plan} />}
      <MoneyField name="worksBudget" label="Works budget" cur={cur} value={p?.worksBudget} hidden={!reno} />
      <MoneyField name="rent" label={letting === 'none' ? 'Asking rent a month' : 'Monthly rent'} cur={cur} value={p?.rent} hidden={letting === 'holiday'} />
      <label hidden={letting !== 'longterm'}>Rent due day<input className="ctl" name="rentDay" type="number" min={1} max={28} defaultValue={p?.rentDay ?? 1} /></label>
      <MoneyField name="adr" label="Nightly rate" cur={cur} value={p?.adr} hidden={letting !== 'holiday'} />
      <label hidden={letting !== 'longterm'}>Tenant<input className="ctl" name="tenant" maxLength={60} defaultValue={p?.tenant} /></label>
      <label hidden={letting !== 'longterm'}>Lease ends<DatePicker label="Lease ends" value={leaseEnd} onChange={setLeaseEnd} optional /></label>
      <MoneyField name="deposit" label="Deposit held" cur={cur} value={p?.deposit} hidden={letting !== 'longterm'} />
      <MoneyField name="price" label="Purchase or contract price" cur={cur} value={p?.price} required />
      <MoneyField name="value" label="Current value" cur={cur} value={p?.value} />
      <MoneyField name="loan" label="Loan balance" cur={cur} value={p?.loan ?? 0} />
      <MoneyField name="loanPay" label="Loan payment a month" cur={cur} value={p?.loanPay ?? 0} />
      <label>Interest rate<span className="ctl affix"><input name="rate" type="text" inputMode="decimal" defaultValue={p?.rate ?? ''} aria-label="Interest rate in percent" /><span className="muted">%</span></span></label>
    </DForm>
  );
}
