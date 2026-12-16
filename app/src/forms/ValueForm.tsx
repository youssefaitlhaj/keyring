import { useState } from 'react';
import { t, short, todayISO, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { addValuation } from '../data/write';
import { DForm } from '../ui/Dialog';
import { DatePicker } from '../ui/DatePicker';
import { toast } from '../ui/Toast';
import { MoneyField, toCents } from './fields';

export function ValueForm({ p }: { p: Property }) {
  const { propCur } = useStore(), cur = propCur(p), [date, setDate] = useState(todayISO());
  return (
    <DForm title={t('Update value, {code}', { code: p.code })} submit={t('Save value')} onSubmit={async f => {
      const value = toCents(f.get('value'));
      if (!(value > 0)) return t('Enter a value above zero');
      if (!date || date > todayISO()) return t('Pick a date up to today');
      await addValuation(p, { value, date, source: String(f.get('source') ?? '').trim() || undefined });
      toast(t('{code} now valued at {v1}', { code: p.code, v1: short(value, cur) }));
    }}>
      <MoneyField name="value" label={t('Current value')} cur={cur} value={p.value} required />
      <label>{t('Valued on')}<DatePicker label={t('Valued on')} value={date} onChange={setDate} required /></label>
      <label className="full">{t('Source')}<input className="ctl" name="source" maxLength={80} placeholder={t('Optional, such as a bank valuation')} /></label>
    </DForm>
  );
}
