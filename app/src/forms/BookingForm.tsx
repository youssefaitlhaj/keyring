import { useState } from 'react';
import { t, addDays, days, fmt, type Booking, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { addBooking, updateBooking } from '../data/write';
import { DForm } from '../ui/Dialog';
import { DatePicker } from '../ui/DatePicker';
import { Dropdown } from '../ui/Dropdown';
import { toast } from '../ui/Toast';
import { MoneyField, SITES, linkProblem, toCents } from './fields';

/** A guest stay on a holiday let; a new stay's payout becomes income on check-out. Editing leaves that income as it is. */
export function BookingForm({ p, b }: { p: Property; b?: Booking }) {
  const { propCur } = useStore(), cur = propCur(p);
  const [checkIn, setCheckIn] = useState(b?.checkIn ?? ''), [checkOut, setCheckOut] = useState(b ? addDays(b.checkIn, b.nights) : ''), [site, setSite] = useState(b?.site ?? '');
  return (
    <DForm title={b ? t('Edit the stay of {guest}', { guest: b.guest }) : t('Add a stay at {code}', { code: p.code })} submit={b ? t('Save changes') : t('Add stay')} onSubmit={async f => {
      const payout = b ? 0 : toCents(f.get('payout')), guest = String(f.get('guest') ?? '').trim(), link = String(f.get('link') ?? '').trim();
      if (!checkIn || !checkOut) return t('Pick the check-in and check-out dates');
      const nights = days(checkIn, checkOut);
      if (nights < 1 || nights > 365) return t('Check-out is 1 to 365 nights after check-in');
      if (!guest) return t('Enter the guest name');
      if (!(payout >= 0)) return t('Enter the payout, or 0');
      const bad = linkProblem(link);
      if (bad) return bad;
      if (b) return void (await updateBooking(b.id, { guest, checkIn, nights, site, link }), toast(t('Stay saved')));
      await addBooking(p, { checkIn, nights, guest, payout, site: site || undefined, link: link || undefined }, checkOut);
      toast(t('Stay added{v1}', { v1: payout ? `, ${fmt(payout, cur)} payout recorded` : '' }));
    }}>
      <label className="full">{t('Guest')}<input className="ctl" name="guest" required maxLength={100} defaultValue={b?.guest} /></label>
      <label>{t('Check-in')}<DatePicker label={t('Check-in')} value={checkIn} onChange={setCheckIn} required /></label>
      <label>{t('Check-out')}<DatePicker label={t('Check-out')} value={checkOut} onChange={setCheckOut} min={checkIn || undefined} required /></label>
      <label>{t('Booked on')}<Dropdown label={t('Booked on')} value={site} onChange={setSite} options={[{ v: '', l: t('Not set') }, ...SITES.map(s => ({ v: s, l: t(s) }))]} /></label>
      {!b && <MoneyField name="payout" label={t('Payout')} cur={cur} required />}
      <label className="full">{t('Link to the reservation')}<input className="ctl" name="link" type="url" inputMode="url" maxLength={500} placeholder="https://" defaultValue={b?.link} /></label>
    </DForm>
  );
}
