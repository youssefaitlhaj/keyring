import { useState } from 'react';
import { t, fmt, owes, todayISO, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { addDocument, addPayment, addTx } from '../data/write';
import { fileProblem } from '../data/files';
import { DForm, errorText } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { FileField } from '../ui/FileField';
import { toast } from '../ui/Toast';
import { MoneyField, catOpts, toCents } from './fields';

const PAY = 'pay|';
const defCat = (p?: Property) => (p?.stage === 'plan' ? 'out|Notary and registry' : p?.stage === 'reno' ? 'out|Renovation' : 'out|Repairs'); // i18n-skip: values

/** Income or expense on any property and stage, with an optional receipt. */
export function TxForm({ props, initial }: { props: Property[]; initial?: string }) {
  const { propCur } = useStore();
  const [pid, setPid] = useState(initial ?? props[0]?.id), p = props.find(x => x.id === pid) ?? props[0];
  const [cat, setCat] = useState(defCat(p)), [date, setDate] = useState(todayISO());
  const cur = propCur(p);
  return (
    <DForm title={t('Add transaction')} submit={t('Add transaction')} onSubmit={async (f, form) => {
      const amount = toCents(f.get('amt'));
      if (!(amount > 0)) return t('Enter an amount above zero');
      if (!date) return t('Pick a date');
      const file = form.querySelector<HTMLInputElement>('[name=file]')!.files?.[0];
      const bad = file && fileProblem([file]);
      if (bad) return bad;
      if (cat === PAY) {
        try { await addPayment(p, amount, date, cur); } catch (e) { return errorText(e); }
        if (file) await addDocument(p, file, { cat: 'Invoice', date }); // i18n-skip: stored
        return void toast(t('{amount} toward the price of {code}', { amount: fmt(amount, cur), code: p.code }));
      }
      const [type, c] = cat.split('|') as ['in' | 'out', string];
      await addTx(p, { date, type, cat: c, amount, note: String(f.get('note') ?? '').trim() }, file);
      toast(t('{v1} of {v2} added to {code}', { v1: type === 'in' ? 'Income' : 'Expense', v2: fmt(amount, cur), code: p.code }));
    }}>
      <label className="full">{t('Property')}<Dropdown required label={t('Property')} value={p.id} onChange={v => { setPid(v); setCat(defCat(props.find(x => x.id === v))); }} options={props.map(x => ({ v: x.id, l: `${x.code} ${x.name}` }))} /></label>
      <label>{t('Category')}<Dropdown label={t('Category')} value={cat} onChange={setCat} options={owes(p) ? [{ v: PAY, l: t('Payment toward the price'), g: t('Purchase') }, ...catOpts] : catOpts} required /></label>
      <MoneyField name="amt" label={t('Amount')} cur={cur} required />
      <label>{t('Date')}<DatePicker label={t('Date')} value={date} onChange={setDate} required /></label>
      <label>{t('Note')}<input className="ctl" name="note" maxLength={120} placeholder={t('Optional')} /></label>
      <FileField name="file" label={t('Attach a receipt or invoice')} />
    </DForm>
  );
}
