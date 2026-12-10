import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, ExternalLink, Eye, FileX, Printer, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { t, days, fdate, todayISO, type Doc } from '@keyring/shared';
import { useStore } from '../data/Store';
import { blob } from '../data/files';
import { updateDocMeta } from '../data/write';
import { REQUIRED, clearMark, errorText, markMissing } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { toast } from '../ui/Toast';
import { DOC_CATS } from '../forms/UploadForm';

pdfjs.GlobalWorkerOptions.workerSrc = worker;

const RASTER = /^image\/(png|jpeg|webp|gif)$/;
export const kindOf = (d: Doc) => (d.contentType === 'application/pdf' ? 'pdf' : RASTER.test(d.contentType ?? '') ? 'img' : 'other');
export const ext = (d: Doc) => (d.name.split('.').pop() ?? '').toUpperCase();
export const sizeOf = (d: Doc) => (d.size ? (d.size / 1048576 < 0.1 ? `${Math.max(1, Math.round(d.size / 1024))} KB` : `${(d.size / 1048576).toFixed(1)} MB`) : '');
const urls = new Map<string, Promise<string>>();
/** Object URL of a document's file, fetched once per session through the Storage rules. */
// Object URLs run on the app's origin, so the type is forced to one that can't run scripts, whatever the record claims.
const safeType = (d: Doc) => (kindOf(d) === 'pdf' ? 'application/pdf' : kindOf(d) === 'img' ? d.contentType! : 'application/octet-stream');
export const urlOf = (d: Doc) => { if (!urls.has(d.path!)) urls.set(d.path!, blob(d.path!).then(b => URL.createObjectURL(new Blob([b], { type: safeType(d) })))); return urls.get(d.path!)!; };

export async function download(d: Doc) {
  const a = document.createElement('a');
  a.href = await urlOf(d); a.download = d.name;
  document.body.append(a); a.click(); a.remove();
}
export async function printDoc(d: Doc) {
  const f = document.createElement('iframe');
  f.className = 'printer'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
  f.onload = () => setTimeout(() => { try { f.contentWindow!.focus(); f.contentWindow!.print(); } catch { toast(t('Printing was blocked. Download the file and print it from there')); } }, 400);
  f.src = await urlOf(d);
  document.body.append(f);
  setTimeout(() => f.remove(), 120000);
}

function Pdf({ url, zoom, onFit }: { url: string; zoom: number | null; onFit: (z: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let dead = false;
    const task = pdfjs.getDocument(url);
    task.promise.then(async pdf => {
      const el = box.current!, out: HTMLCanvasElement[] = [];
      for (let i = 1; i <= pdf.numPages && !dead; i++) {
        const page = await pdf.getPage(i), w = page.getViewport({ scale: 1 }).width;
        const fit = Math.min(1.2, Math.max(0.3, (el.parentElement!.clientWidth - 48) / w));
        if (i === 1) onFit(fit);
        const vp = page.getViewport({ scale: (zoom ?? fit) * devicePixelRatio }), c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height; c.style.width = `${vp.width / devicePixelRatio}px`; c.className = 'page';
        await page.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: vp }).promise;
        out.push(c);
      }
      if (!dead) el.replaceChildren(...out);
    }, () => !dead && (box.current!.textContent = t('This PDF could not be read. Download it instead')));
    return () => { dead = true; void task.destroy(); };
  }, [url, zoom]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} className="pages" />;
}

