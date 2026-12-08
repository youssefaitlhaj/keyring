import type { Member } from '../data/Store';
import { useStore } from '../data/Store';
import { invite, updateMember } from '../data/write';
import { DForm, errorText } from '../ui/Dialog';
import { toast } from '../ui/Toast';
import { LV } from '../views/common';

/** Invite someone, or change the roles of someone already in. */
export function PersonForm({ m }: { m?: Member }) {
  const { roles, portfolios, members } = useStore();
  return (
    <DForm title={m ? `Edit ${m.name}` : 'Invite person'} submit={m ? 'Save' : 'Send invite'} onSubmit={async f => {
      const name = String(f.get('name') ?? '').trim(), email = String(f.get('email') ?? '').trim(), rs = f.getAll('roles').map(String);
      if (!m && !name) return 'Enter a name';
      if (!m && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email';
      if (!rs.length) return 'Tick at least one role';
      if (!m && members.some(x => x.email.toLowerCase() === email.toLowerCase())) return 'Someone already has that email';
      try {
        if (m) { await updateMember(m.id, rs); toast(`${m.name} now has ${rs.map(r => roles.find(x => x.id === r)?.name).join(', ')}`); }
        else { await invite(email, name, rs); toast(`Invite emailed to ${email}`); }
      } catch (e) { return errorText(e); }
    }}>
      <label>Name<input className="ctl" name="name" maxLength={60} defaultValue={m?.name} readOnly={!!m} /></label>
      <label>Email<input className="ctl" name="email" type="email" defaultValue={m?.email} readOnly={!!m} /></label>
      <p className="full">Roles. The most generous level of the ones ticked applies on each portfolio</p>
      <div className="checks full">{roles.map(r => (
        <label key={r.id}><input type="checkbox" name="roles" value={r.id} defaultChecked={m?.roles.includes(r.id)} />{r.name}{' '}
          <span className="muted">{portfolios.map(f => `${f.name.split(' ')[0]} ${LV[r.levels[f.id] ?? 0]}`).join(' · ')}</span></label>
      ))}</div>
    </DForm>
  );
}
