import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { t, fdate, fmt, type Tx } from '@keyring/shared';
import { useStore } from '../data/Store';
import { deleteTx } from '../data/write';
import { DForm, useDialog } from '../ui/Dialog';
import { Tag } from '../ui/bits';
import { toast } from '../ui/Toast';
import { TxForm } from '../forms/TxForm';

/** Newest first, 40 at a time. Each amount in its own property's currency. */
export function Ledger({ txs, showProp }: { txs: Tx[]; showProp: boolean }) {
  const { level, curOf, propCur, props, members } = useStore(), { open } = useDialog(), [all, setAll] = useState(false);
  const rows = [...txs].sort((a, b) => b.date.localeCompare(a.date)), shown = all ? rows : rows.slice(0, 40);
  const code = (id: string) => props.find(p => p.id === id)?.code ?? id;
  const curFor = (x: Tx) => { const p = props.find(q => q.id === x.propId); return p ? propCur(p) : curOf(x.pf); };
  if (!rows.length) return <p className="empty">{t('No transactions match these filters')}</p>;
  const del = (x: Tx) => open(
    <DForm title={t('Delete this transaction?')} submit={t('Delete')} danger onSubmit={async () => { await deleteTx(x.id); toast(t('Transaction deleted')); }}>
      <p className="sec">{t(x.cat)}, {fmt(x.amount, curFor(x))} {t('on')} {fdate(x.date)}{t('. The activity log keeps a record of the deletion.')}</p>
    </DForm>,
  );
  return (
    <>
      <table className="tbl stack">
        <thead><tr><th>{t('Date')}</th>{showProp && <th>{t('Property')}</th>}<th>{t('Category')}</th><th>{t('Note')}</th><th className="r">{t('Amount')}</th><th><span className="vh">{t('Actions')}</span></th></tr></thead>
        <tbody>{shown.map(x => {
          const who = x.by ?? members.find(m => m.id === (x as Tx & { lastBy?: string }).lastBy)?.name;
          return (
            <tr key={x.id}>
              <td className="nw">{fdate(x.date)}</td>
              {showProp && <td><Tag code={code(x.propId)} /></td>}
              <td>{t(x.cat)}</td>
              <td className="sec">{x.note}{who && <span className="muted"> · {who}</span>}</td>
              <td className={`r ${x.type === 'in' ? 'up' : ''}`}>{x.type === 'in' ? '+' : '−'}{fmt(x.amount, curFor(x))}</td>
              <td className="r nw">
                {level(x.pf) >= 2 && props.some(p => p.id === x.propId) && <button className="ib" onClick={() => open(<TxForm props={props.filter(p => p.id === x.propId)} tx={x} />, { page: true })} aria-label={t('Edit transaction')}><Pencil /></button>}
                {level(x.pf) === 3 && <button className="ib" onClick={() => del(x)} aria-label={t('Delete transaction')}><Trash2 /></button>}
              </td>
            </tr>
          );
        })}</tbody>
      </table>
      {rows.length > shown.length && <div className="more"><span className="muted">{t('Showing')} {shown.length} {t('of')} {rows.length}</span><button className="btn" onClick={() => setAll(true)}>{t('Show all')}</button></div>}
    </>
  );
}
