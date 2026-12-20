import { test, expect } from '@playwright/test';
import { spawn, execSync, type ChildProcess } from 'node:child_process';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';

let preview: ChildProcess | undefined;
test.beforeAll(async () => {
  await seed();
  execSync('npm run build -w app', { stdio: 'ignore' });
  preview = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], { cwd: 'app', stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    if (await fetch('http://localhost:4173/').then(r => r.ok, () => false)) return;
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('vite preview did not start');
});
test.afterAll(() => { preview?.kill(); });
test.setTimeout(180_000);

test('the production build is installable and registers a service worker', async ({ page }) => {
  await page.goto('http://localhost:4173/');
  await expect(page.locator('link[rel=manifest]')).toHaveCount(1);
  const manifest = await (await fetch('http://localhost:4173' + (await page.locator('link[rel=manifest]').getAttribute('href')))).json();
  expect(manifest).toMatchObject({ name: 'Keyring', theme_color: '#0e6b68', background_color: '#f6f5f2', display: 'standalone' });
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
  expect(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active)).toBe(true);
});

test('every screen fits a 390px phone in dark mode', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  await signIn(page, 'owner@example.com');
  await ready(page);
  const wide: string[] = [];
  for (const path of ['/', '/properties', '/properties/LIS-01', '/properties/ALG-03', '/worth', '/calendar', '/money', '/documents', '/access', '/settings', '/tenants', '/more']) {
    await page.goto(path);
    await ready(page);
    await page.waitForTimeout(300);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w !== 390) wide.push(`${path} ${w}px`);
  }
  expect(wide).toEqual([]);
});

test('on a phone, five tabs: More holds the other sections, the middle one adds a transaction', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await signIn(page, 'owner@example.com');
  await ready(page);
  const bar = page.locator('.tabbar');
  await expect(bar.locator('a, button')).toHaveCount(5);
  // Home leads with the month's net, then three figures and net worth
  await expect(page.locator('.mhero')).toContainText('Net cash flow, after all costs');
  await expect(page.locator('.home .stats .stat:visible')).toHaveCount(3);
  await expect(page.locator('.mworth')).toContainText('Net worth');
  // The + opens the number pad full screen; it saves, then offers another
  await bar.getByRole('button', { name: 'Add transaction' }).click();
  const sheet = page.locator('#dlg .addsheet');
  await expect(sheet.getByRole('button', { name: 'Enter an amount' })).toBeDisabled();
  for (const k of ['8', '5', 'Decimal point', '5']) await sheet.getByRole('button', { name: k, exact: true }).click();
  await expect(sheet.locator('.amt')).toHaveText('€85.5');
  await sheet.getByRole('button', { name: 'Delete' }).click();
  await sheet.getByRole('button', { name: 'Cleaning' }).click();
  await sheet.getByRole('button', { name: 'Save expense of €85' }).click();
  await expect(page.locator('#dlg')).toContainText('Expense saved');
  await expect(page.locator('#dlg')).toContainText('€85 cleaning for');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('#dlg')).not.toBeVisible();
  await bar.getByRole('link', { name: 'More' }).click();
  await page.getByRole('link', { name: /Net worth/ }).click();
  await expect(page).toHaveURL(/\/worth$/);
  await expect(bar.getByRole('link', { name: 'More' })).toHaveAttribute('aria-current', 'page');
  await page.goto('/calendar');
  await ready(page);
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  await page.locator('.pop:popover-open .opt[data-v="2"]').click();
  await page.getByRole('button', { name: 'Year', exact: true }).click();
  await page.locator('.pop:popover-open .opt[data-v="2027"]').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('March 2027');
});

test('on a phone, a property with late rent offers to record it, and its actions sit behind …', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties/LIS-02');
  await ready(page);
  await expect(page.getByRole('button', { name: 'Edit details' })).toBeHidden();
  await page.getByRole('button', { name: 'More actions' }).click();
  await expect(page.getByRole('button', { name: 'Edit details' })).toBeVisible();
  await page.screenshot({ path: '/private/tmp/claude-501/s/801436752806/scratchpad/prop-menu.png' });
  await page.keyboard.press('Escape');
  const due = page.locator('.due');
  await expect(due).toContainText('Rent not received');
  await page.screenshot({ path: '/private/tmp/claude-501/s/801436752806/scratchpad/prop.png' });
  await due.getByRole('button', { name: /^Mark .+ as received$/ }).click();
  await expect(due).toBeHidden();
  await expect(page.locator('.toast, [role=status]').last()).toContainText('rent recorded for LIS-02');
});

