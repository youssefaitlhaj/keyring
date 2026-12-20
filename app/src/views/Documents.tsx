import { useState } from 'react';
import { Download, FileImage, FileSpreadsheet, FileText, Printer, Search, Trash2, Upload } from 'lucide-react';
import { t, days, fdate, todayISO, type Doc } from '@keyring/shared';
import { useStore } from '../data/Store';
import { deleteDocs } from '../data/write';
import { DForm, errorText, useDialog } from '../ui/Dialog';
import { Head, Tag } from '../ui/bits';
import { Scope } from '../ui/Scope';
import { toast } from '../ui/Toast';
import { DOC_CATS, UploadForm } from '../forms/UploadForm';
import { Dropdown } from '../ui/Dropdown';
import { DocViewer, download, ext, kindOf, printDoc, sizeOf } from './DocViewer';
import { Act, View } from './common';

const expSoon = (d: Doc) => !!d.expires && days(todayISO(), d.expires) >= 0 && days(todayISO(), d.expires) <= 60;
const Icon = ({ d }: { d: Doc }) => { const k = kindOf(d), I = k === 'img' ? FileImage : /XLSX?/.test(ext(d)) ? FileSpreadsheet : FileText; return <I className="muted" />; };

/** Documents with selection, bulk download and delete, and the viewer. Used on Documents and on a property. */
export function DocTable({ docs, showProp }: { docs: Doc[]; showProp: boolean }) {
  const s = useStore(), { open } = useDialog(), [sel, setSel] = useState(new Set<string>()), [view, setView] = useState<{ ids: string[]; i: number } | null>(null);
  const rows = [...docs].sort((a, b) => b.date.localeCompare(a.date)), ids = rows.map(d => d.id), code = (id: string) => s.props.find(p => p.id === id)?.code ?? '';
  const picked = rows.filter(d => sel.has(d.id)), deletable = picked.filter(d => s.level(d.pf) === 3);
  const del = (list: Doc[]) => open(
    <DForm title={list.length === 1 ? t('Delete {name}?', { name: list[0].name }) : t('Delete {length} documents?', { length: list.length })} submit={t('Delete')} danger onSubmit={async () => {
      try { await deleteDocs(list); } catch (e) { return errorText(e); }
      setSel(new Set([...sel].filter(id => !list.some(d => d.id === id))));
      toast(list.length === 1 ? t('Document deleted') : t('{length} documents deleted', { length: list.length }));
    }}><p className="sec">{t('The files are removed for everyone. The activity log keeps a record.')}</p></DForm>,
  );
  const tick = (id: string, on: boolean) => { const x = new Set(sel); if (on) x.add(id); else x.delete(id); setSel(x); };
  if (!rows.length) return <p className="empty">{t('No documents match')}</p>;
  return (
    <>
      {picked.length > 0 && <div className="bulk"><b>{picked.length} {t('selected')}</b>
        <button className="btn sm" onClick={async () => { for (const d of picked) await download(d).catch(e => toast(errorText(e))); }}><Download />{t('Download')}</button>
        {deletable.length > 0 && <button className="btn sm danger" onClick={() => del(deletable)}><Trash2 />{t('Delete')} {deletable.length === picked.length ? '' : deletable.length}</button>}
        <button className="btn sm ghost" onClick={() => setSel(new Set())}>{t('Clear')}</button></div>}
      <table className="tbl stack">
        <thead><tr><th className="ckc"><input type="checkbox" aria-label={t('Select all documents')} checked={picked.length === rows.length} onChange={e => setSel(new Set(e.target.checked ? ids : []))} /></th><th>{t('Document')}</th>{showProp && <th>{t('Property')}</th>}<th>{t('Category')}</th><th>{t('Added')}</th><th>{t('Expires')}</th><th><span className="vh">{t('Actions')}</span></th></tr></thead>
        <tbody>{rows.map((d, i) => {
          const n = d.expires ? days(todayISO(), d.expires) : null, pr = kindOf(d) !== 'other';
          return (
            <tr key={d.id} className="go" onClick={e => !(e.target as Element).closest('input,button,a') && setView({ ids, i })}>
              <td className="ckc"><input type="checkbox" aria-label={t('Select {name}', { name: d.name })} checked={sel.has(d.id)} onChange={e => tick(d.id, e.target.checked)} /></td>
              <td><div className="pn"><Icon d={d} /><span>{d.name}</span></div><div className="muted" style={{ marginTop: 2, fontSize: 12 }}>{ext(d)} · {sizeOf(d)}</div></td>
              {showProp && <td><Tag code={code(d.propId)} /></td>}
              <td>{t(d.cat)}</td>
              <td className="nw">{fdate(d.date)}{d.by && <span className="muted"> · {d.by}</span>}</td>
              <td className="nw">{d.expires ? <span className={n! < 0 ? 'neg' : n! <= 60 ? 'st warn' : ''}>{fdate(d.expires)}</span> : <span className="muted">n/a</span>}</td>
              <td className="r nw">
                <button className="ib" aria-label={t('Download {name}', { name: d.name })} data-tip={t('Download')} onClick={() => download(d).catch(e => toast(errorText(e)))}><Download /></button>
                <button className="ib" aria-label={t('Print {name}', { name: d.name })} data-tip={pr ? t('Print') : t('Download to print')} aria-disabled={!pr || undefined} onClick={() => pr && printDoc(d)}><Printer /></button>
                {s.level(d.pf) === 3 && <button className="ib" aria-label={t('Delete {name}', { name: d.name })} data-tip={t('Delete')} onClick={() => del([d])}><Trash2 /></button>}
              </td>
            </tr>
          );
        })}</tbody>
      </table>
      {view && <DocViewer ids={view.ids} start={view.i} onClose={() => setView(null)} onDelete={d => del([d])} />}
    </>
  );
}

