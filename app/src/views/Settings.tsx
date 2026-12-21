import { useEffect, useState, type ReactNode } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, verifyBeforeUpdateEmail } from 'firebase/auth';
import { Monitor, Moon, Pencil, Plus, Search, Sun, Trash2 } from 'lucide-react';
import { auth } from '../firebase';
import { useStore } from '../data/Store';
import { uploadAvatar } from '../data/files';
import { addCategory, deleteType, recategorize, saveType, updateProfile } from '../data/write';
import { DForm, REQUIRED, clearMark, errorText, markMissing, useDialog } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { Avatar, Head } from '../ui/bits';
import { toast } from '../ui/Toast';
import { chooseTheme, useTheme, type Theme } from '../theme';
import { Act, View } from './common';
import { APP_CATS, fold, locale, type Category, type PropType } from '@keyring/shared';
import { getLang, t, type Lang } from '@keyring/shared';
import { applyLang } from '../lang';
import { abc } from '../forms/fields';
import { alertState, deviceId, disableAlerts, enableAlerts, type AlertState } from '../data/push';
import { versionText } from '../version';

const NOTIF = [['checkin', t('Guest check-ins'), t('The day before and the morning of each check-in')], ['rent', t('Rent not received'), t('The day after rent is due and nothing has arrived')],
  ['docs', t('Documents about to expire'), t('60, 30 and 7 days before insurance, licences or certificates run out')],
  ['pay', t('Purchase payments'), t('Each day of the week before an instalment is due')], ['week', t('Weekly summary'), t('Every Monday: how many things need attention')]] as const;
const THEMES: [Theme, typeof Sun, string][] = [['light', Sun, t('Light')], ['dark', Moon, t('Dark')], ['system', Monitor, t('System')]];
const Row = ({ t, d, children }: { t: string; d: ReactNode; children: ReactNode }) => <section className="srow"><div><h2>{t}</h2><p>{d}</p></div><div className="card">{children}</div></section>;
const Mini = ({ k }: { k: string }) => <span className="mini" style={{ colorScheme: k }}><i /><b /><b /><b /><u /></span>;
const wrongPw = (e: unknown) => ['auth/wrong-password', 'auth/invalid-credential', 'auth/invalid-login-credentials'].includes((e as { code?: string }).code ?? '');

function TypeForm({ t: ty, order }: { t?: PropType; order: number }) {
  return (
    <DForm title={ty ? t('Rename {name}', { name: ty.name }) : t('Add a property type')} submit={ty ? t('Save') : t('Add type')} onSubmit={async f => {
      const name = String(f.get('name') ?? '').trim();
      await saveType({ id: ty?.id, name, order });
      toast(ty ? t('Renamed to {name}', { name }) : t('{name} added', { name }));
    }}>
      <label className="full">{t('Name')}<input className="ctl" name="name" required maxLength={40} defaultValue={ty?.name} /></label>
    </DForm>
  );
}

const FIRST = 6;
/** A Settings list that stays short: the first six, a search over all of them, and Show all / Show fewer. */
function ShortList<T>({ items, name, render, label, none }: { items: T[]; name: (x: T) => string; render: (x: T) => ReactNode; label: string; none: string }) {
  const [q, setQ] = useState(''), [all, setAll] = useState(false), needle = fold(q);
  const hits = items.filter(x => !needle || fold(name(x)).includes(needle)), shown = needle || all ? hits : hits.slice(0, FIRST);
  return (
    <>
      {items.length > FIRST && <label className="search slsearch"><Search /><span className="vh">{label}</span><input className="ctl" type="search" placeholder={t('Search')} value={q} onChange={e => setQ(e.target.value)} /></label>}
      <div className="slist">{shown.map(render)}</div>
      {!hits.length && <p className="muted slnone">{none}</p>}
      {!needle && hits.length > FIRST && <button type="button" className="slmore" onClick={() => setAll(!all)}>{all ? t('Show fewer') : t('Show all {n}', { n: hits.length })}</button>}
    </>
  );
}
/** One row of a Settings list: the name, how much it is used, then rename and remove at the right edge. */
const SRow = ({ name, use, children }: { name: ReactNode; use: string; children: ReactNode }) => (
  <div className="sli"><span className="sln">{name}</span><span className="slu">{use}</span>{children}</div>
);

