import { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import { t, fdate } from '@keyring/shared';
import { CalendarGrid } from './CalendarGrid';
import { place, isOpen, watchPopover } from './popover';

export function DatePicker({ value, onChange, label, min, max, optional, name, required }: {
  value: string; onChange: (v: string) => void; label: string; min?: string; max?: string; optional?: boolean; name?: string; required?: boolean;
}) {
  const btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false);
  useEffect(() => { if (value) btn.current?.removeAttribute('aria-invalid'); }, [value]); // a chosen value clears the required mark
  useEffect(() => watchPopover(pop.current!, btn.current!, setOpen), []);
  useEffect(() => { if (open) place(pop.current!, btn.current!); }, [open]);
  const toggle = () => (isOpen(pop.current) ? pop.current!.hidePopover() : pop.current!.showPopover());
  return (
    <div className="dp">
      {(name || required) && <input type="hidden" name={name} value={value} data-req={required || undefined} />}
      <button ref={btn} type="button" className="ctl dp-btn" aria-haspopup="dialog" aria-expanded="false" aria-label={label} onClick={toggle}>
        <span className={`dp-val${value ? '' : ' unset'}`}>{value ? fdate(value) : t('Pick a date')}</span><Calendar />
      </button>
      <div ref={pop} className="pop" popover="auto" role="dialog" aria-label={label}>
        {open && <CalendarGrid value={value} min={min} max={max} optional={optional} autoFocus
          onPick={v => { pop.current!.hidePopover(); btn.current!.focus(); onChange(v); }} />}
      </div>
    </div>
  );
}
