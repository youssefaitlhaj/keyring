import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Building2, CalendarDays, FolderOpen, Landmark, LayoutDashboard, Monitor, Moon, Settings, ShieldCheck, Sun, SwatchBook, Wallet } from 'lucide-react';
import { setTheme, useTheme, type Theme } from '../theme';
import { Dropdown } from './Dropdown';
import { Avatar } from './bits';

export const NAV = [
  ['/', LayoutDashboard, 'Overview', 'Overview'], ['/properties', Building2, 'Properties', 'Homes'], ['/worth', Landmark, 'Net worth', 'Worth'],
  ['/calendar', CalendarDays, 'Calendar', 'Calendar'], ['/money', Wallet, 'Money', 'Money'], ['/documents', FolderOpen, 'Documents', 'Docs'],
  ['/access', ShieldCheck, 'People and access', 'Access'],
] as const;
const THEMES: [Theme, typeof Sun, string][] = [['light', Sun, 'Light'], ['dark', Moon, 'Dark'], ['system', Monitor, 'System']];

export const Mark = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.5 10.5 12 4l8.5 6.5V20h-17z" /><rect x="9.5" y="13" width="5" height="7" rx="1" /><rect x="6.5" y="11.5" width="2" height="2" fill="currentColor" stroke="none" />
  </svg>
);

/** Left sidebar on desktop, bottom tabs on phones. */
export function Shell({ children, counts = {}, me, onSignOut }: {
  children: ReactNode; counts?: Partial<Record<string, number>>;
  me?: { name: string; photo?: string | null; sub?: string }; onSignOut?: () => void;
}) {
  const theme = useTheme(), nav = useNavigate();
  return (
    <>
      <div className="app">
        <aside className="side" aria-label="Navigation">
          <Link className="brand" to="/"><Mark />Keyring</Link>
          <span className="lbl">Sections</span>
          <nav className="nav main" aria-label="Sections">
            {NAV.map(([to, Icon, name]) => (
              <NavLink key={to} to={to} end={to === '/'}><Icon /><span>{name}</span>{counts[to] !== undefined && <span className="ct">{counts[to]}</span>}</NavLink>
            ))}
          </nav>
          <div className="side-f">
            <nav className="nav sub" aria-label="More">
              {import.meta.env.DEV && <NavLink to="/ui" aria-label="Components"><SwatchBook /><span>Components</span></NavLink>}
              <NavLink to="/settings" aria-label="Settings"><Settings /><span>Settings</span></NavLink>
            </nav>
            <div className="seg icons" role="group" aria-label="Theme">
              {THEMES.map(([k, Icon, n]) => (
                <button key={k} type="button" aria-pressed={theme === k} aria-label={`${n} theme`} data-tip={n} onClick={() => setTheme(k)}><Icon /></button>
              ))}
            </div>
            {me && (
              <Dropdown className="user" label="Account" value="me" onChange={v => (v === 'out' ? onSignOut?.() : nav('/settings'))}
                options={[
                  { v: 'me', l: me.name, html: <><Avatar name={me.name} photo={me.photo} /><span className="dd-name">{me.name}</span></>, sub: me.sub },
                  { v: 'settings', l: 'Settings' }, { v: 'out', l: 'Sign out' },
                ]} />
            )}
          </div>
        </aside>
        <main id="main">{children}</main>
      </div>
      <nav className="tabbar" aria-label="Sections">
        {NAV.map(([to, Icon, , s]) => <NavLink key={to} to={to} end={to === '/'}><Icon />{s}</NavLink>)}
      </nav>
    </>
  );
}