export default function Documents() {
  const s = useStore(), { open } = useDialog(), [cat, setCat] = useState('All' /* i18n-skip: a key */), [soon, setSoon] = useState(false), [q, setQ] = useState('');
  const all = s.docs.filter(d => s.inScope(d.pf)), needle = q.trim().toLowerCase();
  const code = (id: string) => s.props.find(p => p.id === id)?.code ?? '';
  const cats = ['All' /* i18n-skip: a key */, ...DOC_CATS].filter(c => c === 'All' || all.some(d => d.cat === c));
  const many = (c: string) => (c === 'All' ? all.length : all.filter(d => d.cat === c).length);
  const D = all.filter(d => (cat === 'All' || d.cat === cat) && (!soon || expSoon(d)) && (!needle || `${d.name} ${code(d.propId)} ${d.cat} ${d.by ?? ''}`.toLowerCase().includes(needle)));
  const editable = s.props.filter(p => s.level(p.pf) >= 2 && s.inScope(p.pf));
  return (
    <View>
      <Head title={t('Documents')}>
        <Scope />
        <Act className="btn pri" ok={editable.length > 0} tip={t('Your roles only allow viewing')} onClick={() => open(<UploadForm props={editable} />)}><Upload />{t('Upload')}</Act>
      </Head>
      <div className="toolbar">
        <div className="chips web-only">{cats.map(c => (
          <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{t(c)}<span className="n">{many(c)}</span></button>
        ))}</div>
        {/* On a phone the categories fold into a dropdown */}
        <div className="phone-only doc-cat"><Dropdown label={t('Category')} value={cat} onChange={setCat} options={cats.map(c => ({ v: c, l: t(c), sub: String(many(c)) }))} /></div>
        <div className="acts">
          <label className="sw"><input type="checkbox" role="switch" checked={soon} onChange={e => setSoon(e.target.checked)} />{t('Expiring within 60 days')}</label>
          <label className="search"><Search /><span className="vh">{t('Search documents')}</span><input className="ctl" type="search" placeholder={t('Search')} value={q} onChange={e => setQ(e.target.value)} /></label>
        </div>
      </div>
      <section className="card"><DocTable docs={D} showProp /></section>
    </View>
  );
}
