import { useState, type ReactNode } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, verifyBeforeUpdateEmail } from 'firebase/auth';
import { Monitor, Moon, Pencil, Plus, Sun, Trash2 } from 'lucide-react';
import { auth } from '../firebase';
import { useStore } from '../data/Store';
import { uploadAvatar } from '../data/files';
import { deleteType, saveType, updateProfile } from '../data/write';
import { DForm, REQUIRED, clearMark, errorText, markMissing, useDialog } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { Avatar, Head } from '../ui/bits';
import { toast } from '../ui/Toast';
import { chooseTheme, useTheme, type Theme } from '../theme';
import { Act, View } from './common';
import type { PropType } from '@keyring/shared';

const NOTIF = [['rent', 'Rent not received', 'The day after rent is due and nothing has arrived'], ['docs', 'Documents about to expire', '60 days before insurance, licences or certificates run out'],
  ['pay', 'Payments to developers', '30 days before each instalment is due'], ['week', 'Weekly summary', 'Every Monday: money in, money out and what needs attention']] as const;
const THEMES: [Theme, typeof Sun, string][] = [['light', Sun, 'Light'], ['dark', Moon, 'Dark'], ['system', Monitor, 'System']];
const Row = ({ t, d, children }: { t: string; d: ReactNode; children: ReactNode }) => <section className="srow"><div><h2>{t}</h2><p>{d}</p></div><div className="card">{children}</div></section>;
const Mini = ({ k }: { k: string }) => <span className="mini" style={{ colorScheme: k }}><i /><b /><b /><b /><u /></span>;
const wrongPw = (e: unknown) => ['auth/wrong-password', 'auth/invalid-credential', 'auth/invalid-login-credentials'].includes((e as { code?: string }).code ?? '');

function TypeForm({ t, order }: { t?: PropType; order: number }) {
  return (
    <DForm title={t ? `Rename ${t.name}` : 'Add a property type'} submit={t ? 'Save' : 'Add type'} onSubmit={async f => {
      const name = String(f.get('name') ?? '').trim();
      await saveType({ id: t?.id, name, order });
      toast(t ? `Renamed to ${name}` : `${name} added`);
    }}>
      <label className="full">Name<input className="ctl" name="name" required maxLength={40} defaultValue={t?.name} /></label>
    </DForm>
  );
}

/** Admins keep the list of property types; one still used by a property can't be removed. */
function Types() {
  const { types, props } = useStore(), { open } = useDialog();
  const n = (id: string) => props.filter(p => p.type === id).length;
  const used = (k: number) => `Used by ${k} ${k === 1 ? 'property' : 'properties'}`;
  return (
    <Row t="Property types" d="The kinds of property people pick from. Only admins change this list">
      <div className="tlist">{types.map(ty => (
        <div className="trow" key={ty.id}>
          <span>{ty.name}</span><span className="muted">{n(ty.id) ? used(n(ty.id)) : 'Not used'}</span>
          <button type="button" className="ib" aria-label={`Rename ${ty.name}`} onClick={() => open(<TypeForm t={ty} order={ty.order} />)}><Pencil /></button>
          <Act className="ib" label={`Remove ${ty.name}`} ok={!n(ty.id)} tip={used(n(ty.id))} onClick={() => open(
            <DForm title={`Remove ${ty.name}?`} submit="Remove" danger onSubmit={async () => { await deleteType(ty.id); toast(`${ty.name} removed`); }}>
              <p className="full">No property uses it.</p>
            </DForm>)}><Trash2 /></Act>
        </div>
      ))}</div>
      <div className="sfoot"><button type="button" className="btn" onClick={() => open(<TypeForm order={Math.max(-1, ...types.map(x => x.order)) + 1} />)}><Plus />Add type</button></div>
    </Row>
  );
}

