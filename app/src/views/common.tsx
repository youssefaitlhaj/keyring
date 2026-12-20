import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { t, active, type Level, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { useDialog } from '../ui/Dialog';
import { TxForm } from '../forms/TxForm';
import { AddSheet } from '../forms/AddSheet';

export const STAGE = { ready: t('Delivered'), reno: t('Renovating'), plan: t('Not delivered') } as const;
export const LET = { longterm: t('Long-term'), holiday: t('Holiday let'), none: t('Not rented') } as const;
export const LV = [t('Hidden'), t('View'), t('Edit'), t('Full')] as const;
export const useLabel = (p: Property) =>
  p.stage === 'plan' ? t('{v1} once delivered', { v1: p.letting === 'none' ? 'Use not set' : LET[p.letting] }) : p.stage === 'reno' ? t('{v1} after works', { v1: LET[p.letting === 'none' ? 'longterm' : p.letting] }) : LET[p.letting];
export const ActPill = ({ p }: { p: Property }) => <span className={`pill${active(p) ? ' on' : ''}`}>{active(p) ? t('Active') : t('Inactive')}</span>;
export const View = ({ children }: { children: ReactNode }) => <div className="view">{children}</div>;
/** Street, postcode and city, whichever are set. */
export const addressOf = (p: Property) => [p.address, [p.zip, p.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
export const lockTip = (name: string, l: Level) => t('Your access to {name} is {v1}', { name, v1: LV[l] });

/** A button that explains, rather than hides, why the person can't use it. */
export function Act({ ok, tip, onClick, className = 'btn', label, children }: { ok: boolean; tip: string; onClick: () => void; className?: string; label?: string; children: ReactNode }) {
  return (
    <button type="button" className={className} aria-label={label} aria-disabled={!ok || undefined} data-tip={ok ? undefined : tip} onClick={() => ok && onClick()}>
      {children}
    </button>
  );
}

/** "Add transaction" for every property the person can edit in the current filter. */
export function AddTxButton({ prop, label = t('Add transaction'), className = 'btn pri', iconOnly = false, quick = false, pay = false }: { prop?: Property; label?: string; className?: string; iconOnly?: boolean; quick?: boolean; pay?: boolean }) { // i18n-skip: class name
  const { props, level, inScope, live, scope, pfName } = useStore(), { open } = useDialog();
  const editable = prop ? (level(prop.pf) >= 2 ? [prop] : []) : props.filter(p => level(p.pf) >= 2 && inScope(p.pf));
  const tip = !live(prop?.pf ?? scope) ? t('{v1} is archived', { v1: pfName(prop?.pf ?? scope) }) : prop ? lockTip(pfName(prop.pf), level(prop.pf)) : t('Your roles only allow viewing');
  return <Act className={className} label={iconOnly ? label : undefined} ok={editable.length > 0} tip={tip} onClick={() => open(quick ? <AddSheet props={editable} initial={prop?.id} pay={pay} /> : <TxForm props={editable} initial={prop?.id} />, { page: !quick })}><Plus />{!iconOnly && label}</Act>;
}
