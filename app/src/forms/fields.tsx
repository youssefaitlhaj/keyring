import { locale, t, symbol, type Cur } from '@keyring/shared';

/** Amount typed in whole or decimal units ("1350", "1 350,50") to cents; NaN when it isn't a number. */
export const toCents = (v: FormDataEntryValue | null) => {
  const s = String(v ?? '').replace(/\s/g, '').replace(',', '.');
  return s === '' ? 0 : /^-?\d+(\.\d{0,2})?$/.test(s) ? Math.round(parseFloat(s) * 100) : NaN;
};
export const units = (c?: number) => (c === undefined || c === null ? '' : String(c / 100));

export const MoneyField = ({ name, label, cur, value, hidden, required, onValue }: { name: string; label: string; cur: Cur; value?: number; hidden?: boolean; required?: boolean; onValue?: (v: string) => void }) => (
  <label hidden={hidden}>{label}
    <span className="ctl affix"><span className="muted">{symbol(cur)}</span>
      <input name={name} type="text" inputMode="decimal" defaultValue={units(value)} required={required} aria-label={`${label} in ${cur}`} onInput={onValue && (e => onValue(e.currentTarget.value))} />
    </span>
  </label>
);

// Stored values stay English (i18n-skip on each line); they are shown through t().
export const CATS = {
  in: ['Rent', 'Booking payouts', 'Deposit received', 'Other income'], // i18n-skip
  out: ['Loan payment', 'Repairs', 'Renovation', 'Cleaning', 'Utilities', 'Insurance', 'Property tax', 'Condo fees', 'Management', 'Platform fees', 'Furnishing', 'Legal and accounting', 'Purchase taxes', 'Notary and registry', 'Other expense'], // i18n-skip
};
/** A payment toward the price: not a cost, it lowers what is left to pay. */
export const PAY = 'pay|';
export const abc = (a: { l: string }, b: { l: string }) => a.l.localeCompare(b.l, locale());
/** Categories by name, in the current language; a payment toward the price sits among the expenses. */
export const catOpts = () => [
  ...[...CATS.out.map(c => ({ v: 'out|' + c, l: t(c) })), { v: PAY, l: t('Payment toward the price') }].sort(abc).map(o => ({ ...o, g: t('Expense') })),
  ...CATS.in.map(c => ({ v: 'in|' + c, l: t(c), g: t('Income') })).sort(abc),
];
