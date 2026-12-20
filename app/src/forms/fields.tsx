import { cents, locale, t, symbol, type Category, type Cur, type Property } from '@keyring/shared';

/** Amount typed in whole or decimal units ("1350", "1 350,50") to cents; NaN when it isn't a number. */
export const toCents = (v: FormDataEntryValue | null) => cents(v); // "60,000" and "60 000" too
export const units = (c?: number) => (c === undefined || c === null ? '' : String(c / 100));

export const MoneyField = ({ name, label, cur, value, hidden, required, onValue }: { name: string; label: string; cur: Cur; value?: number; hidden?: boolean; required?: boolean; onValue?: (v: string) => void }) => (
  <label hidden={hidden}>{label}
    <span className="ctl affix"><span className="muted">{symbol(cur)}</span>
      <input name={name} type="text" inputMode="decimal" defaultValue={units(value)} required={required} aria-label={`${label} in ${cur}`} onInput={onValue && (e => onValue(e.currentTarget.value))} />
    </span>
  </label>
);

/** Where a holiday stay was booked; stored in English, shown through t(). */
export const SITES = ['Airbnb', 'Booking.com', 'Vrbo', 'Direct booking']; // i18n-skip
/** A reservation link is opened from the app, so only a web address is accepted (the rules agree). */
export const linkProblem = (v: string) => (!v || /^https?:\/\/\S+$/.test(v) ? '' : t('The link must start with https://'));
/** A payment toward the price: not a cost, it lowers what is left to pay. */
export const PAY = 'pay|';
export const abc = (a: { l: string }, b: { l: string }) => a.l.localeCompare(b.l, locale());
/** Category names of one kind; standard ones are stored in English and shown through t(). */
export const catNames = (cats: Category[], type: 'in' | 'out') => cats.filter(c => c.type === type).map(c => c.name);
/** Categories by name, in the current language; a payment toward the price sits among the expenses. */
export const catOpts = (cats: Category[]) => [
  ...[...catNames(cats, 'out').map(c => ({ v: 'out|' + c, l: t(c) })), { v: PAY, l: t('Payment toward the price') }].sort(abc).map(o => ({ ...o, g: t('Expense') })),
  ...catNames(cats, 'in').map(c => ({ v: 'in|' + c, l: t(c), g: t('Income') })).sort(abc),
];
/** The expense a property most likely has next, while that category exists; else the first expense. */
export function defCat(cats: Category[], p?: Property) {
  const want = p?.stage === 'plan' ? 'Notary and registry' : p?.stage === 'reno' ? 'Renovation' : 'Repairs', out = catNames(cats, 'out'); // i18n-skip: values
  return out.includes(want) ? want : out[0] ?? want;
}
