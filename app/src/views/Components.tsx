import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { CalendarGrid } from '../ui/CalendarGrid';
import { DForm, useDialog } from '../ui/Dialog';
import { toast } from '../ui/Toast';
import { Facade } from '../ui/Facade';
import { CashChart } from '../ui/CashChart';
import { Head, Stat } from '../ui/bits';
import type { Property } from '@keyring/shared';

const SAMPLE: Property = { id: 'ALG-03', code: 'ALG-03', pf: 'alg', name: 'Lagos Bay Villas', city: 'Lagos', stage: 'plan', letting: 'holiday', price: 42000000, value: 43600000, loan: 0, loanPay: 0, sched: [{ due: '2026-03-02', label: 'Deposit', amount: 8400000, paidAt: '2026-03-02' }] };
const DATA = Array.from({ length: 12 }, (_, i) => ({ m: `2026-${String(i + 1).padStart(2, '0')}`, i: 400000 + i * 30000, o: 300000 + (i % 3) * 90000, n: 100000 + i * 30000 - (i % 3) * 90000 }));

function Panel({ mode }: { mode: 'light' | 'dark' }) {
  const [pf, setPf] = useState('lis'), [d, setD] = useState('2026-12-07'), { open } = useDialog();
  return (
    <section className="tpanel" style={{ colorScheme: mode }}>
      <h2>{mode === 'light' ? 'Light' : 'Dark'}</h2>
      <div className="uig"><h3>Buttons</h3><div className="row">
        <button className="btn pri"><Plus />Add transaction</button><button className="btn">Edit details</button><button className="btn ghost">Cancel</button>
        <button className="btn danger"><Trash2 />Delete</button><button className="btn" aria-disabled="true" data-tip="Your access to Porto is View">Disabled</button>
      </div></div>
      <div className="uig"><h3>Dropdowns and date pickers</h3><div className="fields2">
        <label>Portfolio<Dropdown label="Portfolio" value={pf} onChange={setPf} options={[{ v: 'lis', l: 'Lisbon long-term' }, { v: 'alg', l: 'Algarve holiday lets' }, { v: 'por', l: 'Porto' }]} /></label>
        <label>Date<DatePicker label="Date" value={d} onChange={setD} /></label>
      </div></div>
      <div className="uig"><h3>Calendar</h3><div className="card" style={{ padding: 8, width: 'fit-content', maxWidth: '100%' }}><CalendarGrid value="2026-12-15" onPick={() => {}} /></div></div>
      <div className="uig"><h3>Feedback</h3><div className="row">
        <button className="btn" onClick={() => toast('Saved')}>Show toast</button>
        <button className="btn" onClick={() => open(<DForm title="Example" submit="Save" onSubmit={() => 'This is how an error reads'}><label>Name<input className="ctl" name="n" /></label></DForm>)}>Open dialog</button>
      </div></div>
      <div className="uig"><h3>Figures</h3><div className="stats"><Stat k="Net worth" v="€1.41M" d="62% of market value is yours" /></div></div>
      <div className="uig"><h3>Facade and chart</h3><div className="card"><div className="facade" style={{ height: 128 }}><Facade p={SAMPLE} /></div><CashChart data={DATA} kind="cash" cur="EUR" current="2026-12" /></div></div>
    </section>
  );
}

/** Development-only sheet of every control in both themes. */
export default function Components() {
  return (
    <div className="view">
      <Head title="Components" sub="Every control in both themes, built from the same tokens" />
      <div className="tgrid"><Panel mode="light" /><Panel mode="dark" /></div>
    </div>
  );
}
