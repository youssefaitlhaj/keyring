import { useState } from 'react';
import { fmt, todayISO, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { addTx } from '../data/write';
import { fileProblem } from '../data/files';
import { DForm } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { FileField } from '../ui/FileField';
import { toast } from '../ui/Toast';
import { MoneyField, catOpts, toCents } from './fields';

const defCat = (p?: Property) => (p?.stage === 'plan' ? 'out|Notary and registry' : p?.stage === 'reno' ? 'out|Renovation' : 'out|Repairs');

/** Income or expense on any property and stage, with an optional receipt. */
export function TxForm({ props, initial }: { props: Property[]; initial?: string }) {
  const { curOf } = useStore();
  const [pid, setPid] = useState(initial ?? props[0]?.id), p = props.find(x => x.id === pid) ?? props[0];
  const [cat, setCat] = useState(defCat(p)), [date, setDate] = useState(todayISO());
  const cur = curOf(p.pf);
  return (
    <DForm title="Add transaction" submit="Add transaction" onSubmit={async (f, form) => {
      const amount = toCents(f.get('amt'));
      if (!(amount > 0)) return 'Enter an amount above zero';
      if (!date) return 'Pick a date';
      const file = form.querySelector<HTMLInputElement>('[name=file]')!.files?.[0];
      const bad = file && fileProblem([file]);
      if (bad) return bad;
      const [type, c] = cat.split('|') as ['in' | 'out', string];
      await addTx(p, { date, type, cat: c, amount, note: String(f.get('note') ?? '').trim() }, file);
      toast(`${type === 'in' ? 'Income' : 'Expense'} of ${fmt(amount, cur)} added to ${p.code}`);
    }}>
      <label className="full">Property<Dropdown required label="Property" value={p.id} onChange={v => { setPid(v); setCat(defCat(props.find(x => x.id === v))); }} options={props.map(x => ({ v: x.id, l: `${x.code} ${x.name}` }))} /></label>
      <label>Category<Dropdown label="Category" value={cat} onChange={setCat} options={catOpts} required /></label>
      <MoneyField name="amt" label="Amount" cur={cur} required />
      <label>Date<DatePicker label="Date" value={date} onChange={setDate} required /></label>
      <label>Note<input className="ctl" name="note" maxLength={120} placeholder="Optional" /></label>
      <FileField name="file" label="Attach a receipt or invoice" />
    </DForm>
  );
}
