import { test, expect } from '@playwright/test';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';

test.beforeAll(async () => { await seed(); });
test.beforeEach(async ({ page }) => { await signIn(page, 'owner@example.com'); await ready(page); });

test('opening another section starts at the top', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 500 });
  await page.goto('/properties');
  await ready(page);
  await expect(page.locator('a[href="/properties/LIS-01"]').first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Money' }).first().click();
  await expect(page).toHaveURL(/\/money$/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('there is no Components link', async ({ page }) => {
  await expect(page.getByRole('link', { name: 'Components' })).toHaveCount(0);
});

test('empty required fields turn red and the form says so', async ({ page }) => {
  await page.getByRole('button', { name: 'Add transaction' }).first().click();
  const dlg = page.locator('#dlg');
  await dlg.getByRole('button', { name: 'Add transaction' }).click();
  await expect(dlg.locator('.err')).toHaveText('Fill in the required fields');
  const amt = dlg.locator('[name=amt]');
  await expect(amt).toHaveAttribute('aria-invalid', 'true');
  await amt.fill('12');
  await expect(amt).not.toHaveAttribute('aria-invalid', 'true');
});

test('a required date picker is marked too', async ({ page }) => {
  await page.goto('/properties/ALG-01');
  await ready(page);
  await page.getByRole('tab', { name: /^Stays/ }).click();
  await page.getByRole('button', { name: 'Add stay' }).first().click();
  const dlg = page.locator('#dlg');
  await dlg.getByRole('button', { name: 'Add stay' }).click();
  await expect(dlg.locator('.err')).toHaveText('Fill in the required fields');
  await expect(dlg.getByRole('button', { name: 'Check-in', exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(dlg.locator('[name=guest]')).toHaveAttribute('aria-invalid', 'true');
});
