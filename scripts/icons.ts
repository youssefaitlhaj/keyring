// Renders the app icons from the house mark: npx tsx scripts/icons.ts
import { chromium } from '@playwright/test';
import { existsSync } from 'node:fs';

const SHELL = `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const MARK = (fill: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="${fill}" stroke-width="1.6" stroke-linejoin="round"><path d="M3.5 10.5 12 4l8.5 6.5V20h-17z"/><rect x="9.5" y="13" width="5" height="7" rx="1"/><rect x="6.5" y="11.5" width="2" height="2" fill="${fill}" stroke="none"/></svg>`;
// [file, size, share of the canvas the mark fills, corner radius]: maskable keeps the mark inside the 80% safe zone and fills the square
const ICONS: [string, number, number, number][] = [['icon-192.png', 192, 0.62, 0.22], ['icon-512.png', 512, 0.62, 0.22], ['maskable-512.png', 512, 0.5, 0], ['apple-touch-icon.png', 180, 0.6, 0]];

const browser = await chromium.launch(existsSync(SHELL) ? { executablePath: SHELL } : {});
for (const [file, size, share, radius] of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const m = Math.round(size * share);
  await page.setContent(`<body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;border-radius:${size * radius}px;background:#0e6b68;display:grid;place-items:center"><div style="width:${m}px;height:${m}px">${MARK('#f6f5f2')}</div></div></body>`);
  await page.screenshot({ path: `app/public/icons/${file}`, omitBackground: true });
  await page.close();
}
await browser.close();
console.log('icons written to app/public/icons');