/** Admins keep the list of property types; one still used by a property can't be removed. */
function Types() {
  const { types, props } = useStore(), { open } = useDialog();
  const n = (id: string) => props.filter(p => p.type === id).length;
  const used = (k: number) => t('Used by {k} {v1}', { k, v1: k === 1 ? 'property' : 'properties' });
  return (
    <Row t={t('Property types')} d={t('The kinds of property people pick from. Only admins change this list')}>
      <ShortList items={[...types].sort((a, b) => a.name.localeCompare(b.name, locale()))} name={ty => ty.name} label={t('Search property types')} none={t('No type matches')} render={ty => (
        <SRow key={ty.id} name={ty.name} use={n(ty.id) ? used(n(ty.id)) : t('Not used')}>
          <button type="button" className="ib" aria-label={t('Rename {name}', { name: ty.name })} onClick={() => open(<TypeForm t={ty} order={ty.order} />)}><Pencil /></button>
          <Act className="ib" label={t('Remove {name}', { name: ty.name })} ok={!n(ty.id)} tip={used(n(ty.id))} onClick={() => open(
            <DForm title={t('Remove {name}?', { name: ty.name })} submit={t('Remove')} danger onSubmit={async () => { await deleteType(ty.id); toast(t('{name} removed', { name: ty.name })); }}>
              <p className="full">{t('No property uses it.')}</p>
            </DForm>)}><Trash2 /></Act>
        </SRow>
      )} />
      <div className="sfoot"><button type="button" className="btn" onClick={() => open(<TypeForm order={Math.max(-1, ...types.map(x => x.order)) + 1} />)}><Plus />{t('Add type')}</button></div>
    </Row>
  );
}

/** A category's new name; transactions filed under it follow (see the recategorize function). */
function CatForm({ c, type }: { c?: Category; type: 'in' | 'out' }) {
  const { cats } = useStore();
  return (
    <DForm title={c ? t('Rename {name}', { name: t(c.name) }) : type === 'out' ? t('Add expense category') : t('Add income category')} submit={c ? t('Save') : t('Add category')} onSubmit={async f => {
      const name = String(f.get('name') ?? '').trim();
      if (cats.some(x => x.type === type && x.id !== c?.id && fold(x.name) === fold(name))) return t('There is already a category with that name');
      try { await (c ? recategorize(c.id, { name }) : addCategory(name, type)); } catch (e) { return errorText(e); }
      toast(c ? t('Renamed to {name}', { name }) : t('{name} added', { name }));
    }}>
      <label className="full">{t('Name')}<input className="ctl" name="name" required maxLength={40} defaultValue={c ? t(c.name) : ''} /></label>
      {c && <p className="full sec">{t('Its transactions take the new name too.')}</p>}
    </DForm>
  );
}

/** Removing a category moves its transactions to another of the same kind first. */
function RemoveCat({ c, n }: { c: Category; n: number }) {
  const { cats } = useStore(), others = cats.filter(x => x.type === c.type && x.id !== c.id);
  const [into, setInto] = useState((others.find(x => x.name === (c.type === 'out' ? 'Other expense' : 'Other income')) ?? others[0])?.id ?? ''); // i18n-skip: values
  return (
    <DForm title={t('Remove {name}?', { name: t(c.name) })} submit={n ? t('Move and remove') : t('Remove')} danger onSubmit={async () => {
      try { await recategorize(c.id, { into }); } catch (e) { return errorText(e); }
      toast(t('{name} removed', { name: t(c.name) }));
    }}>
      <p className="full sec">{n ? t('It is on {n} transactions. They move to the category you pick, then it goes.', { n }) : t('No transaction uses it.')}</p>
      {n > 0 && <label className="full">{t('Move them to')}<Dropdown label={t('Move them to')} value={into} onChange={setInto} options={others.map(x => ({ v: x.id, l: t(x.name) })).sort(abc)} /></label>}
    </DForm>
  );
}

/** Admins keep the income and expense categories; the ones the app reads by name stay as they are. */
function Categories() {
  const { cats, txs } = useStore(), { open } = useDialog(), [type, setType] = useState<'out' | 'in'>('out');
  const n = (c: Category) => txs.filter(x => x.type === c.type && x.cat === c.name).length;
  const list = cats.filter(c => c.type === type).sort((a, b) => t(a.name).localeCompare(t(b.name), locale()));
  const fixed = t('The app relies on it, so it stays as it is');
  return (
    <Row t={t('Transaction categories')} d={t('What income and expenses are filed under. A renamed category renames its transactions too')}>
      <div className="seg slseg" role="group" aria-label={t('Kind')}>
        {(['out', 'in'] as const).map(k => <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)}>{k === 'out' ? t('Expenses') : t('Income')} <span className="muted">{cats.filter(c => c.type === k).length}</span></button>)}
      </div>
      <ShortList key={type} items={list} name={c => t(c.name)} label={t('Search categories')} none={t('No category matches')} render={c => {
        const k = n(c), app = APP_CATS.includes(c.name);
        return (
          <SRow key={c.id} name={<>{t(c.name)}{app && <small className="muted"> · {t('Used by the app')}</small>}</>} use={k === 1 ? t('Used once') : k ? t('Used {k} times', { k }) : t('Not used')}>
            <Act className="ib" label={t('Rename {name}', { name: t(c.name) })} ok={!app} tip={fixed} onClick={() => open(<CatForm c={c} type={c.type} />)}><Pencil /></Act>
            <Act className="ib" label={t('Remove {name}', { name: t(c.name) })} ok={!app} tip={fixed} onClick={() => open(<RemoveCat c={c} n={k} />)}><Trash2 /></Act>
          </SRow>
        );
      }} />
      <div className="sfoot"><button type="button" className="btn" onClick={() => open(<CatForm type={type} />)}><Plus />{type === 'out' ? t('Add expense category') : t('Add income category')}</button></div>
    </Row>
  );
}

