import { getLang, setLang, type Lang } from '@keyring/shared';

// Imported first by main.tsx: labels built when modules load (menus, stage names) must already see the language.
const KEY = 'kr-lang';
const stored = (): Lang | null => { try { const v = localStorage.getItem(KEY); return v === 'en' || v === 'fr' ? v : null; } catch { return null; } };
setLang(stored() ?? (navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en'));
document.documentElement.lang = getLang();

/** Switches the language on this device. Those load-time labels need a fresh load, so the page reloads when it changes. */
export const applyLang = (l: Lang) => {
  try { localStorage.setItem(KEY, l); } catch { return; } // storage blocked: a reload would forget it and reload again, forever
  if (l !== getLang()) location.reload();
};
