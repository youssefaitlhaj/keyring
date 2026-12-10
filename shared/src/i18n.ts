import { fr } from './fr';

export type Lang = 'en' | 'fr';
let lang: Lang = 'en';
const subs: (() => void)[] = [];

/** Runs now and after every language change: for caches built from the language (month names, number formats). */
export const onLang = (f: () => void) => { subs.push(f); f(); };
export const setLang = (l: Lang) => { if (l !== lang) { lang = l; subs.forEach(f => f()); } };
export const getLang = () => lang;
export const locale = () => (lang === 'fr' ? 'fr-FR' : 'en-GB');

/**
 * The text in the current language. The English is the key; {name} is filled from vars.
 * A key may end in |context when one English word needs two translations ('Overview|tab'); English drops it.
 */
export const t = (en: string, vars?: Record<string, string | number>) => {
  const s = (lang === 'fr' && fr[en]) || en.replace(/\|\w+$/, '');
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
};
