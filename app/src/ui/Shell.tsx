import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Building2, CalendarDays, FolderOpen, Landmark, LayoutDashboard, Monitor, Moon, Settings, ShieldCheck, Sun, Wallet } from 'lucide-react';
import { chooseTheme, useTheme, type Theme } from '../theme';
import { Dropdown } from './Dropdown';
import { Avatar } from './bits';
import { t } from '@keyring/shared';

export const NAV = [
  ['/', LayoutDashboard, t('Overview'), t('Overview|tab')], ['/properties', Building2, t('Properties'), t('Homes')], ['/worth', Landmark, t('Net worth'), t('Worth')],
  ['/calendar', CalendarDays, t('Calendar'), t('Calendar|tab')], ['/money', Wallet, t('Money'), t('Money')], ['/documents', FolderOpen, t('Documents'), t('Docs')],
  ['/access', ShieldCheck, t('People and access'), t('Access')],
] as const;
const THEMES: [Theme, typeof Sun, string][] = [['light', Sun, t('Light')], ['dark', Moon, t('Dark')], ['system', Monitor, t('System')]];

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
        <aside className="side" aria-label={t('Navigation')}>
          <Link className="brand" to="/"><Mark />{t('Keyring')}</Link>
          <span className="lbl">{t('Sections')}</span>
          <nav className="nav main" aria-label={t('Sections')}>
            {NAV.map(([to, Icon, name]) => (
              <NavLink key={to} to={to} end={to === '/'}><Icon /><span>{name}</span>{counts[to] !== undefined && <span className="ct">{counts[to]}</span>}</NavLink>
            ))}
          </nav>
          <div className="side-f">
            <nav className="nav sub" aria-label={t('More')}>
              <NavLink to="/settings" aria-label={t('Settings')}><Settings /><span>{t('Settings')}</span></NavLink>
            </nav>
            <div className="seg icons" role="group" aria-label={t('Theme')}>
              {THEMES.map(([k, Icon, n]) => (
                <button key={k} type="button" aria-pressed={theme === k} aria-label={t('{n} theme', { n })} data-tip={n} onClick={() => chooseTheme(k)}><Icon /></button>
              ))}
            </div>
            {me && (
              <Dropdown className="user" label={t('Account')} value="me" onChange={v => (v === 'out' ? onSignOut?.() : nav('/settings'))}
                options={[
                  { v: 'me', l: me.name, html: <><Avatar name={me.name} photo={me.photo} /><span className="dd-name">{me.name}</span></>, sub: me.sub },
                  { v: 'settings', l: t('Settings') }, { v: 'out', l: t('Sign out') },
                ]} />
            )}
          </div>
        </aside>
        <main id="main">{children}</main>
      </div>
      <nav className="tabbar" aria-label={t('Sections')}>
        {NAV.map(([to, Icon, , s]) => <NavLink key={to} to={to} end={to === '/'}><Icon />{s}</NavLink>)}
      </nav>
    </>
  );
}
