import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark' | 'system';
const EV = 'kr-theme';
export const getTheme = (): Theme => (document.documentElement.dataset.theme as Theme) || 'system';
/** Light and dark pin the theme; system follows the device. Saved per device, as in the prototype. */
export const setTheme = (t: Theme) => {
  const r = document.documentElement;
  if (t === 'system') delete r.dataset.theme;
  else r.dataset.theme = t;
  try { localStorage.setItem('kr-theme', t); } catch { /* private mode: theme lasts this visit */ }
  dispatchEvent(new Event(EV));
};
const sub = (f: () => void) => (addEventListener(EV, f), () => removeEventListener(EV, f));
export const useTheme = () => useSyncExternalStore(sub, getTheme);
