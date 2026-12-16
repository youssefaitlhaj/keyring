import './lang';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// On phones, .stack tables show one cell per line, labelled from its column header (as in the prototype).
new MutationObserver(() => {
  for (const c of document.querySelectorAll<HTMLTableCellElement>('.stack td:not([data-l])')) {
    let i = 0, p: Element | null = c;
    while ((p = p.previousElementSibling)) i += (p as HTMLTableCellElement).colSpan;
    c.dataset.l = c.closest('table')?.rows[0]?.cells[i]?.textContent ?? '';
  }
}).observe(document, { childList: true, subtree: true });

// After a deploy, an app left open asks for page files the new version replaced, and the page went blank.
// Load the new version instead, once: a second failure within 10 s is a real outage, not an old copy.
addEventListener('vite:preloadError', e => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('kr-reload') ?? 0) < 10_000) return;
    sessionStorage.setItem('kr-reload', String(Date.now()));
  } catch { return; }
  e.preventDefault();
  location.reload();
});

// An installed app has no browser pull-to-refresh: pulling down from the top of the page reloads it.
if (matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone) {
  const bar = Object.assign(document.createElement('div'), { className: 'ptr' });
  document.body.append(bar);
  let y0 = -1;
  const reset = () => { y0 = -1; bar.style.removeProperty('--d'); bar.classList.remove('go'); };
  addEventListener('touchstart', e => { y0 = scrollY <= 0 && !document.querySelector('dialog[open], :popover-open') ? e.touches[0].clientY : -1; }, { passive: true });
  addEventListener('touchmove', e => {
    if (y0 < 0) return;
    const d = Math.min(e.touches[0].clientY - y0, 140);
    bar.style.setProperty('--d', `${Math.max(0, d)}px`);
    bar.classList.toggle('go', d >= 90);
  }, { passive: true });
  addEventListener('touchend', () => (bar.classList.contains('go') ? location.reload() : reset()));
  addEventListener('touchcancel', reset);
}
