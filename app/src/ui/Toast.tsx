import { useEffect, useState } from 'react';

let push: (m: string) => void = () => {};
/** Short confirmation at the bottom of the screen. */
export const toast = (m: string) => push(m);

export function Toaster() {
  const [m, setM] = useState(''), [on, setOn] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    push = x => { setM(x); setOn(true); clearTimeout(t); t = setTimeout(() => setOn(false), 2600); };
    return () => { push = () => {}; clearTimeout(t); };
  }, []);
  return <div id="toast" role="status" aria-live="polite" className={on ? 'on' : ''}>{m}</div>;
}
