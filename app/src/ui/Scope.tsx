import { useStore } from '../data/Store';
import { Dropdown } from './Dropdown';
import { t } from '@keyring/shared';

/** The portfolio filter in page headers: All portfolios, then each one the person can see. */
export function Scope() {
  const { portfolios, scope, setScope } = useStore();
  return (
    <div style={{ width: 'max-content', minWidth: 200, maxWidth: '100%' }}>{/* grows to fit a longer name, like "Tous les portefeuilles" */}
      <Dropdown className="pfdd" label={t('Portfolio')} value={scope} onChange={setScope}
        options={[{ v: 'all', l: t('All portfolios') }, ...portfolios.filter(p => !p.archived).map(p => ({ v: p.id, l: p.name, sub: p.currency })), ...portfolios.filter(p => p.archived).map(p => ({ v: p.id, l: p.name, sub: p.currency, g: t('Archived') }))]} />
    </div>
  );
}
