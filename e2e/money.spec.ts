import { test, expect, type Page } from '@playwright/test';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';
import { db } from './admin';

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => { await seed(); });

const pick = async (page: Page, label: string, option: string) => {
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.locator('.pop:popover-open .opt', { hasText: option }).first().click();
};
const cents = (s: string) => Math.round(parseFloat(s.replace(/[^\d.−-]/g, '').replace('−', '-')) * 100);

test('ledger filters narrow the transactions', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/money');
  const rows = page.locator('section.ledger tbody tr');
  await pick(page, 'Category', 'Cleaning');
  await expect(rows.first()).toBeVisible();
  for (const c of await rows.locator('td:nth-child(3)').allTextContents()) expect(c).toBe('Cleaning');
  await pick(page, 'Property', 'LIS-01');
  await expect(page.locator('section.ledger')).toContainText('No transactions match these filters');
});

test('copies the ledger as CSV with a currency column', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/money');
  await page.getByRole('button', { name: 'Copy as CSV' }).click();
  await expect(page.locator('#toast')).toContainText('copied');
  const csv = await page.evaluate(() => navigator.clipboard.readText());
  expect(csv.split('\n')[0]).toBe('date,property,type,category,amount,currency,note');
  expect(csv).toContain('"MAD"');
});

test('Marrakech shows MAD on its own and converted with the rest', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/money');
  const mar = page.locator('.pl tr.sub', { hasText: 'Marrakech total' });
  await expect(mar).not.toContainText('MAD');
  await expect(page.locator('.fxnote')).toContainText('Converted to EUR');
  await page.locator('.pfdd .dd-btn').click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Marrakech' }).click();
  await expect(mar).toContainText('MAD');
  await expect(page.locator('.fxnote')).toHaveCount(0);
});

test('updating a value changes net worth by the difference', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/worth');
  const total = page.locator('tr.sub td').nth(6);
  await expect(total).toContainText('€');
  const before = cents(await total.innerText());
  await page.getByRole('button', { name: 'Update value of LIS-03' }).click();
  const dlg = page.locator('#dlg');
  await dlg.locator('[name=value]').fill('250000');
  await dlg.locator('[name=source]').fill('Bank valuation');
  await dlg.getByRole('button', { name: 'Save value' }).click();
  await expect(page.locator('#toast')).toHaveText('LIS-03 now valued at €250k');
  await expect.poll(async () => cents(await total.innerText()) - before).toBe(1_200_000);
});

test('calendar shows the month and filters by kind', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/calendar');
  await expect(page.locator('#main h1')).toHaveText('December 2026');
  await expect(page.locator('.cday[aria-label^="20 Dec 2026"]')).toContainText('ALG-03 Payment');
  await expect(page.locator('.cday[aria-label^="3 Dec 2026"]')).toContainText('LIS-02 Rent overdue');
  await expect(page.locator('.cg .ev.stay').first()).toBeVisible();
  await page.getByRole('button', { name: 'Guest stays' }).click();
  await expect(page.locator('.cg .ev.stay')).toHaveCount(0);
  await page.locator('.cday[aria-label^="20 Dec 2026"]').click();
  await expect(page.locator('.agenda')).toContainText('Lagos Bay Villas, lot 12');
});

test('a portfolio without a rate is left out and named; with no rates at all, no mixed total is shown', async ({ page }) => {
  const fx = db.doc('config/fx'), saved = (await fx.get()).data()!;
  await fx.set({ ...saved, rates: { EUR: 1, USD: 1.05, GBP: 0.86, CHF: 0.94 } });
  await signIn(page, 'owner@example.com');
  await ready(page);
  await expect(page.locator('.fxnote')).toContainText('No exchange rate for MAD yet, so MAR-01 is left out');
  await page.goto('/money');
  await expect(page.locator('.pl')).not.toContainText('Marrakech');
  await fx.delete();
  await expect(page.locator('.fxnote')).toHaveText("Exchange rates not loaded yet, so totals in several currencies can't be made");
  await expect(page.locator('.pl')).toHaveCount(0);
  await fx.set(saved);
});
