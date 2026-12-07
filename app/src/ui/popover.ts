/** Places a fixed popover under its button, or above when there is no room, inside the viewport. */
export function place(pop: HTMLElement, btn: HTMLElement) {
  const r = btn.getBoundingClientRect();
  pop.style.minWidth = r.width + 'px';
  const ph = pop.offsetHeight, pw = pop.offsetWidth;
  let top = r.bottom + 6;
  if (top + ph > innerHeight - 8 && r.top - ph - 6 > 8) top = r.top - ph - 6;
  pop.style.top = Math.max(8, top) + 'px';
  pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pw - 8)) + 'px';
}
export const isOpen = (p: HTMLElement | null) => !!p?.matches(':popover-open');

// Popovers follow their button while the page scrolls, and close when it leaves the screen or the window resizes.
if (typeof document !== 'undefined') {
  document.addEventListener('scroll', e => {
    if ((e.target as Element).closest?.('.pop')) return;
    document.querySelectorAll<HTMLElement>('.pop').forEach(p => {
      if (!isOpen(p)) return;
      const b = p.previousElementSibling as HTMLElement, r = b.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) p.hidePopover(); else place(p, b);
    });
  }, true);
  addEventListener('resize', () => document.querySelectorAll<HTMLElement>('.pop').forEach(p => isOpen(p) && p.hidePopover()));
}

/** Keeps aria-expanded in step with the popover and returns focus to the button when it closes. */
export function watchPopover(pop: HTMLElement, btn: HTMLElement, onChange?: (open: boolean) => void) {
  const h = (e: Event) => {
    const open = (e as ToggleEvent).newState === 'open';
    btn.setAttribute('aria-expanded', String(open));
    onChange?.(open);
    if (!open && (pop.contains(document.activeElement) || document.activeElement === document.body)) btn.focus();
  };
  pop.addEventListener('toggle', h);
  return () => pop.removeEventListener('toggle', h);
}
