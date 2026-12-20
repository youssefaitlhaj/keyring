import { Link } from 'react-router-dom';
import { ChevronRight, FolderOpen, Landmark, LogOut, Settings, ShieldCheck, Users, Wallet } from 'lucide-react';
import { t } from '@keyring/shared';
import { useStore } from '../data/Store';
import { chooseTheme, useTheme } from '../theme';
import { Avatar, Head } from '../ui/bits';
import { THEMES } from '../ui/Shell';
import { View } from './common';
import { versionText } from '../version';

/** The phone's More tab: the sections that don't fit the tab bar, the theme and signing out. */
export default function More() {
  const s = useStore(), theme = useTheme();
  const roles = s.me?.roles.map(r => s.roles.find(x => x.id === r)?.name).filter(Boolean).join(', ');
  const links = [
    ['/tenants', Users, t('Tenants'), t('{n} people', { n: s.tenants.length })],
    ['/worth', Landmark, t('Net worth'), t('Value after loans and payments still due')],
    ['/money', Wallet, t('Money'), t('Every transaction, exports to CSV')],
    ['/documents', FolderOpen, t('Documents'), t('{n} files', { n: s.docs.length })],
    ['/access', ShieldCheck, t('People and access'), t('Who sees which portfolio')],
    ['/settings', Settings, t('Settings'), t('Profile, alerts, language and currency')],
  ] as const;
  return (
    <View>
      <Head title={t('More')} />
      <div className="more">
        {s.me && <div className="card mme"><Avatar name={s.me.name} photo={s.me.photoUrl} /><div><b>{s.me.name}</b><span className="muted">{roles}</span></div></div>}
        <nav className="card mlist" aria-label={t('More')}>
          {links.map(([to, Icon, name, sub]) => (
            <Link key={to} to={to}><Icon /><span><b>{name}</b><span className="muted">{sub}</span></span><ChevronRight /></Link>
          ))}
        </nav>
        <div className="card mrow">
          <span>{t('Theme')}</span>
          <div className="seg" role="group" aria-label={t('Theme')}>
            {THEMES.map(([k, Icon, n]) => <button key={k} type="button" aria-pressed={theme === k} onClick={() => chooseTheme(k)}><Icon />{n}</button>)}
          </div>
        </div>
        <button type="button" className="btn danger" onClick={() => s.signOut()}><LogOut />{t('Sign out')}</button>
        <p className="muted appver">{versionText()}</p>
      </div>
    </View>
  );
}
