import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { t } from '@keyring/shared';

type Ctx = { open: (n: ReactNode) => void; close: () => void };
const DialogCtx = createContext<Ctx>({ open: () => {}, close: () => {} });
export const useDialog = () => useContext(DialogCtx);

/** One modal dialog for the app, as in the prototype. */
export function DialogHost({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), [node, setNode] = useState<ReactNode>(null);
  const open = useCallback((n: ReactNode) => setNode(n), []), close = useCallback(() => setNode(null), []);
  useEffect(() => {
    const d = ref.current!;
    if (node && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>('.fields input.ctl, .fields .ctl')?.focus();
    }
    if (!node && d.open) d.close();
  }, [node]);
  return (
    <DialogCtx.Provider value={{ open, close }}>
      {children}
      <dialog id="dlg" ref={ref} onClose={() => setNode(null)}>{node}</dialog>
    </DialogCtx.Provider>
  );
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
export function DForm({ title, submit, danger, onSubmit, children }: {
  title: string; submit: string; danger?: boolean; children: ReactNode;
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
        <button type="button" className="btn ghost" onClick={close}>{t('Cancel')}</button>
        <button className={`btn ${danger ? 'danger' : 'pri'}`} disabled={busy}>{submit}</button>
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
