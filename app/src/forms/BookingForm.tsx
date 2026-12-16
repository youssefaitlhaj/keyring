import { useState } from 'react';
import { t, addDays, fmt, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { addBooking } from '../data/write';
import { DForm } from '../ui/Dialog';
import { DatePicker } from '../ui/DatePicker';
import { toast } from '../ui/Toast';
import { MoneyField, toCents } from './fields';

/** A guest stay on a holiday let; its payout becomes income on check-out. */
export function BookingForm({ p }: { p: Property }) {
  const { propCur } = useStore(), cur = propCur(p), [checkIn, setCheckIn] = useState('');
  return (
    <DForm title={t('Add a stay at {code}', { code: p.code })} submit={t('Add stay')} onSubmit={async f => {
      const nights = Number(f.get('nights')), payout = toCents(f.get('payout')), guest = String(f.get('guest') ?? '').trim();
      if (!checkIn) return t('Pick the check-in date');
      if (!Number.isInteger(nights) || nights < 1 || nights > 365) return t('Enter between 1 and 365 nights');
      if (!guest) return t('Enter the guest name');
      if (!(payout >= 0)) return t('Enter the payout, or 0');
      await addBooking(p, { checkIn, nights, guest, payout }, addDays(checkIn, nights));
      toast(t('Stay added{v1}', { v1: payout ? `, ${fmt(payout, cur)} payout recorded` : '' }));
    }}>
      <label>{t('Check-in')}<DatePicker label={t('Check-in')} value={checkIn} onChange={setCheckIn} required /></label>
      <label>{t('Nights')}<input className="ctl" name="nights" required type="number" min={1} max={365} step={1} defaultValue={3} /></label>
      <label>{t('Guest')}<input className="ctl" name="guest" required maxLength={100} /></label>
      <MoneyField name="payout" label={t('Payout')} cur={cur} required />
    </DForm>
  );
}
