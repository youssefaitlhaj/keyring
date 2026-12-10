import { useState } from 'react';
import { convert, convertAmount, fmt, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { moveProperty } from '../data/write';
import { DForm, errorText } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { toast } from '../ui/Toast';

/** Moves a property, with its money, stays and documents, to another portfolio; amounts convert at today's rate. */
export function MoveForm({ p }: { p: Property }) {
  const { portfolios, level, live, curOf, pfName, fx } = useStore();
  const targets = portfolios.filter(f => f.id !== p.pf && live(f.id) && level(f.id) === 3);
  const [to, setTo] = useState('');
  const from = curOf(p.pf), cur = to ? curOf(to) : from, rate = to ? convert(1, from, cur, fx) : 1;
  return (
    <DForm title={`Move ${p.code} to another portfolio`} submit="Move" onSubmit={async () => {
      try { await moveProperty(p.id, to); } catch (e) { return errorText(e); }
      toast(`${p.code} moved to ${pfName(to)}`);
    }}>
      <label className="full">Portfolio<Dropdown label="Portfolio" required value={to} onChange={setTo} options={targets.map(f => ({ v: f.id, l: f.name, sub: f.currency }))} /></label>
      <p className="full sec">{!to ? 'Its money, stays and documents go with it. The code stays the same'
        : !rate ? `No exchange rate between ${from} and ${cur} yet`
        : from === cur ? `Amounts stay in ${cur}`
        : `Price ${fmt(p.price, from)} becomes ${fmt(convertAmount(p.price, rate), cur)}. Every amount converts at today's rate, 1 ${from} = ${rate.toFixed(4)} ${cur}`}</p>
    </DForm>
  );
}
