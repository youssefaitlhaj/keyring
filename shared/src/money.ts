import type { Cur, Fx } from './types';
import { getLang, locale, onLang } from './i18n';

const formatters = new Map<Cur, Intl.NumberFormat>();
onLang(() => formatters.clear());
const nf = (cur: Cur) => {
  let f = formatters.get(cur);
  if (!f) formatters.set(cur, (f = new Intl.NumberFormat(locale(), { style: 'currency', currency: cur, maximumFractionDigits: 0, minimumFractionDigits: 0 })));
  return f;
};
export const symbol = (cur: Cur) => nf(cur).formatToParts(0).find(p => p.type === 'currency')!.value;

/** Whole units with the currency symbol; negatives use U+2212. */
export const fmt = (cents: number, cur: Cur) => {
  const u = Math.round(cents / 100);
  return (u < 0 ? '−' : '') + nf(cur).format(Math.abs(u));
};

export const signed = (cents: number, cur: Cur) => (Math.round(cents / 100) > 0 ? '+' : '') + fmt(cents, cur);

/** €1.41M, €238k, €9,000: the prototype's compact format. */
export const short = (cents: number, cur: Cur) => {
  const a = Math.abs(cents / 100), s = symbol(cur), sep = /^[A-Z]{3}$/.test(s) ? ' ' : '';
  const body = a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e4 ? Math.round(a / 1e3) + 'k' : Math.round(a).toLocaleString(locale());
  // French puts the symbol after the figure, with a comma for decimals: 1,41 M €
  if (getLang() === 'fr') return (cents < 0 ? '−' : '') + body.replace('.', ',').replace(/([Mk])$/, '\u00a0$1') + '\u00a0' + s;
  return (cents < 0 ? '−' : '') + s + sep + body;
};

/** Converts with rates relative to EUR. Null when rates are missing; never guesses. */
export const convert = (cents: number, from: Cur, to: Cur, fx: Fx | null): number | null => {
  if (from === to) return cents;
  const a = fx?.rates[from], b = fx?.rates[to];
  if (!a || !b) return null;
  return (cents / a) * b;
};

/** Adds amounts in mixed currencies. Amounts that can't be converted are left out and their currencies listed. */
export const sumConverted = (items: { cents: number; cur: Cur }[], to: Cur, fx: Fx | null) => {
  let cents = 0;
  const missing = new Set<Cur>();
  for (const it of items) {
    const c = convert(it.cents, it.cur, to, fx);
    if (c === null) missing.add(it.cur);
    else cents += c;
  }
  return { cents: Math.round(cents), missing: [...missing], noRates: !fx && missing.size > 0 };
};
