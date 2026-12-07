import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { fdate, fmt, type Tx } from '@keyring/shared';
import { useStore } from '../data/Store';
import { deleteTx } from '../data/write';
import { DForm, useDialog } from '../ui/Dialog';
import { Tag } from '../ui/bits';
import { toast } from '../ui/Toast';

/** Newest first, 40 at a time. Each amount in its own portfolio's currency. */
export function Ledger({ txs, showProp }: { txs: Tx[]; showProp: boolean }) {
  const { level, curOf, props, members } = useStore(), { open } = useDialog(), [all, setAll] = useState(false);
  const rows = [...txs].sort((a, b) => b.date.localeCompare(a.date)), shown = all ? rows : rows.slice(0, 40);
  const code = (id: string) => props.find(p => p.id === id)?.code ?? id;
  if (!rows.length) return <p className="empty">No transactions match these filters</p>;
  const del = (t: Tx) => open(
    <DForm title="Delete this transaction?" submit="Delete" danger onSubmit={async () => { await deleteTx(t.id); toast('Transaction deleted'); }}>
      <p className="sec">{t.cat}, {fmt(t.amount, curOf(t.pf))} on {fdate(t.date)}. The activity log keeps a record of the deletion.</p>
    </DForm>,
  );
  return (
    <>
      <table className="tbl stack">
        <thead><tr><th>Date</th>{showProp && <th>Property</th>}<th>Category</th><th>Note</th><th className="r">Amount</th><th><span className="vh">Actions</span></th></tr></thead>
        <tbody>{shown.map(t => {
          const who = t.by ?? members.find(m => m.id === (t as Tx & { lastBy?: string }).lastBy)?.name;
          return (
            <tr key={t.id}>
              <td className="nw">{fdate(t.date)}</td>
              {showProp && <td><Tag code={code(t.propId)} /></td>}
              <td>{t.cat}</td>
              <td className="sec">{t.note}{who && <span className="muted"> · {who}</span>}</td>
              <td className={`r ${t.type === 'in' ? 'up' : ''}`}>{t.type === 'in' ? '+' : '−'}{fmt(t.amount, curOf(t.pf))}</td>
              <td className="r">{level(t.pf) === 3 && <button className="ib" onClick={() => del(t)} aria-label="Delete transaction"><Trash2 /></button>}</td>
            </tr>
          );
        })}</tbody>
      </table>
      {rows.length > shown.length && <div className="more"><span className="muted">Showing {shown.length} of {rows.length}</span><button className="btn" onClick={() => setAll(true)}>Show all</button></div>}
    </>
  );
}
