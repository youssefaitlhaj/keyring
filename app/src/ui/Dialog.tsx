import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { t } from '@keyring/shared';

type Ctx = { open: (n: ReactNode, o?: { page?: boolean }) => void; close: () => void; page: ReactNode };
const DialogCtx = createContext<Ctx>({ open: () => {}, close: () => {}, page: null });
export const useDialog = () => useContext(DialogCtx);
const PHONE = '(max-width: 860px)';

/** One modal dialog for the app, as in the prototype. A form opened with page: true takes the page instead
 * on a phone (the Shell shows it in place of the view); close shuts the dialog if one is open, else the page. */
export function DialogHost({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), [node, setNode] = useState<ReactNode>(null), [page, setPage] = useState<ReactNode>(null);
  const modal = useRef(false), back = useRef(0), { pathname } = useLocation();
  const open = useCallback((n: ReactNode, o?: { page?: boolean }) => {
    if (!o?.page || !matchMedia(PHONE).matches) return setNode(n);
    back.current = scrollY;
    setPage(n);
    requestAnimationFrame(() => { scrollTo(0, 0); document.querySelector<HTMLElement>('.pageform')?.focus(); });
  }, []);
  const close = useCallback(() => {
    if (modal.current) return setNode(null);
    setPage(null);
    requestAnimationFrame(() => scrollTo(0, back.current)); // back where the list was
  }, []);
  useEffect(() => setPage(null), [pathname]); // another section leaves the form
  useEffect(() => {
    modal.current = !!node;
    const d = ref.current!;
    if (node && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>('.fields input.ctl, .fields .ctl')?.focus();
    }
    if (!node && d.open) d.close();
  }, [node]);
  return (
    <DialogCtx.Provider value={{ open, close, page }}>
      {children}
      <dialog id="dlg" ref={ref} onClose={() => setNode(null)}>{node}</dialog>
    </DialogCtx.Provider>
  );
}

/** A DForm shown in the page (a side panel) rather than the modal: its Cancel, close and save go to onClose,
 * while anything it opens still opens in the modal. */
export function InPage({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const { open, page } = useDialog();
  return <DialogCtx.Provider value={{ open, close: onClose, page }}>{children}</DialogCtx.Provider>;
}

export const REQUIRED = t('Fill in the required fields');

/** Marks every empty required control in the form (native `required`, or the hidden `data-req` input of a
 * Dropdown or DatePicker, whose visible button gets the mark). True when something is missing. */
export function markMissing(form: HTMLFormElement) {
  let missing = false;
  for (const el of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[required], textarea[required], input[data-req]')) {
    if (el.closest('[hidden]')) continue; // not shown for this kind of property
    const empty = el.type === 'file' ? !(el as HTMLInputElement).files?.length : !el.value.trim();
    const shown = el.type === 'hidden' ? el.closest('.dd, .dp')?.querySelector('button') : el;
    if (empty) { missing = true; shown?.setAttribute('aria-invalid', 'true'); }
  }
  return missing;
}
/** onInput/onChange on a form: a field that has been filled loses its mark. */
export const clearMark = (e: { target: EventTarget }) => {
  const el = e.target as HTMLInputElement;
  if (el.getAttribute?.('aria-invalid') && (el.type === 'file' ? el.files?.length : el.value?.trim())) el.removeAttribute('aria-invalid');
};

/** The prototype's dialog form. onSubmit returns an error message to show, or nothing to close. */
export function DForm({ title, submit, danger, aside, onSubmit, children }: {
  title: string; submit: string; danger?: boolean; children: ReactNode; aside?: ReactNode;
  onSubmit: (f: FormData, form: HTMLFormElement) => string | void | Promise<string | void>;
}) {
  const { close } = useDialog(), [err, setErr] = useState(''), [busy, setBusy] = useState(false), errAt = useRef<HTMLParagraphElement>(null);
  // The message sits under the last field: bring it into view, or a long form seems to do nothing.
  useEffect(() => { if (err) errAt.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [err]);
  const go = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErr('');
    if (markMissing(e.currentTarget)) return setErr(REQUIRED);
    setBusy(true);
    try {
      const r = await onSubmit(new FormData(e.currentTarget), e.currentTarget);
      if (r) setErr(r);
      else close();
    } catch (x) {
      setErr(errorText(x));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="dform" onSubmit={go} onInput={clearMark} onChange={clearMark} noValidate>
      <header><h2>{title}</h2><button type="button" className="ib" onClick={close} aria-label={t('Close')}><X /></button></header>
      <div className="fields">{children}<p className="err" role="alert" ref={errAt}>{err}</p></div>
      <footer>
        {aside && <div className="aside">{aside}</div>}
        <button type="button" className="btn ghost" onClick={close}>{t('Cancel')}</button>
        <button className={`btn ${danger ? 'danger' : 'pri'}`} disabled={busy} aria-busy={busy}>{submit}</button>
      </footer>
    </form>
  );
}

/** Plain words for errors from Firebase and elsewhere. */
export const errorText = (x: unknown) => {
  const code = (x as { code?: string })?.code ?? '';
  if (code.endsWith('permission-denied')) return t('Your access does not allow this');
  if (code.endsWith('unavailable')) return t('You are offline. Try again when connected');
  // The Functions SDK appends the HTTP status, as in "... [409]"; people only need the sentence.
  const m = (x as Error)?.message?.replace(/ \[\d{3}\]$/, '');
  return m ? t(m) : t('Something went wrong. Try again'); // server messages are English sentences, translated like any other
};
