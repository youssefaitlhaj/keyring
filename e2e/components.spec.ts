import { test, expect } from '@playwright/test';

test('dropdown and date picker work from the keyboard', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/ui');
  const panel = page.locator('.tpanel').first();

  const dd = panel.locator('.dd').first();
  await dd.locator('.dd-btn').focus();
  await page.keyboard.press('ArrowDown');
  await expect(dd.locator('.pop')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(dd.locator('.dd-val')).toHaveText('Algarve holiday lets');
  await expect(dd.locator('.pop')).toBeHidden();
  await expect(dd.locator('.dd-btn')).toBeFocused();

  const dp = panel.locator('.dp').first();
  await dp.locator('.dp-btn').click();
  await expect(dp.locator('.day[tabindex="0"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(dp.locator('.dp-val')).toHaveText('15 Dec 2026');

  await page.locator('.tpanel').first().getByRole('button', { name: 'Open dialog' }).click();
  await page.locator('#dlg .btn.pri').click();
  await expect(page.locator('#dlg .err')).toHaveText('This is how an error reads');
  await page.keyboard.press('Escape');
  await expect(page.locator('#dlg')).not.toHaveAttribute('open');
  expect(errors).toEqual([]);
});

test('theme buttons switch and persist', async ({ page }) => {
  await page.goto('/ui');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
