import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { t } from '@keyring/shared';
import { place, isOpen, watchPopover } from './popover';
import type { Opt } from './Dropdown';

/** A dropdown where several options are ticked at once: the list stays open while ticking, the button sums it up. */
export function MultiSelect({ label, options, value, onChange, all }: {
  label: string; options: Opt[]; value: string[]; onChange: (v: string[]) => void; all: string;
}) {
  const btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null);
  useEffect(() => watchPopover(pop.current!, btn.current!), []);
  const toggle = () => {
    const p = pop.current!;
    if (isOpen(p)) return p.hidePopover();
    p.showPopover();
    place(p, btn.current!);
    p.querySelector<HTMLElement>('.opt')?.focus();
  };
  const tick = (v: string) => onChange(value.includes(v) ? value.filter(x => x !== v) : options.map(o => o.v).filter(x => x === v || value.includes(x)));
  const keys = (e: KeyboardEvent) => {
    const os = [...pop.current!.querySelectorAll<HTMLElement>('.opt')], i = os.indexOf(e.target as HTMLElement);
    const n = ({ ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: os.length - 1 } as Record<string, number>)[e.key];
    if (n !== undefined) { e.preventDefault(); os[Math.max(0, Math.min(os.length - 1, n))].focus(); }
    if (e.key === 'Tab') pop.current!.hidePopover();
  };
  const one = value.length === 1 && options.find(o => o.v === value[0]);
  const shown = value.length === options.length ? all : !value.length ? t('None') : one ? one.l : t('{n} of {m}', { n: value.length, m: options.length });
  return (
    <div className="dd">
      <button ref={btn} type="button" className="ctl dd-btn" aria-haspopup="listbox" aria-expanded="false" aria-label={label} onClick={toggle}
        onKeyDown={e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); toggle(); } }}>
        <span className="dd-val">{shown}</span><ChevronsUpDown className="chev" />
      </button>
      <div ref={pop} className="pop" popover="auto" role="listbox" aria-multiselectable="true" aria-label={label} onKeyDown={keys}>
        {options.map(o => (
          <button key={o.v} type="button" className="opt" role="option" aria-selected={value.includes(o.v)} tabIndex={-1} onClick={() => tick(o.v)}>
            <span className="ol">{o.html ?? o.l}</span>{o.sub && <small>{o.sub}</small>}<Check className="okmark" />
          </button>
        ))}
      </div>
    </div>
  );
}
