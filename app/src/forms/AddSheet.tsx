import { useState } from 'react';
import { Camera, Check, Delete, X } from 'lucide-react';
import { t, fdate, fmt, locale, owed, owes, todayISO, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { addPayment, addTx } from '../data/write';
import { fileProblem } from '../data/files';
import { errorText, useDialog } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { CATS, abc } from './fields';

const RENT = 'Rent'; // i18n-skip: a stored value
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'];
const defCat = (p?: Property) => (p?.stage === 'plan' ? 'Notary and registry' : p?.stage === 'reno' ? 'Renovation' : 'Repairs'); // i18n-skip: values

/** Typing on the pad: at most two decimals and seven digits before them. */
export const press = (d: string, k: string) =>
  k === 'del' ? d.slice(0, -1)
    : k === '.' ? (d.includes('.') ? d : (d || '0') + '.')
    : /\.\d\d$/.test(d) || (!d.includes('.') && d.length >= 7) ? d
    : d === '0' ? k : d + k;

/** The typed amount with the decimals typed so far, in the property's currency. */
const show = (d: string, cur: string) => {
  const dec = d.includes('.') ? d.split('.')[1].length : 0;
  return new Intl.NumberFormat(locale(), { style: 'currency', currency: cur, minimumFractionDigits: dec, maximumFractionDigits: dec }).format(parseFloat(d || '0'));
};

/** The phone's full-screen way to add money: a number pad, the category as chips, then a confirmation. */
export function AddSheet({ props, initial, pay = false }: { props: Property[]; initial?: string; pay?: boolean }) {
  const { propCur } = useStore(), { close } = useDialog();
  const [pid, setPid] = useState(initial ?? props[0]?.id), p = props.find(x => x.id === pid) ?? props[0];
  const payable = props.filter(owes), [type, setType] = useState<'out' | 'in' | 'pay'>(pay ? 'pay' : 'out'), [cat, setCat] = useState(defCat(p)), [date, setDate] = useState(todayISO());
  const [digits, setDigits] = useState(''), [file, setFile] = useState<File>(), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [saved, setSaved] = useState('');
  const cur = propCur(p), amount = Math.round(parseFloat(digits || '0') * 100), shown = show(digits, cur);
  const pick = (k: 'out' | 'in' | 'pay') => {
    setType(k); setCat(k === 'in' ? RENT : defCat(p));
    if (k === 'pay' && !owes(p) && payable.length) setPid(payable[0].id);
  };
  const save = async () => {
    if (!(amount > 0)) return;
    const bad = file && fileProblem([file]);
    if (bad) return setErr(bad);
    setBusy(true); setErr('');
    try {
      if (type === 'pay') {
        await addPayment(p, amount, date, cur);
        return setSaved(t('{amount} toward the price of {code}, {date}', { amount: shown, code: p.code, date: date === todayISO() ? t('today') : fdate(date) }));
      }
      await addTx(p, { date, type, cat, amount, note: '' }, file);
      setSaved(t('{amount} {cat} for {code}, {date}', { amount: shown, cat: t(cat).toLowerCase(), code: p.code, date: date === todayISO() ? t('today') : fdate(date) }));
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const again = () => { setSaved(''); setDigits(''); setFile(undefined); };

  if (saved) return (
    <div className="addsheet done">
      <span className="ok"><Check /></span>
      <h2>{type === 'out' ? t('Expense saved') : type === 'in' ? t('Income saved') : t('Payment saved')}</h2>
      <p>{saved}</p>
      <div className="acts"><button type="button" className="btn" onClick={again}>{t('Add another')}</button><button type="button" className="btn pri" onClick={close}>{t('Done')}</button></div>
    </div>
  );
  return (
    <div className="addsheet">
      <header><h2>{t('Add transaction')}</h2><button type="button" className="ib" onClick={close} aria-label={t('Close')}><X /></button></header>
      <div className="seg" role="group" aria-label={t('Type')}>
        {(['out', 'in', 'pay'] as const).map(k => <button key={k} type="button" aria-pressed={type === k} onClick={() => pick(k)}>{k === 'out' ? t('Expense') : k === 'in' ? t('Income') : t('Payment')}</button>)}
      </div>
      <output className={`amt${digits ? '' : ' empty'}`} aria-live="polite" aria-label={t('Amount')}>{shown}</output>
      {type === 'pay' && <p className="left">{t('Toward the price, {v1} left to pay', { v1: fmt(owed(p) || p.price, cur) })}</p>}
      <div className="rows">
        <label><span>{t('Property')}</span><Dropdown label={t('Property')} value={p.id} onChange={v => { setPid(v); if (type === 'out') setCat(defCat(props.find(x => x.id === v))); }} options={(type === 'pay' && payable.length ? payable : props).map(x => ({ v: x.id, l: `${x.code} ${x.name}`, sub: propCur(x) }))} /></label>
        <div className="row2">
          <label><span>{t('Date')}</span><DatePicker label={t('Date')} value={date} onChange={setDate} /></label>
          {type !== 'pay' && <label className={`btn sm rcpt${file ? ' on' : ''}`}><Camera />{file ? t('Receipt added') : t('Receipt')}
            <input type="file" accept="image/*,application/pdf" hidden onChange={e => setFile(e.target.files?.[0])} />
          </label>}
        </div>
      </div>
      {type !== 'pay' && <div className="chips cats" role="group" aria-label={t('Category')}>
        {/* By name; among the expenses, a payment toward the price switches to Payment */}
        {[...CATS[type].map(c => ({ v: c, l: t(c) })), ...(type === 'out' ? [{ v: '', l: t('Payment toward the price') }] : [])].sort(abc).map(c =>
          <button key={c.v} type="button" className="chip" aria-pressed={cat === c.v} onClick={() => (c.v ? setCat(c.v) : pick('pay'))}>{c.l}</button>)}
      </div>}
      <div className="pad">
        {KEYS.map(k => <button key={k} type="button" aria-label={k === 'del' ? t('Delete') : k === '.' ? t('Decimal point') : undefined} onClick={() => setDigits(d => press(d, k))}>{k === 'del' ? <Delete /> : k}</button>)}
      </div>
      <p className="err" role="alert">{err}</p>
      <button type="button" className="btn pri save" disabled={!(amount > 0) || busy} onClick={save}>
        {!(amount > 0) ? t('Enter an amount') : type === 'out' ? t('Save expense of {amount}', { amount: shown }) : type === 'in' ? t('Save income of {amount}', { amount: shown }) : t('Save payment of {amount}', { amount: shown })}
      </button>
    </div>
  );
}
