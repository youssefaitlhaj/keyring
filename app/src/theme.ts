import { useSyncExternalStore } from 'react';
import { auth } from './firebase';
import { updateProfile } from './data/write';

export type Theme = 'light' | 'dark' | 'system';
const EV = 'kr-theme';
export const getTheme = (): Theme => (document.documentElement.dataset.theme as Theme) || 'system';
/** Light and dark pin the theme; system follows the device. The local copy paints the first screen before sign-in. */
export const setTheme = (t: Theme) => {
  const r = document.documentElement;
  if (t === 'system') delete r.dataset.theme;
  else r.dataset.theme = t;
  try { localStorage.setItem('kr-theme', t); } catch { /* private mode: theme lasts this visit */ }
  dispatchEvent(new Event(EV));
};
const sub = (f: () => void) => (addEventListener(EV, f), () => removeEventListener(EV, f));
export const useTheme = () => useSyncExternalStore(sub, getTheme);

/** A person's choice: applied here and saved to their record, so their other devices follow. */
export const chooseTheme = (t: Theme) => {
  setTheme(t);
  if (auth.currentUser) updateProfile({ theme: t }).catch(() => undefined); // offline: Firestore sends it when back
};
