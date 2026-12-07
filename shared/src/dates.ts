const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dnum = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;

/** Whole days from a to b (YYYY-MM-DD), DST-safe. */
export const days = (a: string, b: string) => Math.round(dnum(b) - dnum(a));
export const fdate = (s: string) => {
  if (!s) return '';
  const [y, m, d] = s.split('-');
  return `${+d} ${MN[+m - 1]} ${y}`;
};
export const fmon = (s: string) => {
  const [y, m] = s.split('-');
  return `${MN[+m - 1]} ${y}`;
};
/** 'YYYY-MM' plus n months. */
export const addMonths = (ym: string, n: number) => {
  const t = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};
export const addDays = (s: string, n: number) => new Date((dnum(s) + n) * 864e5).toISOString().slice(0, 10);
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export { MN };
export const MFULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 'YYYY-MM' to its full month name. */
export const monthName = (ym: string) => MFULL[+ym.slice(5, 7) - 1];
