import { test } from '@playwright/test';
// Screenshots for a human look; not assertions. Run with SHOTS=1.
test.skip(!process.env.SHOTS, 'screenshots only on demand');
for (const path of (process.env.SHOTS ?? '').split(',').filter(Boolean)) {
  test(`shot ${path}`, async ({ page }) => {
    await page.goto(path.startsWith('/') ? path : '/' + path);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `e2e/shots/${path.replace(/\W+/g, '_') || 'root'}.png`, fullPage: process.env.FULL === '1' });
  });
}
