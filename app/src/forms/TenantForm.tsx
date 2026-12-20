import { useEffect, useRef, useState, type ReactNode } from 'react';
import { nationalityOptions, t, todayISO, type Tenant } from '@keyring/shared';
import { useStore } from '../data/Store';
import { saveTenant, tenantName } from '../data/write';
import { DForm } from '../ui/Dialog';
import { DatePicker } from '../ui/DatePicker';
import { Dropdown } from '../ui/Dropdown';
import { SearchSelect } from '../ui/SearchSelect';
import { toast } from '../ui/Toast';

const FIELDS = ['first', 'last', 'phone', 'email', 'idNo', 'prevAddress', 'employer', 'guarantor', 'guarantorPhone', 'notes'] as const;

/** A tenant's details, added on their own and then picked on a property. With pf, the tenant belongs to that portfolio.
 * onDirty hears whether the form differs from what is saved; aside goes at the start of the footer. */
export function TenantForm({ x, pf, onSaved, onDirty, aside }: { x?: Tenant; pf?: string; onSaved?: (id: string) => void; onDirty?: (d: boolean) => void; aside?: ReactNode }) {
  const { portfolios, level, props, tenants } = useStore(), pfs = portfolios.filter(f => level(f.id) >= 2);
  const [nat, setNat] = useState(x?.nationality ?? '');
  const [where, setWhere] = useState(x?.pf ?? pf ?? pfs[0]?.id), [born, setBorn] = useState(x?.born ?? '');
  const first = useRef<HTMLInputElement>(null);
  const saved = JSON.stringify([...FIELDS.map(k => (x?.[k] ?? '').trim()), x?.nationality ?? '', x?.born ?? '']);
  useEffect(() => {
    const f = first.current?.form;
    if (!f || !onDirty) return;
    const check = () => { const d = new FormData(f); onDirty(JSON.stringify([...FIELDS.map(k => String(d.get(k) ?? '').trim()), nat, born]) !== saved); };
    check();
    f.addEventListener('input', check);
    return () => f.removeEventListener('input', check);
  }, [nat, born, saved, onDirty]);
  return (
    <DForm title={x ? t('Edit {name}', { name: tenantName(x) }) : t('Add tenant')} submit={x ? t('Save changes') : t('Add tenant')} aside={aside} onSubmit={async f => {
      const v = Object.fromEntries(FIELDS.map(k => [k, String(f.get(k) ?? '').trim() || undefined])) as Record<(typeof FIELDS)[number], string | undefined>;
      if (!v.first) return t('Enter a first name');
      if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return t('Enter a valid email');
      const id = await saveTenant({ ...v, first: v.first, last: v.last ?? '', born: born || undefined, nationality: nat || undefined, pf: where, id: x?.id }, props);
      toast(x ? t('Changes saved') : t('{name} added', { name: tenantName({ first: v.first, last: v.last ?? '' }) }));
      onSaved?.(id);
    }}>
      <p className="full fsec">{t('Identity')}</p>
      <label>{t('First name')}<input ref={first} className="ctl" name="first" required maxLength={60} defaultValue={x?.first} autoComplete="off" /></label>
      <label>{t('Last name')}<input className="ctl" name="last" maxLength={60} defaultValue={x?.last} autoComplete="off" /></label>
      {/* A nationality not in the list is added by typing it, and offered from then on (it is on a tenant) */}
      <label>{t('Nationality')}<SearchSelect label={t('Nationality')} value={nat} onChange={v => setNat(v.slice(0, 60))} options={nationalityOptions(tenants.map(x => x.nationality))} /></label>
      <label>{t('Date of birth')}<DatePicker label={t('Date of birth')} value={born} onChange={setBorn} max={todayISO()} optional /></label>
      <label className="full">{t('ID card or passport number')}<input className="ctl" name="idNo" maxLength={40} defaultValue={x?.idNo} autoComplete="off" /></label>
      {!x && !pf && pfs.length > 1 && <label>{t('Portfolio')}<Dropdown label={t('Portfolio')} value={where} onChange={setWhere} options={pfs.map(f => ({ v: f.id, l: f.name }))} /></label>}
      <p className="full fsec">{t('Contact')}</p>
      <label>{t('Phone')}<input className="ctl" name="phone" type="tel" maxLength={40} defaultValue={x?.phone} autoComplete="off" /></label>
      <label>{t('Email')}<input className="ctl" name="email" type="email" maxLength={120} defaultValue={x?.email} autoComplete="off" /></label>
      <label className="full">{t('Address before moving in')}<input className="ctl" name="prevAddress" maxLength={200} defaultValue={x?.prevAddress} autoComplete="off" /></label>
      <p className="full fsec">{t('Work and guarantor')}</p>
      <label className="full">{t('Employer and job')}<input className="ctl" name="employer" maxLength={120} defaultValue={x?.employer} /></label>
      <label>{t('Guarantor')}<input className="ctl" name="guarantor" maxLength={120} defaultValue={x?.guarantor} /></label>
      <label>{t('Guarantor\'s phone')}<input className="ctl" name="guarantorPhone" type="tel" maxLength={40} defaultValue={x?.guarantorPhone} /></label>
      <label className="full">{t('Notes')}<textarea className="ctl area" name="notes" maxLength={2000} rows={3} defaultValue={x?.notes} /></label>
    </DForm>
  );
}
