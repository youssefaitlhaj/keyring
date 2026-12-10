import { test } from '@playwright/test';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';
// Screenshots for a human look; not assertions. SHOTS=/,/worth AS=owner@example.com e2e/run.sh e2e/shots.spec.ts
// Also: W=390 (width), DARK=1 (light and dark), UI_LANG=fr (the app's language), FULL=1 (whole page).
test.skip(!process.env.SHOTS, 'screenshots only on demand');
test.beforeAll(async () => { if (process.env.AS) await seed(); });
test('shots', async ({ browser }) => {
  for (const dark of process.env.DARK ? [false, true] : [false]) {
    const page = await browser.newPage({ viewport: { width: +(process.env.W ?? 1440), height: 1000 }, colorScheme: dark ? 'dark' : 'light' });
    if (process.env.AS) { await signIn(page, process.env.AS); await ready(page); } // signs in through the English form
    if (process.env.UI_LANG) { await page.evaluate(l => localStorage.setItem('kr-lang', l), process.env.UI_LANG); await page.reload(); }
    for (const path of process.env.SHOTS!.split(',')) {
      await page.goto(path);
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `e2e/shots/${(path.replace(/\W+/g, '_') || 'root') + (dark ? '-dark' : '') + (process.env.UI_LANG ? '-' + process.env.UI_LANG : '')}.png`, fullPage: process.env.FULL === '1' });
    }
    await page.close();
  }
});
