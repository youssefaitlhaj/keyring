import { useStore } from '../data/Store';
import { Dropdown } from './Dropdown';

/** The portfolio filter in page headers: All portfolios, then each one the person can see. */
export function Scope() {
  const { portfolios, scope, setScope } = useStore();
  return (
    <div style={{ width: 200 }}>
      <Dropdown className="pfdd" label="Portfolio" value={scope} onChange={setScope}
        options={[{ v: 'all', l: 'All portfolios' }, ...portfolios.map(p => ({ v: p.id, l: p.name, sub: p.currency }))]} />
    </div>
  );
}
