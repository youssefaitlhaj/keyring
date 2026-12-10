import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { Archive, ArchiveRestore, Eye, EyeOff, KeyRound, Pencil, Plus, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import { fdate, mergeLevels, viaRole, type Level } from '@keyring/shared';
import { db } from '../firebase';
import { useStore, type Member } from '../data/Store';
import { archivePortfolio, deletePortfolio, refreshRates, removeMember, revokeInvite, savePortfolio, setRoleLevel } from '../data/write';
import { DForm, errorText, useDialog } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { Avatar, Head } from '../ui/bits';
import { toast } from '../ui/Toast';
import { PersonForm } from '../forms/PersonForm';
import { COMMON, FIXED_TIP, PortfolioForm } from '../forms/PortfolioForm';
import { Act, LV, View } from './common';

const LD = [[EyeOff, 'Hidden', 'Not listed anywhere, and its money is left out of every total'], [Eye, 'View', 'Sees properties, money and documents. Changes nothing'], [Pencil, 'Edit', 'Adds income and expenses, uploads documents, edits property details'], [KeyRound, 'Full', 'Everything in Edit, plus deleting and deciding who has access']] as const;
type Invite = { id: string; email: string; name?: string; roles: string[] };
const fail = (e: unknown) => toast(errorText(e));

export default function Access() {
  const s = useStore(), { open } = useDialog(), adm = s.admin, pfs = s.portfolios, byId = Object.fromEntries(s.roles.map(r => [r.id, r]));
  const [invites, setInvites] = useState<Invite[]>([]);
  useEffect(() => (adm ? onSnapshot(collection(db, 'invites'), q => setInvites(q.docs.map(d => ({ id: d.id, ...d.data() }) as Invite)), () => setInvites([])) : undefined), [adm]);
  const lvl = (m: Member, pf: string) => (mergeLevels(m.roles, byId)[pf] ?? 0) as Level;
  let ex = '';
  for (const m of s.members) if (!ex && m.roles.length > 1) for (const f of pfs) {
    const ls = m.roles.map(r => byId[r]?.levels[f.id] ?? 0);
    if (new Set(ls).size > 1) { ex = `${m.name} is ${m.roles.map((r, i) => `${byId[r]?.name} (${LV[ls[i]]})`).join(' and ')} on ${f.name}, so they get ${LV[Math.max(...ls)]} there.`; break; }
  }
  const confirm = (title: string, text: string, go: () => Promise<unknown>, submit = 'Delete') => open(<DForm title={title} submit={submit} danger onSubmit={async () => { try { await go(); } catch (e) { return errorText(e); } }}><p className="sec">{text}</p></DForm>);
  const adminTip = 'Only someone with Full access on every portfolio can change this';
  return (
    <View>
      <Head title="People and access" sub={`Each person has one or more roles. Each role sets one of four levels per portfolio. When roles disagree, the most generous level wins. ${ex}`}>
        <Act className="btn pri" ok={adm} tip="Only someone with Full access on every portfolio can add people" onClick={() => open(<PersonForm />)}><UserPlus />Add person</Act>
      </Head>
      <div className="lvls">{LD.map(([Icon, n, d]) => <div className="card" key={n}><h3><Icon />{n}</h3><p>{d}</p></div>)}</div>

      <section className="card" style={{ marginBottom: 12 }}>
        <div className="ch"><h2>Portfolios</h2><Act className="btn sm" ok={adm} tip={adminTip} onClick={() => open(<PortfolioForm />)}><Plus />Add portfolio</Act></div>
        <div className="scroll"><table className="tbl">
          <thead><tr><th>Portfolio</th><th>Currency</th><th className="r">Properties</th><th><span className="vh">Actions</span></th></tr></thead>
          <tbody>{pfs.map(f => (
            <tr key={f.id} className="pfrow">
              <td><b style={{ fontWeight: 500 }}>{f.name}</b>{f.archived && <span className="badge" style={{ marginLeft: 8 }}><Archive />Archived</span>}</td>
              <td><div style={{ width: 120 }} data-tip={f.hasTx || f.propCount ? FIXED_TIP : !adm ? adminTip : undefined}>
                <Dropdown label={`Currency of ${f.name}`} value={f.currency} disabled={!adm || !!f.hasTx || !!f.propCount || !!f.archived}
                  options={[...new Set([...COMMON, f.currency])].map(c => ({ v: c, l: c }))}
                  onChange={c => savePortfolio({ id: f.id, name: f.name, currency: c }).then(() => toast(`${f.name} now in ${c}`), fail)} />
              </div></td>
              <td className="r">{f.propCount ?? 0}</td>
              <td className="r nw">
                {adm && !f.archived && <button className="ib" aria-label={`Edit ${f.name}`} data-tip="Rename" onClick={() => open(<PortfolioForm pf={f} />)}><Pencil /></button>}
                {adm && (f.archived
                  ? <button className="ib" aria-label={`Restore ${f.name}`} data-tip="Restore" onClick={() => archivePortfolio(f.id, false).then(() => toast(`${f.name} restored`), fail)}><ArchiveRestore /></button>
                  : <button className="ib" aria-label={`Archive ${f.name}`} data-tip="Archive" onClick={() => confirm(`Archive ${f.name}?`, 'It becomes read-only and leaves every total until you restore it', () => archivePortfolio(f.id, true).then(() => toast(`${f.name} archived`)), 'Archive')}><Archive /></button>)}
                {adm && <Act className="ib" ok={!f.propCount} tip="Move or delete its properties first" onClick={() => confirm(`Delete ${f.name}?`, 'The portfolio has no properties. Roles lose their level for it.', () => deletePortfolio(f.id).then(() => toast(`${f.name} deleted`)))}><Trash2 aria-label={`Delete ${f.name}`} /></Act>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
        <div className="rates"><span className="muted">{s.fx ? `Rates of ${fdate(s.fx.date)}, by exchangerate-api.com. Refreshed every morning` : 'No exchange rates yet'}</span>
          <Act className="btn sm ghost" ok={adm} tip={adminTip} onClick={() => refreshRates().then(r => toast(`Exchange rates updated to ${fdate(r.data.date)}`), e => toast(errorText(e)))}><RefreshCw />Refresh rates</Act></div>
        <p className="note">Each portfolio keeps its money in its own currency. Totals across portfolios convert at the day's exchange rates.</p>
      </section>

      <section className="card" style={{ marginBottom: 12 }}>
        <div className="ch"><h2>Roles</h2><span className="sub">{adm ? 'Change a level and it applies at once' : 'Only someone with Full on every portfolio can change levels'}</span></div>
        <div className="scroll"><table className="tbl" style={{ minWidth: 200 + pfs.length * 180 }}>
          <thead><tr><th>Role</th>{pfs.map(f => <th key={f.id}>{f.name}</th>)}<th className="r">People</th></tr></thead>
          <tbody>{s.roles.map(r => (
            <tr key={r.id}><td><b style={{ fontWeight: 500 }}>{r.name}</b></td>
              {pfs.map(f => {
                const v = (r.levels[f.id] ?? 0) as Level;
                return <td key={f.id}>{adm && !r.locked
                  ? <div style={{ width: 132 }}><Dropdown className="sm" label={`${r.name} on ${f.name}`} value={String(v)} options={LV.map((n, i) => ({ v: String(i), l: n }))}
                      onChange={x => setRoleLevel(r.id, r.name, f.id, +x as Level).then(() => toast(`${r.name} now has ${LV[+x]} on ${f.name}`), fail)} /></div>
                  : <span className={`lv l${v}`}>{LV[v]}</span>}</td>;
              })}
              <td className="r">{s.members.filter(m => m.roles.includes(r.id)).length}</td></tr>
          ))}</tbody>
        </table></div>
        <p className="note">The Owner role always keeps Full, so nobody can lock the portfolio away from its owner.</p>
      </section>

      <section className="card" style={{ marginBottom: 12 }}>
        <div className="ch"><h2>People</h2><span className="sub">{s.members.length} with access{invites.length ? `, ${invites.length} invited` : ''}</span></div>
        <div className="scroll"><table className="tbl" style={{ minWidth: 360 + pfs.length * 170 }}>
          <thead><tr><th>Person</th><th>Roles</th>{pfs.map(f => <th key={f.id}>{f.name}</th>)}<th><span className="vh">Actions</span></th></tr></thead>
          <tbody>
            {s.members.map(m => (
              <tr key={m.id}>
                <td><div className="pn"><Avatar name={m.name} photo={m.photoUrl} /><div><b style={{ fontWeight: 500 }}>{m.name}</b><div className="muted" style={{ fontSize: 12 }}>{m.email}</div></div></div></td>
                <td>{m.roles.map(r => <span key={r} className="rolechip">{byId[r]?.name ?? r}</span>)}</td>
                {pfs.map(f => { const v = lvl(m, f.id); return <td key={f.id}><span className={`lv l${v}`}>{LV[v]}</span>{v > 0 && m.roles.length > 1 && <div className="muted" style={{ fontSize: 12 }}>via {viaRole(m.roles, byId, f.id)}</div>}</td>; })}
                <td className="r nw">{adm && <>
                  <button className="ib" aria-label={`Edit ${m.name}`} onClick={() => open(<PersonForm m={m} />)}><Pencil /></button>
                  {m.id !== s.me?.id && <button className="ib" aria-label={`Remove ${m.name}`} onClick={() => confirm(`Remove ${m.name}?`, 'They lose access to every portfolio at once. Their past changes stay in the log.', () => removeMember(m.id).then(() => toast(`${m.name} removed`)))}><Trash2 /></button>}
                </>}</td>
              </tr>
            ))}
            {invites.map(i => (
              <tr key={i.id}>
                <td><div className="pn"><Avatar name={i.name || i.email} /><div><b style={{ fontWeight: 500 }}>{i.name || i.email}</b><div className="muted" style={{ fontSize: 12 }}>{i.email} · invited</div></div></div></td>
                <td>{i.roles.map(r => <span key={r} className="rolechip">{byId[r]?.name ?? r}</span>)}</td>
                {pfs.map(f => <td key={f.id} />)}
                <td className="r"><button className="ib" aria-label={`Cancel invite for ${i.email}`} onClick={() => revokeInvite(i.id).then(() => toast('Invite cancelled'), fail)}><Trash2 /></button></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>

      <section className="card"><div className="ch"><h2>Change log</h2><span className="sub">Every change, who made it and when</span></div>
        <div className="log">{s.activity.slice(0, 14).map(x => (
          <div key={x.id}><time>{x.at ? x.at.toDate().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Just now'}</time><span><b style={{ fontWeight: 600 }}>{x.name}</b> {x.text}</span></div>
        ))}</div>
      </section>
    </View>
  );
}
