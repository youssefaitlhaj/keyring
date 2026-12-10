import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { active, type Level, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { useDialog } from '../ui/Dialog';
import { TxForm } from '../forms/TxForm';

export const STAGE = { ready: 'Delivered', reno: 'Renovating', plan: 'Not delivered' } as const;
export const LET = { longterm: 'Long-term', holiday: 'Holiday let', none: 'Not rented' } as const;
export const LV = ['Hidden', 'View', 'Edit', 'Full'] as const;
export const useLabel = (p: Property) =>
  p.stage === 'plan' ? `${p.letting === 'none' ? 'Use not set' : LET[p.letting]} once delivered` : p.stage === 'reno' ? `${LET[p.letting === 'none' ? 'longterm' : p.letting]} after works` : LET[p.letting];
export const ActPill = ({ p }: { p: Property }) => <span className={`pill${active(p) ? ' on' : ''}`}>{active(p) ? 'Active' : 'Inactive'}</span>;
export const View = ({ children }: { children: ReactNode }) => <div className="view">{children}</div>;
export const lockTip = (name: string, l: Level) => `Your access to ${name} is ${LV[l]}`;

/** A button that explains, rather than hides, why the person can't use it. */
export function Act({ ok, tip, onClick, className = 'btn', label, children }: { ok: boolean; tip: string; onClick: () => void; className?: string; label?: string; children: ReactNode }) {
  return (
    <button type="button" className={className} aria-label={label} aria-disabled={!ok || undefined} data-tip={ok ? undefined : tip} onClick={() => ok && onClick()}>
      {children}
    </button>
  );
}

/** "Add transaction" for every property the person can edit in the current filter. */
export function AddTxButton({ prop, label = 'Add transaction' }: { prop?: Property; label?: string }) {
  const { props, level, inScope, live, scope, pfName } = useStore(), { open } = useDialog();
  const editable = prop ? (level(prop.pf) >= 2 ? [prop] : []) : props.filter(p => level(p.pf) >= 2 && inScope(p.pf));
  const tip = !live(prop?.pf ?? scope) ? `${pfName(prop?.pf ?? scope)} is archived` : prop ? lockTip(pfName(prop.pf), level(prop.pf)) : 'Your roles only allow viewing';
  return <Act className="btn pri" ok={editable.length > 0} tip={tip} onClick={() => open(<TxForm props={editable} initial={prop?.id} />)}><Plus />{label}</Act>;
}
