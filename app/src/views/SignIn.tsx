import { useEffect, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword, GoogleAuthProvider, isSignInWithEmailLink, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithEmailLink, signInWithPopup, updateProfile,
} from 'firebase/auth';
import { t } from '@keyring/shared';
import { auth } from '../firebase';
import { Mark } from '../ui/Shell';
import { REQUIRED, clearMark, markMissing } from '../ui/Dialog';

const MSG: Record<string, string> = {
  'auth/invalid-credential': t('The email or password is wrong'),
  'auth/wrong-password': t('The email or password is wrong'),
  'auth/user-not-found': t('The email or password is wrong'),
  'auth/email-already-in-use': t('There is already an account with this email. Sign in instead'),
  'auth/weak-password': t('Use at least 8 characters for the password'),
  'auth/invalid-email': t('Enter a valid email address'),
  'auth/popup-closed-by-user': '',
  'auth/too-many-requests': t('Too many attempts. Wait a minute and try again'),
  'auth/invalid-action-code': t('This sign-in link has expired or was already used. Ask for a new invitation'),
};
const say = (e: unknown) => MSG[(e as { code?: string }).code ?? ''] ?? (e as Error).message;

/** Email and password, Google, and the sign-in link from an invitation email. */
export default function SignIn() {
  const link = isSignInWithEmailLink(auth, location.href);
  const [mode, setMode] = useState<'in' | 'up' | 'link'>(link ? 'link' : 'in'), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const [email, setEmail] = useState(() => new URLSearchParams(location.search).get('email') ?? '');

  const run = async (f: () => Promise<unknown>) => {
    setErr(''); setBusy(true);
    try { await f(); } catch (e) { setErr(say(e)); } finally { setBusy(false); }
  };
  useEffect(() => {
    // Opened on the device the email was sent to: finish straight away.
    if (link && email) run(async () => { await signInWithEmailLink(auth, email, location.href); history.replaceState(null, '', '/'); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (markMissing(e.currentTarget)) return setErr(REQUIRED);
    const f = new FormData(e.currentTarget), pw = String(f.get('pw') ?? ''), name = String(f.get('name') ?? '').trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr(t('Enter a valid email address'));
    if (mode === 'link') return run(async () => { await signInWithEmailLink(auth, email, location.href); history.replaceState(null, '', '/'); });
    if (mode === 'up' && !name) return setErr(t('Enter your name'));
    if (pw.length < 8) return setErr(t('Use at least 8 characters for the password'));
    run(async () => {
      if (mode === 'in') return signInWithEmailAndPassword(auth, email, pw);
      sessionStorage.setItem('kr-name', name); // the store sends it with the first claim, which can run before updateProfile lands
      const c = await createUserWithEmailAndPassword(auth, email, pw);
      await updateProfile(c.user, { displayName: name });
      await c.user.getIdToken(true); // carry the name into the token the server reads
    });
  };
  const reset = () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr(t('Enter your email first'));
    run(async () => { await sendPasswordResetEmail(auth, email); setNote(t('If {email} has an account, a reset link is on its way', { email })); });
  };

  return (
    <div className="auth">
      <div className="card">
        <div className="brand"><Mark />{t('Keyring')}</div>
        <h1>{mode === 'up' ? t('Create your account') : mode === 'link' ? t('Confirm your email') : t('Sign in')}</h1>
        <p className="sec">{mode === 'link' ? t('Enter the email address the invitation was sent to') : t('Your properties, money and documents, shared with the people you choose')}</p>
        <form className="fields" onSubmit={submit} onInput={clearMark} noValidate>
          {mode === 'up' && <label>{t('Your name')}<input className="ctl" name="name" required autoComplete="name" /></label>}
          <label>{t('Email')}<input className="ctl" type="email" name="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value.trim())} /></label>
          {mode !== 'link' && <label>{t('Password')}<input className="ctl" type="password" name="pw" required autoComplete={mode === 'up' ? 'new-password' : 'current-password'} /></label>}
          <p className="err" role="alert">{err}</p>
          {note && <p className="sec" role="status">{note}</p>}
          <button className="btn pri" disabled={busy}>{mode === 'up' ? t('Create account') : mode === 'link' ? t('Continue') : t('Sign in')}</button>
        </form>
        {mode !== 'link' && (
          <>
            <div className="or"><span>{t('or')}</span></div>
            <button type="button" className="btn" disabled={busy} onClick={() => run(() => signInWithPopup(auth, new GoogleAuthProvider()))}>{t('Continue with Google')}</button>
            <p className="sec auth-f">
              {mode === 'in' ? <>{t('No account yet?')} <button type="button" className="lnk" onClick={() => { setMode('up'); setErr(''); }}>{t('Create one')}</button> · <button type="button" className="lnk" onClick={reset}>{t('Forgot password')}</button></>
                : <>{t('Already have an account?')} <button type="button" className="lnk" onClick={() => { setMode('in'); setErr(''); }}>{t('Sign in')}</button></>}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