/** Full-screen document viewer: previous and next, zoom, download, print, new tab, and details to edit. */
export function DocViewer({ ids, start, onClose, onDelete }: { ids: string[]; start: number; onClose: () => void; onDelete: (d: Doc) => void }) {
  const s = useStore(), ref = useRef<HTMLDialogElement>(null);
  const list = ids.map(id => s.docs.find(d => d.id === id)).filter((d): d is Doc => !!d);
  const [i, setI] = useState(start), [zoom, setZoom] = useState<number | null>(null), [fit, setFit] = useState(1), [url, setUrl] = useState('');
  const d = list[Math.min(i, list.length - 1)], p = d && s.props.find(x => x.id === d.propId);
  useEffect(() => { ref.current!.showModal(); }, []);
  useEffect(() => { if (!d) onClose(); }, [d, onClose]);
  useEffect(() => { setUrl(''); setZoom(null); if (d?.path) urlOf(d).then(setUrl, e => toast(errorText(e))); }, [d?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || !p) return <dialog ref={ref} className="viewer" />;
  const lv = s.level(d.pf), k = kindOf(d), n = list.length, x = d.expires ? days(todayISO(), d.expires) : null;
  const go = (step: number) => setI(v => Math.max(0, Math.min(n - 1, v + step)));
  const z = zoom ?? (k === 'img' ? 1 : fit), zl = k === 'img' && zoom === null ? t('Fit') : `${Math.round(z * 100)}%`;
  const tb = (Icon: typeof X, label: string, on: () => void, dis = false) => <button className="ib" aria-label={label} data-tip={label} aria-disabled={dis || undefined} onClick={() => !dis && on()}><Icon /></button>;
  const hist = s.activity.filter(a => a.propId === d.propId && a.text.includes(d.name)).slice(0, 5);
  return (
    <dialog ref={ref} id="viewer" className="viewer" aria-labelledby="vtitle" onClose={onClose}
      onKeyDown={e => { if ((e.target as Element).closest('input,textarea,.pop')) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }}>
      <header className="vbar">
        <div className="vt"><h2 id="vtitle">{d.name}</h2><Link className="tag" to={`/properties/${encodeURIComponent(p.code)}`} onClick={() => ref.current!.close()}>{p.code}</Link></div>
        <div className="vtools">
          {n > 1 && <>{tb(ChevronLeft, t('Previous document'), () => go(-1), i === 0)}<span className="vcount">{i + 1} {t('of')} {n}</span>{tb(ChevronRight, t('Next document'), () => go(1), i === n - 1)}<span className="vsep" /></>}
          {k !== 'other' && <span className="vzoom">{tb(ZoomOut, t('Zoom out'), () => setZoom(Math.max(0.25, z - 0.25)))}<button className="btn sm ghost" id="vz" data-tip={t('Fit to width')} onClick={() => setZoom(null)}>{zl}</button>{tb(ZoomIn, t('Zoom in'), () => setZoom(Math.min(4, z + 0.25)))}<span className="vsep" /></span>}
          {tb(Download, t('Download'), () => download(d).catch(e => toast(errorText(e))))}
          {tb(Printer, k === 'other' ? t('Download to print') : t('Print'), () => printDoc(d), k === 'other')}
          {k !== 'other' && tb(ExternalLink, t('Open in a new tab'), () => url && window.open(url, '_blank', 'noopener'))}
          <span className="vsep" />{tb(X, t('Close'), () => ref.current!.close())}
        </div>
      </header>
      <div className="vbody">
        <div className={`stage${k === 'pdf' ? ' flush' : ''}`}>
          {!url ? <p className="muted">{t('Loading…')}</p>
            : k === 'img' ? <img src={url} alt={d.name} style={zoom === null ? undefined : { zoom: z, maxWidth: 'none' }} />
            : k === 'pdf' ? <Pdf url={url} zoom={zoom} onFit={setFit} />
            : <div className="nopv"><FileX /><b>{t('No preview for')} {ext(d)} {t('files')}</b><span className="muted">{t('Download it to open in Word or Excel')}</span><button className="btn" onClick={() => download(d)}><Download />{t('Download')}</button></div>}
        </div>
        <aside className="vside">
          <section><h3>{t('Details')}</h3><dl className="dl">
            <dt>{t('Property')}</dt><dd>{p.name}</dd>
            <dt>{t('File')}</dt><dd>{ext(d)} · {sizeOf(d)}</dd>
            <dt>{t('Added')}</dt><dd>{fdate(d.date)}{d.by ? ` by ${d.by}` : ''}</dd>
            <dt>{t('Expires')}</dt><dd>{d.expires ? <>{fdate(d.expires)} <span className="muted">{x! < 0 ? t('{v1} days ago', { v1: -x! }) : t('in {x} days', { x: x! })}</span></> : t('No end date')}</dd>
          </dl></section>
          {lv >= 2 ? <MetaForm key={d.id} d={d} /> : <span className="badge" style={{ justifySelf: 'start' }}><Eye />{t('View only')}</span>}
          {hist.length > 0 && <section><h3>{t('History')}</h3><div className="vlog">{hist.map(h => <div key={h.id}><time>{h.at ? h.at.toDate().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : t('Now')}</time>{h.name} {h.text}</div>)}</div></section>}
          {lv === 3 && <button className="btn ghost danger" style={{ justifySelf: 'start' }} onClick={() => onDelete(d)}><Trash2 />{t('Delete document')}</button>}
        </aside>
      </div>
    </dialog>
  );
}

function MetaForm({ d }: { d: Doc }) {
  const [cat, setCat] = useState(d.cat), [exp, setExp] = useState(d.expires ?? ''), [err, setErr] = useState('');
  return (
    <form className="vform" noValidate onInput={clearMark} onSubmit={async e => {
      e.preventDefault();
      if (markMissing(e.currentTarget)) return setErr(REQUIRED);
      const name = String(new FormData(e.currentTarget).get('name') ?? '').trim();
      if (!name) return setErr(t('Enter a name'));
      try { await updateDocMeta(d.id, { name, cat, expires: exp || null }); setErr(''); toast(t('Details saved')); } catch (x) { setErr(errorText(x)); }
    }}>
      <h3>{t('Edit')}</h3>
      <label>{t('Name')}<input className="ctl" name="name" required maxLength={120} defaultValue={d.name} /></label>
      <label>{t('Category')}<Dropdown label={t('Category')} value={cat} onChange={setCat} options={DOC_CATS.map(c => ({ v: c, l: t(c) }))} /></label>
      <label>{t('Expires')}<DatePicker label={t('Expires')} value={exp} onChange={setExp} optional /></label>
      <p className="err" role="alert">{err}</p>
      <button className="btn">{t('Save details')}</button>
    </form>
  );
}
