import { test, expect } from '@playwright/test';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => { await seed(); });

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');

test('overview converts totals across currencies and says so', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await expect(page.locator('.fxnote')).toContainText('Converted to EUR at rates of 7 Dec 2026. Rates by exchangerate-api.com');
  await expect(page.getByRole('link', { name: /Net worth €/ })).toBeVisible();
  await expect(page.locator('.att')).toContainText(/Payment to the developer in \d+ days/);
});

test('owner adds an off-plan property, pays an instalment and books an expense', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties');
  await page.getByRole('button', { name: 'Add property' }).click();
  const dlg = page.locator('#dlg');
  await dlg.locator('[name=name]').fill('Marvila Riverside, 2º A');
  await dlg.locator('[name=city]').fill('Lisboa');
  await dlg.getByRole('button', { name: 'Portfolio' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Lisbon long-term' }).click();
  await dlg.getByRole('button', { name: 'Stage' }).click();
  await page.locator('.pop:popover-open .opt[data-v=plan]').click();
  await dlg.locator('[name=developer]').fill('Tejo Homes');
  await dlg.locator('[name=paidSoFar]').fill('60000');
  await dlg.locator('[name=price]').fill('300000');
  await dlg.locator('[name=value]').fill('300000');
  await dlg.getByRole('button', { name: 'Add property' }).click();
  await expect(dlg.locator('.err')).toHaveText('Add the expected delivery date');
  await dlg.getByRole('button', { name: 'Expected delivery' }).click();
  await expect(page.locator('.pop:popover-open[aria-label="Expected delivery"] :focus')).toBeVisible();
  for (let i = 0; i < 8; i++) await page.keyboard.press('PageDown');
  await page.keyboard.press('Enter');
  await expect(dlg.getByRole('button', { name: 'Expected delivery' })).not.toHaveText('Pick a date');
  await dlg.getByRole('button', { name: 'Add property' }).click();

  await expect(page).toHaveURL(/\/properties\/LIS-04$/);
  await expect(page.getByRole('heading', { name: 'Payments to the developer' })).toBeVisible();
  await expect(page.locator('tr', { hasText: 'Rest on delivery' })).toContainText('€240,000');
  await page.getByRole('button', { name: 'Mark paid' }).click();
  await expect(page.locator('tr', { hasText: 'Rest on delivery' })).toContainText('Paid');

  await page.getByRole('button', { name: 'Add expense' }).click();
  await expect(dlg.getByRole('button', { name: 'Category' })).toHaveText('Notary and registry');
  await dlg.locator('[name=amt]').fill('640');
  await dlg.locator('[name=file]').setInputFiles({ name: 'notary-invoice.pdf', mimeType: 'application/pdf', buffer: PDF });
  await dlg.getByRole('button', { name: 'Add transaction' }).click();
  await expect(page.locator('#toast')).toHaveText('Expense of €640 added to LIS-04');
  await page.getByRole('tab', { name: /Documents/ }).click();
  await expect(page.locator('#main')).toContainText('notary-invoice.pdf');
  await page.getByRole('tab', { name: 'Money' }).click();
  await expect(page.locator('tbody tr').first()).toContainText('−€640');
});

test('filters by status and stage', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties');
  await page.getByRole('button', { name: /^Inactive/ }).click();
  await expect(page.locator('.pcard')).toHaveCount(5);
  await page.getByRole('button', { name: 'Stage' }).click();
  await page.locator('.pop:popover-open .opt[data-v=plan]').click();
  await expect(page.locator('.pcard')).toHaveCount(3);
});

test('a View-only person cannot add', async ({ page }) => {
  await signIn(page, 'helena.duarte@example.com');
  await ready(page);
  await expect(page.getByRole('button', { name: 'Add transaction' })).toHaveAttribute('aria-disabled', 'true');
  await page.goto('/properties');
  await expect(page.getByRole('button', { name: 'Add property' })).toHaveAttribute('aria-disabled', 'true');
  await page.goto('/properties/LIS-01');
  await expect(page.locator('.badge')).toHaveText('View only');
});
