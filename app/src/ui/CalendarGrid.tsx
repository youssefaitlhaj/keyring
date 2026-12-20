import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { t, MFULL, addDays, fdate, todayISO } from '@keyring/shared';
import { Dropdown } from './Dropdown';

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/** Month grid with arrow keys, PageUp and PageDown, as in the prototype. */
export function CalendarGrid({ value, onPick, min, max, optional, autoFocus }: {
  value: string; onPick: (v: string) => void; min?: string; max?: string; optional?: boolean; autoFocus?: boolean;
}) {
  // It opens on the value or today, moved to the nearest day allowed (a check-out after a check-in months ahead opens there).
  const today = todayISO(), v0 = value || today, start0 = min && v0 < min ? min : max && v0 > max ? max : v0;
  const [view, setView] = useState({ y: +start0.slice(0, 4), m: +start0.slice(5, 7) - 1, focus: start0, keyed: false });
  const grid = useRef<HTMLDivElement>(null);
  const { y, m } = view, ym = iso(y, m, 1).slice(0, 7);
  // Years from the earliest allowed (or a century back) to the latest allowed (or 30 years on), newest first.
  const y0 = +today.slice(0, 4), lo = Math.min(min ? +min.slice(0, 4) : y0 - 100, y), hi = Math.max(max ? +max.slice(0, 4) : y0 + 30, y);
  const years = Array.from({ length: hi - lo + 1 }, (_, i) => hi - i);
  const fo = view.focus.startsWith(ym) ? view.focus : value.startsWith(ym) ? value : today.startsWith(ym) ? today : `${ym}-01`;
  useEffect(() => {
    if (autoFocus || view.keyed) grid.current?.querySelector<HTMLElement>('.day[tabindex="0"]')?.focus();
  }, [view, autoFocus]);
  const go = (d: string, keyed = true) => setView({ y: +d.slice(0, 4), m: +d.slice(5, 7) - 1, focus: d, keyed });
  const nav = (n: number) => { const t = new Date(Date.UTC(y, m + n, 1)); setView({ y: t.getUTCFullYear(), m: t.getUTCMonth(), focus: '', keyed: false }); };
  const keys = (e: KeyboardEvent, d: string) => {
    const st = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key];
    if (st !== undefined) { e.preventDefault(); go(addDays(d, st)); }
    if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      const t = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1 + (e.key === 'PageUp' ? -1 : 1), +d.slice(8)));
      go(t.toISOString().slice(0, 10));
    }
  };
  const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => iso(y, m, 1 - lead + i));
  return (
    <div className="cal">
      <div className="cal-h">
        <button type="button" className="ib" onClick={() => nav(-1)} aria-label={t('Previous month')}><ChevronLeft /></button>
        {/* Straight to a month or year: a date of birth is decades back */}
        <span className="cal-ym">
          <Dropdown className="cal-dd" label={t('Month')} value={String(m)} onChange={v => setView({ y, m: +v, focus: '', keyed: false })} options={MFULL.map((n, i) => ({ v: String(i), l: n[0].toUpperCase() + n.slice(1) }))} />
          <Dropdown className="cal-dd" label={t('Year')} value={String(y)} onChange={v => setView({ y: +v, m, focus: '', keyed: false })} options={years.map(v => ({ v: String(v), l: String(v) }))} />
        </span>
        <button type="button" className="ib" onClick={() => nav(1)} aria-label={t('Next month')}><ChevronRight /></button>
      </div>
      <div className="cal-w">{[t('Mo'), t('Tu'), t('We'), t('Th'), t('Fr'), t('Sa'), t('Su')].map(d => <span key={d}>{d}</span>)}</div>
      <div className="cal-g" role="grid" ref={grid}>
        {cells.map(s => (
          <button key={s} type="button" data-day={s} className={`day${s.slice(0, 7) !== ym ? ' out' : ''}${s === today ? ' today' : ''}`}
            aria-selected={s === value} aria-label={fdate(s)} tabIndex={s === fo ? 0 : -1}
            disabled={!!(min && s < min) || !!(max && s > max)} onClick={() => onPick(s)} onKeyDown={e => keys(e, s)}>
            {+s.slice(8)}
          </button>
        ))}
      </div>
      <div className="cal-f">
        <button type="button" className="btn ghost sm" onClick={() => onPick(today)}>{t('Today')}</button>
        {optional && <button type="button" className="btn ghost sm" onClick={() => onPick('')}>{t('Clear')}</button>}
      </div>
    </div>
  );
}