/** Phone and browser alerts for this device. They reach only the portfolios the person can see. */
function Alerts() {
  const [st, setSt] = useState<AlertState | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { alertState().then(setSt, () => setSt('unsupported')); }, []);
  const run = async (go: () => Promise<AlertState>, done: string) => {
    setBusy(true);
    try { const r = await go(); setSt(r); if (r === 'on' || r === 'off') toast(done); } catch (e) { toast(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Row t={t('Alerts on this device')} d={t('A notification each morning at 8 for what you switch on below')}>
      <div className="arow">
        {st === 'on' ? <><span>{t('On for this device')}</span><button type="button" className="btn" disabled={busy} onClick={() => run(async () => { await disableAlerts(deviceId()!); return 'off'; }, t('Alerts off for this device'))}>{t('Turn off')}</button></>
          : st === 'off' ? <button type="button" className="btn pri" disabled={busy} onClick={() => run(enableAlerts, t('Alerts on for this device'))}>{t('Turn on alerts')}</button>
          : st === 'denied' ? <span className="muted">{t("Alerts are blocked in this browser's settings")}</span>
          : st === 'ios' ? <span className="muted">{t('On iPhone, add Keyring to your home screen first (Share, then Add to Home Screen)')}</span>
          : st === 'unsupported' ? <span className="muted">{t("This browser can't show alerts")}</span> : null}
      </div>
    </Row>
  );
}

export default function Settings() {
  const { me, roles, fx, admin } = useStore(), theme = useTheme(), user = auth.currentUser!;
  const [lang, setLang] = useState<Lang>(getLang()), [cur, setCur] = useState(me?.displayCurrency ?? 'EUR'), [err, setErr] = useState(''), [pwErr, setPwErr] = useState(''), [upping, setUpping] = useState(false);
  const [notif, setNotif] = useState<Record<string, boolean>>(me?.notif ?? {});
  if (!me) return null;
  const hasPw = user.providerData.some(p => p.providerId === 'password');
  const currencies = ['EUR', ...Object.keys(fx?.rates ?? {}).filter(c => c !== 'EUR').sort()];
  const roleNames = me.roles.map(r => roles.find(x => x.id === r)?.name ?? r).join(', ');
  return (
    <View>
      <Head title={t('Settings')} />
      <Row t={t('Profile')} d={t('Your photo and details, as other people on your portfolios see them')}>
        <form noValidate onInput={clearMark} onChange={clearMark} onSubmit={async e => {
          e.preventDefault();
          if (markMissing(e.currentTarget)) return setErr(REQUIRED);
          const f = new FormData(e.currentTarget), name = String(f.get('name') ?? '').trim(), email = String(f.get('email') ?? '').trim(), phone = String(f.get('phone') ?? '').trim();
          if (!name) return setErr(t('Enter your name'));
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr(t('Enter a valid email'));
          if (phone && !/^\+?[\d\s()-]{6,20}$/.test(phone)) return setErr(t('Enter a phone number using digits'));
          try {
            // The email link first: saving a new language reloads the page as soon as the profile changes.
            const newEmail = email.toLowerCase() !== (user.email ?? '').toLowerCase();
            if (newEmail) await verifyBeforeUpdateEmail(user, email);
            await updateProfile({ name, phone, displayCurrency: cur, lang });
            setErr('');
            toast(newEmail ? t('We sent a link to {email}. Your email changes when you open it', { email }) : t('Profile saved'));
            applyLang(lang);
          } catch (x) { setErr((x as { code?: string }).code === 'auth/requires-recent-login' ? t('Sign out and in again, then change your email') : errorText(x)); }
        }}>
          <div className="photo"><Avatar name={me.name} photo={me.photoUrl} cls="lg" /><div>
            <div className="acts">
              <label className="btn" aria-busy={upping}><input className="vh" type="file" name="photo" accept="image/png,image/jpeg,image/webp" disabled={upping} onChange={async e => {
                const f = e.target.files?.[0]; e.target.value = '';
                if (!f) return;
                setUpping(true);
                try { await updateProfile({ photoPath: await uploadAvatar(user.uid, f) }); toast(t('Photo updated')); } catch (x) { toast(errorText(x)); } finally { setUpping(false); }
              }} />{me.photoPath ? t('Replace photo') : t('Upload photo')}</label>
              {me.photoPath && <button type="button" className="btn ghost" onClick={() => updateProfile({ photoPath: null }).then(() => toast(t('Photo removed')))}>{t('Remove')}</button>}
            </div>
            <p className="muted">{t('PNG, JPG or WebP, up to 5 MB')}</p>
          </div></div>
          <div className="fields2">
            <label>{t('Full name')}<input className="ctl" name="name" required maxLength={60} autoComplete="name" defaultValue={me.name} /></label>
            <label>{t('Email')}<input className="ctl" name="email" required type="email" autoComplete="email" defaultValue={user.email ?? me.email} /></label>
            <label>{t('Phone')}<input className="ctl" name="phone" type="tel" maxLength={20} autoComplete="tel" placeholder={t('Optional')} defaultValue={me.phone} /></label>
            <label>{t('Language')}<Dropdown label={t('Language')} value={lang} onChange={v => setLang(v as Lang)} options={[{ v: 'en', l: 'English' /* i18n-skip: each language in its own words */ }, { v: 'fr', l: 'Français' /* i18n-skip */ }]} /></label>
            <label>{t('Display currency')}<Dropdown label={t('Display currency')} value={cur} onChange={setCur} options={currencies.map(c => ({ v: c, l: c }))} /></label>
            <label>{t('Roles')}<span className="ctl ro">{roleNames}</span></label>
          </div>
          <p className="muted" style={{ fontSize: 12.5 }}>{t('Totals across portfolios with different currencies are shown in your display currency')}</p>
          <p className="err" role="alert">{err}</p>
          <div className="sfoot"><button className="btn pri">{t('Save profile')}</button></div>
        </form>
      </Row>
      <Row t={t('Appearance')} d={t('Light, dark, or the same as your device. Follows you to your other devices')}>
        <div className="themes" role="radiogroup" aria-label={t('Theme')}>{THEMES.map(([k, Icon, n]) => (
          <button key={k} type="button" className="tcard" role="radio" aria-checked={theme === k} onClick={() => chooseTheme(k)}>
            <span className="tprev">{k === 'system' ? <><Mini k="light" /><Mini k="dark" /></> : <Mini k={k} />}</span><span className="tl"><Icon />{n}</span>
          </button>
        ))}</div>
      </Row>
      <Alerts />
      <Row t={t('Notifications')} d={t('Sent as alerts to the devices you turn on above, and by email to {email} once email delivery is set up', { email: me.email })}>
        {NOTIF.map(([k, title, d]) => (
          <label key={k} className="sw nrow"><span><b>{title}</b><small>{d}</small></span>
            <input type="checkbox" role="switch" checked={!!notif[k]} onChange={e => { const n = { ...notif, [k]: e.target.checked }; setNotif(n); updateProfile({ notif: n }).catch(x => toast(errorText(x))); }} /></label>
        ))}
      </Row>
      {admin && <Categories />}
      {admin && <Types />}
      <Row t={t('Password')} d={hasPw ? t('At least 10 characters') : t('You sign in with Google or an email link, so there is no password to change')}>
        {hasPw ? (
          <form className="pw" noValidate onInput={clearMark} onChange={clearMark} onSubmit={async e => {
            e.preventDefault();
            if (markMissing(e.currentTarget)) return setPwErr(REQUIRED);
            const form = e.currentTarget, f = new FormData(form), c = String(f.get('cur')), pw = String(f.get('pw')), pw2 = String(f.get('pw2'));
            if (pw.length < 10) return setPwErr(t('Use at least 10 characters'));
            if (pw !== pw2) return setPwErr(t('The new passwords differ'));
            try {
              await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email!, c));
              await updatePassword(user, pw);
              form.reset(); setPwErr(''); toast(t('Password changed'));
            } catch (x) { setPwErr(wrongPw(x) ? t('The current password is wrong') : errorText(x)); }
          }}>
            <div className="fields2">
              <label>{t('Current password')}<input className="ctl" name="cur" type="password" required autoComplete="current-password" /></label><span />
              <label>{t('New password')}<input className="ctl" name="pw" type="password" required autoComplete="new-password" /></label>
              <label>{t('Repeat new password')}<input className="ctl" name="pw2" type="password" required autoComplete="new-password" /></label>
            </div>
            <p className="err" role="alert">{pwErr}</p>
            <div className="sfoot"><button className="btn">{t('Change password')}</button></div>
          </form>
        ) : <p className="sec">{t('Nothing to change here')}</p>}
      </Row>
      <p className="muted appver">{versionText()}</p>
    </View>
  );
}
