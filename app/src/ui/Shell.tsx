import type { ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Building2, CalendarDays, FolderOpen, Landmark, LayoutDashboard, Menu, Monitor, Moon, Settings, ShieldCheck, Sun, Users, Wallet } from 'lucide-react';
import { chooseTheme, useTheme, type Theme } from '../theme';
import { Dropdown } from './Dropdown';
import { useDialog } from './Dialog';
import { Avatar } from './bits';
import { AddTxButton } from '../views/common';
import { t } from '@keyring/shared';

export const NAV = [
  ['/', LayoutDashboard, t('Overview'), t('Overview|tab')], ['/properties', Building2, t('Properties'), t('Homes')], ['/tenants', Users, t('Tenants'), t('Tenants')], ['/worth', Landmark, t('Net worth'), t('Worth')],
  ['/calendar', CalendarDays, t('Calendar'), t('Calendar|tab')], ['/money', Wallet, t('Money'), t('Money')], ['/documents', FolderOpen, t('Documents'), t('Docs')],
  ['/access', ShieldCheck, t('People and access'), t('Access')],
] as const;
export const THEMES: [Theme, typeof Sun, string][] = [['light', Sun, t('Light')], ['dark', Moon, t('Dark')], ['system', Monitor, t('System')]];

export const Mark = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 10 12 3.5 20 10v10.5H4z" /><circle cx="12" cy="12.5" r="2.2" /><path d="M11 14.5 10.3 18h3.4L13 14.5" />
  </svg>
);

/** Sections reached through More on a phone, so its tab lights up on them. */
const UNDER_MORE = ['/more', '/tenants', '/worth', '/money', '/documents', '/access', '/settings'];

/** Left sidebar on desktop; on phones five tabs: four places and, in the middle, adding a transaction. */
export function Shell({ children, counts = {}, me, onSignOut, alerts = 0 }: {
  children: ReactNode; counts?: Partial<Record<string, number>>; alerts?: number;
  me?: { name: string; photo?: string | null; sub?: string }; onSignOut?: () => void;
}) {
  const theme = useTheme(), nav = useNavigate(), { pathname } = useLocation(), { page } = useDialog();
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
            <Link className="bell" to="/attention" aria-label={t('Needs attention, {n} items', { n: alerts })}><Bell />{alerts > 0 && <i />}</Link>
            {me && (
              <Dropdown className="user" label={t('Account')} value="me" onChange={v => (v === 'out' ? onSignOut?.() : nav('/settings'))}
                options={[
                  { v: 'me', l: me.name, html: <><Avatar name={me.name} photo={me.photo} /><span className="dd-name">{me.name}</span></>, sub: me.sub },
                  { v: 'settings', l: t('Settings') }, { v: 'out', l: t('Sign out') },
                ]} />
            )}
          </div>
        </aside>
        <main id="main">
          {/* A form opened as a page on a phone; the view stays mounted behind it, keeping its filters and scroll */}
          {page && <div className="view pageform" tabIndex={-1}>{page}</div>}
          <div className="pagebody" hidden={!!page}>{children}</div>
        </main>
      </div>
      <nav className="tabbar" aria-label={t('Sections')}>
        <NavLink to="/" end><LayoutDashboard />{t('Home')}</NavLink>
        <NavLink to="/properties"><Building2 />{t('Properties')}</NavLink>
        <AddTxButton className="tabadd" iconOnly quick />
        <NavLink to="/calendar"><CalendarDays />{t('Calendar|tab')}</NavLink>
        <Link to="/more" aria-current={UNDER_MORE.some(x => pathname.startsWith(x)) ? 'page' : undefined}><Menu />{t('More')}</Link>
      </nav>
    </>
  );
}
