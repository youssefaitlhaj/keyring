import { test, expect } from '@playwright/test';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';

test.beforeAll(async () => { await seed(); });

test('the app in French', async ({ page, browser }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/settings');
  await ready(page);
  await page.getByRole('button', { name: 'Language', exact: true }).click();
  await page.locator('.pop:popover-open .opt[data-v=fr]').click();
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.locator('#main h1').first()).toHaveText('Réglages');

  await page.goto('/');
  await ready(page);
  await expect(page.locator('#main h1').first()).toHaveText(/^(novembre|décembre) 2026$/);
  const nav = page.locator('nav').first();
  for (const n of ['Biens', 'Argent', 'Documents']) await expect(nav).toContainText(n);
  await expect(page.locator('#main')).toContainText('€');

  const other = await browser.newPage();
  await signIn(other, 'owner@example.com');
  await expect(other.locator('#main h1').first()).toHaveText(/^(novembre|décembre) 2026$/, { timeout: 30000 });
  await other.close();
});
