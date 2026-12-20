import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRight, Search, Trash2, UserPlus } from 'lucide-react';
import { t, type Tenant } from '@keyring/shared';
import { useStore } from '../data/Store';
import { deleteTenant, tenantName } from '../data/write';
import { DForm, errorText, InPage, useDialog } from '../ui/Dialog';
import { Head } from '../ui/bits';
import { Dropdown } from '../ui/Dropdown';
import { toast } from '../ui/Toast';
import { TenantForm } from '../forms/TenantForm';
import { Act, View } from './common';

// With this much room, a tenant opens in a panel beside the list rather than in a dialog
const WIDE = '(min-width: 1280px)';
function useWide() {
  const [wide, setWide] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const m = matchMedia(WIDE), f = () => setWide(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return wide;
}

/** Asked before leaving a tenant whose changes aren't saved. */
function Unsaved({ text, onSave, onDiscard }: { text: string; onSave: () => void; onDiscard: () => void }) {
  const { close } = useDialog();
  return (
    <div className="dform" role="alertdialog" aria-label={t('Save your changes?')}>
      <header><h2>{t('Save your changes?')}</h2></header>
      <div className="fields"><p>{text}</p></div>
      <footer>
        <div className="aside"><button type="button" className="btn ghost danger" onClick={() => { close(); onDiscard(); }}>{t('Discard')}</button></div>
        <button type="button" className="btn ghost" onClick={close}>{t('Keep editing')}</button>
        <button type="button" className="btn pri" onClick={() => { close(); onSave(); }}>{t('Save changes')}</button>
      </footer>
    </div>
  );
}

type Sel = string | 'new' | null; // a tenant's id, a new one, or none

/** Everyone renting a property, or who did, with their details. */
export default function Tenants() {
  const s = useStore(), { open } = useDialog(), [q, setQ] = useState(''), wide = useWide();
  // The panel: who is open, whether the form has unsaved changes, and where to go once a save asked for on leaving succeeds
  const [sel, setSel] = useState<Sel>(null), [dirty, setDirty] = useState(false), panel = useRef<HTMLDivElement>(null);
  const next = useRef<Sel | undefined>(undefined), justSaved = useRef<string | null>(null);
  const selX = s.tenants.find(x => x.id === sel), showing = wide && (sel === 'new' || !!selX);
  const canAdd = s.portfolios.some(f => s.level(f.id) >= 2);
  const rents = (x: Tenant) => s.props.filter(p => p.tenantId === x.id);
  const needle = q.trim().toLowerCase();
  const shown = s.tenants.filter(x => s.inScope(x.pf) && (!needle || [tenantName(x), x.phone, x.email, x.idNo].join(' ').toLowerCase().includes(needle)));
  const del = (x: Tenant) => open(
    <DForm title={t('Delete {name}?', { name: tenantName(x) })} submit={t('Delete')} danger onSubmit={async () => { try { await deleteTenant(x.id); setSel(v => (v === x.id ? null : v)); toast(t('{name} deleted', { name: tenantName(x) })); } catch (e) { return errorText(e); } }}>
      <p className="sec">{t('Their details go. Payments recorded from them stay in Money.')}</p>
    </DForm>,
  );
  const go = (to: Sel) => {
    if (to === sel) return;
    if (!dirty || !showing) { setDirty(false); setSel(to); return; }
    open(<Unsaved text={selX ? t('Your changes to {name} are not saved yet', { name: tenantName(selX) }) : t('The new tenant is not saved yet')}
      onDiscard={() => { setDirty(false); setSel(to); }}
      onSave={() => { next.current = to; panel.current?.querySelector('form')?.requestSubmit(); }} />);
  };
  // The panel's form closes on Cancel or ×, which asks first; or after a save, which moves on or shows the tenant saved
  const closed = () => {
    if (justSaved.current === null) return go(null);
    const to = next.current !== undefined ? next.current : justSaved.current;
    next.current = undefined; justSaved.current = null;
    setDirty(false);
    setSel(to);
  };
  useEffect(() => { panel.current?.querySelector<HTMLElement>('.fields .ctl')?.focus(); }, [sel]);
  const edit = (x?: Tenant) => (wide ? go(x?.id ?? 'new') : open(<TenantForm x={x} />, { page: true }));
  let side: ReactNode = null;
  if (showing) {
    const ps = selX ? rents(selX) : [];
    side = (
      <section className="tnpanel" ref={panel} aria-label={selX ? tenantName(selX) : t('Add tenant')}>
        <InPage onClose={closed}>
          <TenantForm key={sel} x={selX} onDirty={setDirty} onSaved={id => { justSaved.current = id; }} aside={<>
            {selX && s.level(selX.pf) === 3 && <Act className="btn ghost danger" ok={!ps.length} tip={t('Remove them from {code} first', { code: ps.map(p => p.code).join(', ') })} onClick={() => del(selX)}><Trash2 />{t('Delete')}</Act>}
            {dirty && <span className="muted">{t('Unsaved changes')}</span>}
          </>} />
        </InPage>
      </section>
    );
  }
  // Who rents now and who did; the filter shows one or both.
  const [show, setShow] = useState<'all' | 'now' | 'former'>('all');
  const by = { all: shown, now: shown.filter(x => rents(x).length), former: shown.filter(x => !rents(x).length) }, list = by[show];
  const FILTERS: [typeof show, string][] = [['all', t('All')], ['now', t('Renting now')], ['former', t('Former tenants')]];
  return (
    <View>
      <Head title={t('Tenants')}>
        <Act className="btn pri" ok={canAdd} tip={t('Your roles only allow viewing')} onClick={() => edit()}><UserPlus />{t('Add tenant')}</Act>
      </Head>
      {/* With a tenant open, the list narrows to a column and the form takes the rest of the page */}
      <div className={side ? 'tnpage' : undefined}><div>
      {/* Search and who to show share one row, so a phone keeps its height for the list */}
      {s.tenants.length > 0 && <div className="toolbar tntools">
        <label className="search"><Search /><span className="vh">{t('Search tenants')}</span><input className="ctl" type="search" placeholder={t('Name, phone or ID number')} value={q} onChange={e => setQ(e.target.value)} /></label>
        <Dropdown label={t('Show')} value={show} onChange={v => setShow(v as typeof show)} options={FILTERS.map(([v, l]) => ({ v, l, sub: String(by[v].length) }))} />
      </div>}
      {list.length ? (
        <section className="card tnlist">
          {list.map(x => {
            const ps = rents(x), lv = s.level(x.pf);
            return (
              <div className="tnrow" key={x.id} aria-current={!!side && sel === x.id}>
                <button type="button" className="tnmain" onClick={() => edit(x)} disabled={lv < 2} aria-label={t('Edit {name}', { name: tenantName(x) })}>
                  <span><b>{tenantName(x)}</b><span className="muted">{[x.phone, x.idNo].filter(Boolean).join(' · ') || s.pfName(x.pf)}</span></span>
                  {!!ps.length && <span className="tncodes">{ps.map(p => <span key={p.id} className="tag">{p.code}</span>)}</span>}
                  {lv >= 2 && <ChevronRight />}
                </button>
                {lv === 3 && !wide && <Act className="ib" ok={!ps.length} tip={t('Remove them from {code} first', { code: ps.map(p => p.code).join(', ') })} label={t('Delete {name}', { name: tenantName(x) })} onClick={() => del(x)}><Trash2 /></Act>}
              </div>
            );
          })}
        </section>
      ) : <div className="card empty">{s.tenants.length ? t('No tenant matches this search') : t('No tenants yet. Add one, then pick them on a property')}</div>}
    </div>{side}</div></View>
  );
}
