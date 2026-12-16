import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { t, convert, convertAmount, fmt, type Property } from '@keyring/shared';
import { useStore } from '../data/Store';
import { moveProperty } from '../data/write';
import { DForm, errorText } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { toast } from '../ui/Toast';

/** Moves a property, with its money, stays and documents, to another portfolio; amounts convert at today's rate. */
export function MoveForm({ p }: { p: Property }) {
  const { portfolios, level, live, curOf, propCur, pfName, fx } = useStore();
  const targets = portfolios.filter(f => f.id !== p.pf && live(f.id) && level(f.id) === 3);
  const [to, setTo] = useState(''), nav = useNavigate();
  // A property with its own currency keeps it; otherwise its amounts follow the new portfolio's.
  const from = propCur(p), cur = to && !p.currency ? curOf(to) : from, rate = to ? convert(1, from, cur, fx) : 1;
  return (
    <DForm title={t('Move {code} to another portfolio', { code: p.code })} submit={t('Move')} onSubmit={async () => {
      let code: string;
      try { ({ code } = await moveProperty(p.id, to)); } catch (e) { return errorText(e); }
      toast(t('{code} moved to {pf}, now {next}', { code: p.code, pf: pfName(to), next: code }));
      nav(`/properties/${encodeURIComponent(code)}`, { replace: true });
    }}>
      <label className="full">{t('Portfolio')}<Dropdown label={t('Portfolio')} required value={to} onChange={setTo} options={targets.map(f => ({ v: f.id, l: f.name, sub: f.currency }))} /></label>
      <p className="full sec">{!to ? t('Its money, stays and documents go with it, and it takes the next code in that portfolio')
        : !rate ? t('No exchange rate between {from} and {cur} yet', { from, cur })
        : from === cur ? t('Amounts stay in {cur}', { cur })
        : t('Price {v1} becomes {v2}. Every amount converts at today\'s rate, 1 {from} = {v3} {cur}', { v1: fmt(p.price, from), v2: fmt(convertAmount(p.price, rate), cur), from, v3: rate.toFixed(4), cur })}</p>
    </DForm>
  );
}