export default function Settings() {
  const { me, roles, fx, admin } = useStore(), theme = useTheme(), user = auth.currentUser!;
  const [cur, setCur] = useState(me?.displayCurrency ?? 'EUR'), [err, setErr] = useState(''), [pwErr, setPwErr] = useState('');
  const [notif, setNotif] = useState<Record<string, boolean>>(me?.notif ?? {});
  if (!me) return null;
  const hasPw = user.providerData.some(p => p.providerId === 'password');
  const currencies = ['EUR', ...Object.keys(fx?.rates ?? {}).filter(c => c !== 'EUR').sort()];
  const roleNames = me.roles.map(r => roles.find(x => x.id === r)?.name ?? r).join(', ');
  return (
    <View>
      <Head title="Settings" sub="Your profile, how Keyring looks and what it emails you about" />
      <Row t="Profile" d="Your photo and details, as other people on your portfolios see them">
        <form noValidate onInput={clearMark} onChange={clearMark} onSubmit={async e => {
          e.preventDefault();
          if (markMissing(e.currentTarget)) return setErr(REQUIRED);
          const f = new FormData(e.currentTarget), name = String(f.get('name') ?? '').trim(), email = String(f.get('email') ?? '').trim(), phone = String(f.get('phone') ?? '').trim();
          if (!name) return setErr('Enter your name');
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr('Enter a valid email');
          if (phone && !/^\+?[\d\s()-]{6,20}$/.test(phone)) return setErr('Enter a phone number using digits');
          try {
            await updateProfile({ name, phone, displayCurrency: cur });
            setErr('');
            if (email.toLowerCase() !== (user.email ?? '').toLowerCase()) {
              await verifyBeforeUpdateEmail(user, email);
              toast(`We sent a link to ${email}. Your email changes when you open it`);
            } else toast('Profile saved');
          } catch (x) { setErr((x as { code?: string }).code === 'auth/requires-recent-login' ? 'Sign out and in again, then change your email' : errorText(x)); }
        }}>
          <div className="photo"><Avatar name={me.name} photo={me.photoUrl} cls="lg" /><div>
            <div className="acts">
              <label className="btn"><input className="vh" type="file" name="photo" accept="image/png,image/jpeg,image/webp" onChange={async e => {
                const f = e.target.files?.[0]; e.target.value = '';
                if (!f) return;
                try { await updateProfile({ photoPath: await uploadAvatar(user.uid, f) }); toast('Photo updated'); } catch (x) { toast(errorText(x)); }
              }} />{me.photoPath ? 'Replace photo' : 'Upload photo'}</label>
              {me.photoPath && <button type="button" className="btn ghost" onClick={() => updateProfile({ photoPath: null }).then(() => toast('Photo removed'))}>Remove</button>}
            </div>
            <p className="muted">PNG, JPG or WebP, up to 5 MB</p>
          </div></div>
          <div className="fields2">
            <label>Full name<input className="ctl" name="name" required maxLength={60} autoComplete="name" defaultValue={me.name} /></label>
            <label>Email<input className="ctl" name="email" required type="email" autoComplete="email" defaultValue={user.email ?? me.email} /></label>
            <label>Phone<input className="ctl" name="phone" type="tel" maxLength={20} autoComplete="tel" placeholder="Optional" defaultValue={me.phone} /></label>
            <label>Display currency<Dropdown label="Display currency" value={cur} onChange={setCur} options={currencies.map(c => ({ v: c, l: c }))} /></label>
            <label>Roles<span className="ctl ro">{roleNames}</span></label>
          </div>
          <p className="muted" style={{ fontSize: 12.5 }}>Totals across portfolios with different currencies are shown in your display currency</p>
          <p className="err" role="alert">{err}</p>
          <div className="sfoot"><button className="btn pri">Save profile</button></div>
        </form>
      </Row>
      <Row t="Appearance" d="Light, dark, or the same as your device. Saved in this browser">
        <div className="themes" role="radiogroup" aria-label="Theme">{THEMES.map(([k, Icon, n]) => (
          <button key={k} type="button" className="tcard" role="radio" aria-checked={theme === k} onClick={() => chooseTheme(k)}>
            <span className="tprev">{k === 'system' ? <><Mini k="light" /><Mini k="dark" /></> : <Mini k={k} />}</span><span className="tl"><Icon />{n}</span>
          </button>
        ))}</div>
      </Row>
      <Row t="Email notifications" d={<>Sent to {me.email}. Saved now, sent once email delivery is set up</>}>
        {NOTIF.map(([k, t, d]) => (
          <label key={k} className="sw nrow"><span><b>{t}</b><small>{d}</small></span>
            <input type="checkbox" role="switch" checked={!!notif[k]} onChange={e => { const n = { ...notif, [k]: e.target.checked }; setNotif(n); updateProfile({ notif: n }).catch(x => toast(errorText(x))); }} /></label>
        ))}
      </Row>
      {admin && <Types />}
      <Row t="Password" d={hasPw ? 'At least 10 characters' : 'You sign in with Google or an email link, so there is no password to change'}>
        {hasPw ? (
          <form className="pw" noValidate onInput={clearMark} onChange={clearMark} onSubmit={async e => {
            e.preventDefault();
            if (markMissing(e.currentTarget)) return setPwErr(REQUIRED);
            const form = e.currentTarget, f = new FormData(form), c = String(f.get('cur')), pw = String(f.get('pw')), pw2 = String(f.get('pw2'));
            if (pw.length < 10) return setPwErr('Use at least 10 characters');
            if (pw !== pw2) return setPwErr('The new passwords differ');
            try {
              await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, c));
              await updatePassword(user, pw);
              form.reset(); setPwErr(''); toast('Password changed');
            } catch (x) { setPwErr(wrongPw(x) ? 'The current password is wrong' : errorText(x)); }
          }}>
            <div className="fields2">
              <label>Current password<input className="ctl" name="cur" type="password" required autoComplete="current-password" /></label><span />
              <label>New password<input className="ctl" name="pw" type="password" required autoComplete="new-password" /></label>
              <label>Repeat new password<input className="ctl" name="pw2" type="password" required autoComplete="new-password" /></label>
            </div>
            <p className="err" role="alert">{pwErr}</p>
            <div className="sfoot"><button className="btn">Change password</button></div>
          </form>
        ) : <p className="sec">Nothing to change here</p>}
      </Row>
    </View>
  );
}
