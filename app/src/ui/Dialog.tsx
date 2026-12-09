import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';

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

/** The prototype's dialog form. onSubmit returns an error message to show, or nothing to close. */
export function DForm({ title, submit, danger, onSubmit, children }: {
  title: string; submit: string; danger?: boolean; children: ReactNode;
  onSubmit: (f: FormData, form: HTMLFormElement) => string | void | Promise<string | void>;
}) {
  const { close } = useDialog(), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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
    <form className="dform" onSubmit={go} noValidate>
      <header><h2>{title}</h2><button type="button" className="ib" onClick={close} aria-label="Close"><X /></button></header>
      <div className="fields">{children}<p className="err" role="alert">{err}</p></div>
      <footer>
        <button type="button" className="btn ghost" onClick={close}>Cancel</button>
        <button className={`btn ${danger ? 'danger' : 'pri'}`} disabled={busy}>{submit}</button>
      </footer>
    </form>
  );
}

/** Plain words for errors from Firebase and elsewhere. */
export const errorText = (x: unknown) => {
  const code = (x as { code?: string })?.code ?? '';
  if (code.endsWith('permission-denied')) return 'Your access does not allow this';
  if (code.endsWith('unavailable')) return 'You are offline. Try again when connected';
  // The Functions SDK appends the HTTP status, as in "... [409]"; people only need the sentence.
  return (x as Error)?.message?.replace(/ \[\d{3}\]$/, '') || 'Something went wrong. Try again';
};
