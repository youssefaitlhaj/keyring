import { useState } from 'react';
import type { Portfolio } from '@keyring/shared';
import { useStore } from '../data/Store';
import { savePortfolio } from '../data/write';
import { DForm } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { toast } from '../ui/Toast';
import { t } from '@keyring/shared';

export const COMMON = ['EUR', 'USD', 'GBP', 'CHF', 'MAD', 'CAD', 'AUD', 'BRL', 'AED', 'ZAR', 'JPY'];
export const FIXED_TIP = t('Currency is fixed once a portfolio has properties or transactions');

/** Add a portfolio or rename one. The currency can change only until money is recorded in it. */
export function PortfolioForm({ pf }: { pf?: Portfolio }) {
  const { fx } = useStore(), start = pf?.currency ?? 'EUR';
  const [cur, setCur] = useState(COMMON.includes(start) ? start : 'other'), locked = !!(pf?.hasTx || pf?.propCount);
  return (
    <DForm title={pf ? t('Edit {name}', { name: pf.name }) : t('Add portfolio')} submit={pf ? t('Save') : t('Add portfolio')} onSubmit={async f => {
      const name = String(f.get('name') ?? '').trim(), code = cur === 'other' ? String(f.get('code') ?? '').trim().toUpperCase() : cur;
      if (!name) return t('Enter a name');
      if (!/^[A-Z]{3}$/.test(code)) return t('Use a three-letter currency code, like EUR');
      if (fx && !fx.rates[code]) return t('{code} is not a currency the exchange rates know', { code });
      await savePortfolio({ id: pf?.id, name, currency: locked ? pf!.currency : code });
      toast(pf ? t('Portfolio saved') : t('{name} added. Owners have Full access, everyone else Hidden until you set their roles', { name }));
    }}>
      <label className="full">{t('Name')}<input className="ctl" name="name" required maxLength={100} defaultValue={pf?.name} /></label>
      <label>{t('Currency')}<span data-tip={locked ? FIXED_TIP : undefined}>
          <Dropdown label={t('Currency')} value={cur} onChange={setCur} disabled={locked} options={[...COMMON.map(c => ({ v: c, l: c })), { v: 'other', l: t('Other'), sub: t('Type the code') }]} />
        </span>
      </label>
      <label hidden={cur !== 'other'}>{t('Currency code')}<input className="ctl" name="code" required maxLength={3} defaultValue={COMMON.includes(start) ? '' : start} placeholder="SEK" style={{ textTransform: 'uppercase' }} /></label>
    </DForm>
  );
}
