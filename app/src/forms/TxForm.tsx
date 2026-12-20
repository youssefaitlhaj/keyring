import { useState } from 'react';
import { t, fmt, todayISO, type Property, type Tx } from '@keyring/shared';
import { useStore } from '../data/Store';
import { addDocument, addPayment, addTx, updateTx } from '../data/write';
import { fileProblem } from '../data/files';
import { DForm, errorText } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { FileField } from '../ui/FileField';
import { toast } from '../ui/Toast';
import { MoneyField, PAY, catOpts, defCat, toCents } from './fields';

/** Income or expense on any property and stage, with an optional receipt. With tx, changes that transaction. */
export function TxForm({ props, initial, tx }: { props: Property[]; initial?: string; tx?: Tx }) {
  const { propCur, cats } = useStore(), all = catOpts(cats);
  const [pid, setPid] = useState(tx?.propId ?? initial ?? props[0]?.id), p = props.find(x => x.id === pid) ?? props[0];
  const [cat, setCat] = useState(tx ? `${tx.type}|${tx.cat}` : 'out|' + defCat(cats, p)), [date, setDate] = useState(tx?.date ?? todayISO());
  const cur = propCur(p);
  // An income or expense stays one; a stored category no longer in the list is still offered.
  const opts = tx ? [...all.filter(o => o.v !== PAY), ...(all.some(o => o.v === cat) ? [] : [{ v: cat, l: t(tx.cat) }])] : all;
  return (
    <DForm title={tx ? t('Edit transaction') : t('Add transaction')} submit={tx ? t('Save changes') : t('Add transaction')} onSubmit={async (f, form) => {
      const amount = toCents(f.get('amt'));
      if (!(amount > 0)) return t('Enter an amount above zero');
      if (!date) return t('Pick a date');
      if (tx) {
        const [type, c] = cat.split('|') as ['in' | 'out', string];
        await updateTx(tx.id, { date, type, cat: c, amount, note: String(f.get('note') ?? '').trim() });
        return void toast(t('Transaction saved'));
      }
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
      <label className="full">{t('Property')}<Dropdown required disabled={!!tx} label={t('Property')} value={p.id} onChange={v => { setPid(v); setCat('out|' + defCat(cats, props.find(x => x.id === v))); }} options={props.map(x => ({ v: x.id, l: `${x.code} ${x.name}` }))} /></label>
      <label>{t('Category')}<Dropdown label={t('Category')} value={cat} onChange={setCat} options={opts} required /></label>
      <MoneyField name="amt" label={t('Amount')} cur={cur} required value={tx?.amount} />
      <label>{t('Date')}<DatePicker label={t('Date')} value={date} onChange={setDate} required /></label>
      <label>{t('Note')}<input className="ctl" name="note" maxLength={120} placeholder={t('Optional')} defaultValue={tx?.note} /></label>
      {!tx && <FileField name="file" label={t('Attach a receipt or invoice')} />}
    </DForm>
  );
}
