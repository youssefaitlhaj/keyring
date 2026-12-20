import { useEffect, useState } from 'react';
import { paid, t, type Property } from '@keyring/shared';
import { blob } from '../data/files';

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The prototype's drawn facade: windows lit when the property earns, a crane while it is built, scaffolding during works. */
export function facadeSvg(p: Property, lit = 0) {
  const h = hash(p.code);
  let s = `<rect class="f-sky" x="-300" width="880" height="128"/><line class="f-ground" x1="-300" x2="580" y1="116.5" y2="116.5"/>`;
  const tx0 = h % 2 ? 44 : 236;
  s += `<line class="f-trunk" x1="${tx0}" x2="${tx0}" y1="116" y2="96"/><circle class="f-tree" cx="${tx0}" cy="88" r="14"/>`;
  if (p.stage === 'ready' && p.letting === 'holiday') {
    const x = 82, w = 116, y = 62, hh = 54, n = Math.round(lit * 4), order = [h % 4, (h + 1) % 4, (h + 2) % 4, (h + 3) % 4];
    s += `<polygon class="f-roof" points="${x - 10},${y} ${x + w / 2},${y - 30} ${x + w + 10},${y}"/><rect class="f-wall" x="${x}" y="${y}" width="${w}" height="${hh}"/><rect class="f-door" x="${x + w / 2 - 9}" y="${y + hh - 28}" width="18" height="28" rx="2"/>`;
    [[x + 12, y + 8], [x + w - 36, y + 8], [x + 12, y + 30], [x + w - 36, y + 30]].forEach(([wx, wy], i) =>
      (s += `<rect class="${order.indexOf(i) < n ? 'f-lit' : 'f-win'}" x="${wx}" y="${wy}" width="24" height="16" rx="2"/>`));
  } else {
    const cols = 3 + (h % 2), floors = 3 + ((h >>> 2) % 2), ww = 16, wh = 12, gx = 10, gy = 8;
    const bw = cols * ww + (cols + 1) * gx, bh = floors * (wh + gy) + gy + 22, x = (280 - bw) / 2, y = 116 - bh, unit = (h >>> 4) % (cols * floors);
    if (p.stage === 'plan') {
      const built = Math.max(1, Math.round((floors * paid(p)) / (p.price || 1))), yb = y + (floors - built) * (wh + gy), mx = x + bw + 18, jy = Math.max(6, y - 12), ly = Math.max(jy + 6, yb - 12);
      s += `<rect class="f-plan" x="${x}" y="${y}" width="${bw}" height="${bh}"/><rect class="f-wall" x="${x}" y="${yb}" width="${bw}" height="${116 - yb}"/><rect class="f-door" x="${x + bw / 2 - 10}" y="${116 - 22}" width="20" height="22" rx="2"/>`;
      for (let f = floors - built; f < floors; f++) for (let c = 0; c < cols; c++) s += `<rect class="f-win" x="${x + gx + c * (ww + gx)}" y="${y + gy + f * (wh + gy)}" width="${ww}" height="${wh}" rx="2"/>`;
      s += `<line class="f-crane" x1="${mx}" x2="${mx}" y1="116" y2="${jy - 4}"/><line class="f-crane" x1="${x + 6}" x2="${mx + 16}" y1="${jy}" y2="${jy}"/><line class="f-crane" x1="${mx}" x2="${mx + 16}" y1="${jy - 4}" y2="${jy}"/><line class="f-crane" x1="${x + 26}" x2="${x + 26}" y1="${jy}" y2="${ly}"/><rect class="f-load" x="${x + 20}" y="${ly}" width="12" height="6" rx="1"/>`;
    } else {
      s += `<rect class="f-wall" x="${x}" y="${y}" width="${bw}" height="${bh}"/><line class="f-ground" x1="${x - 4}" x2="${x + bw + 4}" y1="${y + 0.5}" y2="${y + 0.5}"/><rect class="f-door" x="${x + bw / 2 - 10}" y="${116 - 22}" width="20" height="22" rx="2"/>`;
      for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
        const on = f * cols + c === unit && p.stage === 'ready' && p.letting === 'longterm';
        s += `<rect class="${on ? 'f-lit' : 'f-win'}" x="${x + gx + c * (ww + gx)}" y="${y + gy + f * (wh + gy)}" width="${ww}" height="${wh}" rx="2"/>`;
      }
      if (p.stage === 'reno') {
        for (let c = 0; c <= cols; c++) { const lx = x + c * (ww + gx) + gx / 2; s += `<line class="f-scaf" x1="${lx}" x2="${lx}" y1="${y - 6}" y2="116"/>`; }
        for (let f = 0; f <= floors; f++) { const ly = y + f * (wh + gy) + gy / 2; s += `<line class="f-scaf" x1="${x - 6}" x2="${x + bw + 6}" y1="${ly}" y2="${ly}"/>`; }
      }
      if (p.letting === 'none') { const sx = x + bw + 14; s += `<line class="f-trunk" x1="${sx + 14}" x2="${sx + 14}" y1="116" y2="92"/><rect class="f-sign" x="${sx}" y="80" width="30" height="16" rx="2"/><text class="f-signt" x="${sx + 15}" y="91" text-anchor="middle">${t('To let')}</text>`; }
    }
  }
  return s;
}

// The SVG is built only from numbers and fixed words, never from user text, so it is safe to inject.
export const Facade = ({ p, lit }: { p: Property; lit?: number }) =>
  <svg viewBox="0 0 280 128" preserveAspectRatio="xMidYMax meet" aria-hidden="true" dangerouslySetInnerHTML={{ __html: facadeSvg(p, lit) }} />;

// Object URLs by storage path, so a list showing many pictures fetches each once.
const urls = new Map<string, Promise<string>>();
/** A stored picture as an address the page can show; '' while it loads or when it can't be read. */
export function usePhoto(path?: string) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!path) return setUrl('');
    if (!urls.has(path)) urls.set(path, blob(path).then(b => URL.createObjectURL(b)).catch(() => { urls.delete(path); return ''; }));
    let live = true;
    urls.get(path)!.then(u => live && setUrl(u));
    return () => { live = false; };
  }, [path]);
  return url;
}
/** The property's picture when it has one, else its drawing. */
export function PropPicture({ p, lit }: { p: Property; lit?: number }) {
  const url = usePhoto(p.photo);
  return p.photo ? (url ? <img className="photo" src={url} alt="" /> : <span className="photo" />) : <Facade p={p} lit={lit} />;
}
