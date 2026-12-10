import { Fragment, useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { place, isOpen, watchPopover } from './popover';
import { t } from '@keyring/shared';

export type Opt = { v: string; l: string; html?: ReactNode; sub?: string; g?: string };

/** The prototype's custom select: a button and a popover list, keyboard friendly. */
export function Dropdown({ value, options, onChange, label, className = '', name, disabled, required }: {
  value: string; options: Opt[]; onChange: (v: string) => void; label: string; className?: string; name?: string; disabled?: boolean; required?: boolean;
}) {
  const btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null);
  useEffect(() => { if (value) btn.current?.removeAttribute('aria-invalid'); }, [value]); // a chosen value clears the required mark
  // A required choice with nothing picked stays empty, so the form can ask for it; otherwise the first option stands in.
  const cur = options.find(o => o.v === value) ?? (required ? undefined : options[0]);
  useEffect(() => watchPopover(pop.current!, btn.current!), []);
  const toggle = () => {
    const p = pop.current!;
    if (isOpen(p)) return p.hidePopover();
    p.showPopover();
    place(p, btn.current!);
    (p.querySelector<HTMLElement>('[aria-selected=true]') ?? p.querySelector<HTMLElement>('.opt'))?.focus();
  };
  const choose = (o: Opt) => {
    pop.current!.hidePopover();
    btn.current!.focus();
    if (o.v !== cur?.v) onChange(o.v);
  };
  const listKeys = (e: KeyboardEvent) => {
    const os = [...pop.current!.querySelectorAll<HTMLElement>('.opt')], i = os.indexOf(e.target as HTMLElement);
    const n = ({ ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: os.length - 1 } as Record<string, number>)[e.key];
    if (n !== undefined) { e.preventDefault(); os[Math.max(0, Math.min(os.length - 1, n))].focus(); }
    if (e.key === 'Tab') pop.current!.hidePopover();
  };
  return (
    <div className={`dd ${className}`}>
      {(name || required) && <input type="hidden" name={name} value={cur?.v ?? ''} data-req={required || undefined} />}
      <button ref={btn} type="button" className="ctl dd-btn" aria-haspopup="listbox" aria-expanded="false" aria-label={label} disabled={disabled}
        onClick={toggle} onKeyDown={e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); toggle(); } }}>
        <span className={`dd-val${cur ? '' : ' unset'}`}>{cur ? cur.html ?? cur.l : t('Choose')}</span><ChevronsUpDown className="chev" />
      </button>
      <div ref={pop} className="pop" popover="auto" role="listbox" aria-label={label} onKeyDown={listKeys}>
        {options.map((o, i) => (
          <Fragment key={o.v}>
            {o.g && o.g !== options[i - 1]?.g && <div className="og">{o.g}</div>}
            <button type="button" className="opt" role="option" data-v={o.v} aria-selected={o === cur} tabIndex={-1} onClick={() => choose(o)}>
              <span className="ol">{o.html ?? o.l}</span>{o.sub && <small>{o.sub}</small>}<Check className="okmark" />
            </button>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
