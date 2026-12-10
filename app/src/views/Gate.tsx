import { useState, type ReactNode } from 'react';
import { updatePassword } from 'firebase/auth';
import { auth } from '../firebase';
import { useStore } from '../data/Store';
import { updateProfile } from '../data/write';
import { REQUIRED, clearMark, errorText, markMissing } from '../ui/Dialog';
import SignIn from './SignIn';
import { Mark } from '../ui/Shell';
import { t } from '@keyring/shared';

const Notice = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="auth"><div className="card"><div className="brand"><Mark />{t('Keyring')}</div><h1>{title}</h1>{children}</div></div>
);

/** An admin set this person's first password and asked them to replace it before going further. */
function ChoosePassword() {
  const { user, signOut } = useStore(), [err, setErr] = useState('');
  return (
    <Notice title={t('Choose a new password')}>
      <p className="sec">{t('Your account was set up with a temporary password. Pick your own to continue')}</p>
      <form className="fields" noValidate onInput={clearMark} onSubmit={async e => {
        e.preventDefault();
        if (markMissing(e.currentTarget)) return setErr(REQUIRED);
        const f = new FormData(e.currentTarget), pw = String(f.get('pw')), pw2 = String(f.get('pw2'));
        if (pw.length < 10) return setErr(t('Use at least 10 characters'));
        if (pw !== pw2) return setErr(t('The new passwords differ'));
        try {
          await updatePassword(auth.currentUser!, pw);
          await updateProfile({ mustChangePassword: false });
        } catch (x) {
          setErr((x as { code?: string }).code === 'auth/requires-recent-login' ? t('Sign out, sign in again with the temporary password, then choose yours') : errorText(x));
        }
      }}>
        <label>{t('New password')}<input className="ctl" name="pw" required type="password" autoComplete="new-password" /></label>
        <label>{t('Repeat new password')}<input className="ctl" name="pw2" required type="password" autoComplete="new-password" /></label>
        <p className="err" role="alert">{err}</p>
        <button className="btn pri">{t('Save password')}</button>
      </form>
      <p className="sec">{t('Signed in as')} {user?.email} · <button type="button" className="lnk" onClick={signOut}>{t('Sign out')}</button></p>
    </Notice>
  );
}

/** Shows sign-in, the joining states, or the app once this person's access is known. */
export function Gate({ children }: { children: ReactNode }) {
  const { phase, error, signOut, user, me } = useStore();
  if (phase === 'loading') return <p className="empty">{t('Loading')}</p>;
  if (phase === 'signedOut') return <SignIn />;
  if (phase === 'joining' || phase === 'settingUp') return <Notice title={t('Setting up your access')}><p className="sec">{t('This takes a few seconds')}</p></Notice>;
  if (phase === 'noInvite')
    return (
      <Notice title={t('You are not in this workspace yet')}>
        <p className="sec">{error || t('Ask the owner to invite you')}</p>
        <p className="sec">{t('Signed in as')} {user?.email}</p>
        <button className="btn" onClick={signOut}>{t('Sign out')}</button>
      </Notice>
    );
  if (me?.mustChangePassword) return <ChoosePassword />;
  return <>{children}</>;
}