test('on a phone, the + records a payment toward the price, and what is left goes down', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.locator('.tabbar').getByRole('button', { name: 'Add transaction' }).click();
  const sheet = page.locator('#dlg .addsheet');
  await sheet.getByRole('button', { name: 'Payment toward the price' }).click(); // the chip among the expenses
  await expect(sheet.getByRole('button', { name: 'Payment', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await sheet.getByRole('button', { name: 'Property' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'ALG-03' }).click();
  await expect(sheet.locator('.left')).toContainText('left to pay');
  for (const k of ['5', '0', '0', '0']) await sheet.getByRole('button', { name: k, exact: true }).click();
  await sheet.getByRole('button', { name: 'Save payment of €5,000' }).click();
  await expect(page.locator('#dlg')).toContainText('Payment saved');
  await expect(page.locator('#dlg')).toContainText('€5,000 toward the price of ALG-03');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.goto('/properties/ALG-03');
  await ready(page);
  await expect(page.locator('tr', { hasText: 'Payment' }).first()).toContainText('€5,000');
  await expect(page.getByRole('button', { name: 'Add payment' })).toBeVisible();
});

test('on a phone, the edit page scrolls with its parts and keeps Save above the tab bar', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties/ALG-02/edit');
  const pe = page.locator('form.pedit'), save = pe.getByRole('button', { name: 'Save changes' });
  await expect(pe.locator('[name=name]')).toHaveValue('Marina Residence 3B');
  await expect(page.locator('.pe-nav')).toBeHidden();
  const bar = (await save.boundingBox())!, tabs = (await page.locator('.tabbar').boundingBox())!;
  expect(bar.y + bar.height).toBeLessThanOrEqual(tabs.y);
  await page.screenshot({ path: test.info().outputPath('edit-top.png') });
  // A closed part takes only its header; the open one after it shows all its fields, down to the last one
  await pe.locator('summary', { hasText: 'Loan' }).click();
  await expect(pe.locator('[name=lender]')).toBeHidden();
  await pe.locator('[name=link]').scrollIntoViewIfNeeded();
  await expect(pe.locator('[name=link]')).toBeInViewport();
  const link = (await pe.locator('[name=link]').boundingBox())!;
  expect(link.y + link.height).toBeLessThanOrEqual(bar.y);
  await page.screenshot({ path: test.info().outputPath('edit-bottom.png') });
  await pe.getByRole('button', { name: 'Check-in', exact: true }).click();
  await expect(page.locator('.pop:popover-open[aria-label="Check-in"]')).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('edit-date.png') });
});

test('on a phone, filters fold into dropdowns and forms open in the page', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await signIn(page, 'owner@example.com');
  await ready(page);
  const form = page.locator('.pageform'), list = page.locator('.pop:popover-open');

  // Documents: the categories are one dropdown
  await page.goto('/documents');
  await ready(page);
  await expect(page.getByRole('button', { name: /^Deed/ })).toBeHidden();
  await page.getByRole('button', { name: 'Category', exact: true }).click();
  await list.getByRole('option', { name: /^Deed/ }).click();
  await expect(page.getByRole('button', { name: 'Category', exact: true })).toHaveText('Deed');

  // Calendar: several kinds ticked in one list, which stays open while ticking
  await page.goto('/calendar');
  await ready(page);
  const kinds = page.getByRole('button', { name: 'Show', exact: true });
  await expect(kinds).toHaveText('All events');
  await kinds.click();
  await list.getByRole('option', { name: 'Rent' }).click();
  await list.getByRole('option', { name: 'Guest stays' }).click();
  await expect(list.getByRole('option', { name: 'Rent' })).toHaveAttribute('aria-selected', 'false');
  await expect(kinds).toHaveText('4 of 6');

  // Tenants: the top bar keeps its height, and adding opens in the page, not over it
  await page.goto('/tenants');
  await ready(page);
  expect((await page.locator('.side').boundingBox())!.height).toBeLessThan(80);
  await page.getByRole('button', { name: 'Add tenant' }).click();
  await expect(page.locator('#dlg')).toBeHidden();
  await form.locator('[name=first]').fill('Nadia');
  await form.locator('[name=last]').fill('Alaoui');
  await form.getByRole('button', { name: 'Add tenant' }).click();
  await expect(page.locator('#toast')).toHaveText('Nadia Alaoui added');
  await expect(form).toHaveCount(0);
  await expect(page.locator('.tnlist')).toContainText('Nadia Alaoui');

  // Money and People: the same, and Cancel goes back to the list
  for (const [path, name] of [['/money', 'Add transaction'], ['/access', 'Add person']]) {
    await page.goto(path);
    await ready(page);
    await page.locator('.view').getByRole('button', { name, exact: true }).first().click();
    await expect(page.locator('#dlg')).toBeHidden();
    await expect(form.getByRole('heading', { name })).toBeVisible();
    await form.getByRole('button', { name: 'Cancel' }).click();
    await expect(form).toHaveCount(0);
    await expect(page.locator('.view').getByRole('button', { name, exact: true }).first()).toBeVisible();
  }
  // Editing too
  for (const [path, edit, title] of [['/money', 'Edit transaction', 'Edit transaction'], ['/access', 'Edit Helena Duarte', 'Edit Helena Duarte']] as const) {
    await page.goto(path);
    await ready(page);
    await page.locator('.view').getByRole('button', { name: edit }).first().click();
    await expect(page.locator('#dlg')).toBeHidden();
    await expect(form.getByRole('heading', { name: title })).toBeVisible();
    await form.getByRole('button', { name: 'Cancel' }).click();
    await expect(form).toHaveCount(0);
  }
});
