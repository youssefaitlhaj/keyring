import { useState } from 'react';
import { t, fdate, fmt, repay, unpay, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { setSched } from '../data/write';
import { DForm, errorText } from '../ui/Dialog';
import { DatePicker } from '../ui/DatePicker';
import { toast } from '../ui/Toast';
import { MoneyField, toCents } from './fields';

/** Changes paid line i of the schedule: its amount and the day it was paid. */
export function PaymentForm({ p, i }: { p: Property; i: number }) {
  const cur = useStore().propCur(p), x = p.sched![i], [date, setDate] = useState(x.paidAt ?? '');
  return (
    <DForm title={t('Edit payment')} submit={t('Save changes')} onSubmit={async f => {
      const amount = toCents(f.get('amt'));
      if (!(amount > 0)) return t('Enter an amount above zero');
      if (!date) return t('Pick a date');
      try { await setSched(p, repay(p, i, amount, date, cur)); } catch (e) { return errorText(e); }
      toast(t('Payment saved'));
    }}>
      <MoneyField name="amt" label={t('Amount')} cur={cur} value={x.amount} required />
      <label>{t('Paid on')}<DatePicker label={t('Paid on')} value={date} onChange={setDate} required /></label>
    </DForm>
  );
}

/** Deletes paid line i: the amount is due again, see unpay(). */
export function DeletePayment({ p, i }: { p: Property; i: number }) {
  const cur = useStore().propCur(p), x = p.sched![i];
  return (
    <DForm title={t('Delete this payment?')} submit={t('Delete')} danger onSubmit={async () => { await setSched(p, unpay(p, i)); toast(t('Payment deleted')); }}>
      <p className="sec">{t('{amount} paid on {date}. It becomes due again, and the activity log keeps a record.', { amount: fmt(x.amount, cur), date: fdate(x.paidAt!) })}</p>
    </DForm>
  );
}
