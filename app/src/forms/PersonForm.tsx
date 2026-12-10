import { useState } from 'react';
import type { Member } from '../data/Store';
import { useStore } from '../data/Store';
import { createAccount, invite, updateMember } from '../data/write';
import { DForm, errorText } from '../ui/Dialog';
import { toast } from '../ui/Toast';
import { LV } from '../views/common';
import { t } from '@keyring/shared';

/** Add someone (an emailed invite, or an account with a password set now), or change the roles of someone already in. */
export function PersonForm({ m }: { m?: Member }) {
  const { roles, portfolios, members } = useStore();
  const [how, setHow] = useState<'link' | 'password'>('link'), pw = !m && how === 'password';
  return (
    <DForm title={m ? t('Edit {name}', { name: m.name }) : t('Add person')} submit={m ? t('Save') : pw ? t('Create account') : t('Send invite')} onSubmit={async f => {
      const name = String(f.get('name') ?? '').trim(), email = String(f.get('email') ?? '').trim(), rs = f.getAll('roles').map(String);
      if (!m && !name) return t('Enter a name');
      if (!m && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return t('Enter a valid email');
      if (!rs.length) return t('Tick at least one role');
      if (!m && members.some(x => x.email.toLowerCase() === email.toLowerCase())) return t('Someone already has that email');
      const password = String(f.get('password') ?? '');
      if (pw && password.length < 10) return t('Use at least 10 characters for the password');
      try {
        if (pw) {
          await createAccount({ email, password, name, roles: rs, mustChange: f.get('mustChange') === 'on' });
          return void toast(t('Account created for {v1}', { v1: email.toLowerCase() }));
        }
        if (m) { await updateMember(m.id, rs); toast(t('{name} now has {v1}', { name: m.name, v1: rs.map(r => roles.find(x => x.id === r)?.name).join(', ') })); }
        else { await invite(email, name, rs); toast(t('Invite emailed to {email}', { email })); }
      } catch (e) { return errorText(e); }
    }}>
      <label>{t('Name')}<input className="ctl" name="name" required maxLength={60} defaultValue={m?.name} readOnly={!!m} /></label>
      <label>{t('Email')}<input className="ctl" name="email" required type="email" defaultValue={m?.email} readOnly={!!m} /></label>
      {!m && <>
        <div className="checks how" role="radiogroup" aria-label={t('How they sign in')}>
          <label><input type="radio" name="how" checked={how === 'link'} onChange={() => setHow('link')} />{t('Email them a sign-in link')}</label>
          <label><input type="radio" name="how" checked={how === 'password'} onChange={() => setHow('password')} />{t('Set a password now')}</label>
        </div>
        {pw && <>
          <label>{t('Password')}<input className="ctl" name="password" required type="text" autoComplete="new-password" minLength={10} maxLength={128} spellCheck={false} /></label>
          <label className="full ck"><input type="checkbox" name="mustChange" defaultChecked />{t('Ask them to choose their own password when they first sign in')}</label>
        </>}
      </>}
      <p className="full">{t('Roles. The most generous level of the ones ticked applies on each portfolio')}</p>
      <div className="checks full">{roles.map(r => (
        <label key={r.id}><input type="checkbox" name="roles" value={r.id} defaultChecked={m?.roles.includes(r.id)} />{r.name}{' '}
          <span className="muted">{portfolios.map(f => `${f.name.split(' ')[0]} ${LV[r.levels[f.id] ?? 0]}`).join(' · ')}</span></label>
      ))}</div>
    </DForm>
  );
}
