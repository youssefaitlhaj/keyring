import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronsUpDown, Plus, Search } from 'lucide-react';
import { fold, t } from '@keyring/shared';
import { place, isOpen, watchPopover } from './popover';
import type { Opt } from './Dropdown';

/**
 * A dropdown for a long list: a search box over it and, when nothing matches, "Add" keeps what was typed.
 * On a phone it rises from the bottom (styles.css).
 */
export function SearchSelect({ value, options, onChange, label }: { value: string; options: Opt[]; onChange: (v: string) => void; label: string }) {
  const btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null), [q, setQ] = useState('');
  useEffect(() => watchPopover(pop.current!, btn.current!, open => { if (!open) setQ(''); }), []);
  const cur = options.find(o => o.v === value), typed = q.trim(), needle = fold(typed);
  const hits = options.filter(o => !needle || fold(o.l).includes(needle)), exact = options.some(o => fold(o.l) === needle);
  const toggle = () => {
    const p = pop.current!;
    if (isOpen(p)) return p.hidePopover();
    p.showPopover();
    place(p, btn.current!);
    p.querySelector<HTMLInputElement>('input')?.focus();
    p.querySelector<HTMLElement>('[aria-selected=true]')?.scrollIntoView({ block: 'center' });
  };
  const choose = (v: string) => { pop.current!.hidePopover(); btn.current!.focus(); if (v !== value) onChange(v); };
  const keys = (e: KeyboardEvent) => {
    const os = [...pop.current!.querySelectorAll<HTMLElement>('.opt')], i = os.indexOf(e.target as HTMLElement);
    const n = ({ ArrowDown: i + 1, ArrowUp: i - 1 } as Record<string, number>)[e.key];
    if (n !== undefined) { e.preventDefault(); if (n < 0) pop.current!.querySelector('input')?.focus(); else os[Math.min(os.length - 1, n)]?.focus(); }
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); if (hits[0]) choose(hits[0].v); else if (typed) choose(typed); }
    if (e.key === 'Tab') pop.current!.hidePopover();
  };
  return (
    <div className="dd">
      <button ref={btn} type="button" className="ctl dd-btn" aria-haspopup="dialog" aria-expanded="false" aria-label={label} onClick={toggle}>
        <span className={`dd-val${value ? '' : ' unset'}`}>{value ? cur?.l ?? value : t('Choose')}</span><ChevronsUpDown className="chev" />
      </button>
      <div ref={pop} className="pop ssel" popover="auto" role="dialog" aria-label={label} onKeyDown={keys}>
        <p className="ssel-h">{label}</p>
        <label className="search"><Search /><input className="ctl" type="search" placeholder={t('Search')} aria-label={t('Search')} value={q} onChange={e => setQ(e.target.value)} /></label>
        <div className="ssel-l" role="listbox" aria-label={label}>
          {hits.map(o => (
            <button key={o.v} type="button" className="opt" role="option" aria-selected={o.v === value} onClick={() => choose(o.v)}>
              <span className="ol">{o.l}</span><Check className="okmark" />
            </button>
          ))}
          {/* Below the matches, so a near miss is picked rather than added twice */}
          {typed && !exact && <button type="button" className="opt add" onClick={() => choose(typed)}><span className="ol"><Plus />{t('Add “{name}”', { name: typed })}</span></button>}
        </div>
      </div>
    </div>
  );
}
