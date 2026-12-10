import { useState } from 'react';
import { short, todayISO, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { addValuation } from '../data/write';
import { DForm } from '../ui/Dialog';
import { DatePicker } from '../ui/DatePicker';
import { toast } from '../ui/Toast';
import { MoneyField, toCents } from './fields';

export function ValueForm({ p }: { p: Property }) {
  const { curOf } = useStore(), cur = curOf(p.pf), [date, setDate] = useState(todayISO());
  return (
    <DForm title={`Update value, ${p.code}`} submit="Save value" onSubmit={async f => {
      const value = toCents(f.get('value'));
      if (!(value > 0)) return 'Enter a value above zero';
      if (!date || date > todayISO()) return 'Pick a date up to today';
      await addValuation(p, { value, date, source: String(f.get('source') ?? '').trim() || undefined });
      toast(`${p.code} now valued at ${short(value, cur)}`);
    }}>
      <MoneyField name="value" label="Current value" cur={cur} value={p.value} required />
      <label>Valued on<DatePicker label="Valued on" value={date} onChange={setDate} required /></label>
      <label className="full">Source<input className="ctl" name="source" maxLength={80} placeholder="Optional, such as a bank valuation" /></label>
    </DForm>
  );
}
