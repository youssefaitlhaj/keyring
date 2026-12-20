import { test, expect } from '@playwright/test';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';
import { PORTS } from './ports';
import { PROJECT, db } from './admin';

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => { await seed(); });

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGNk+M/AwMDAxMDAwMDAAAANHQEDK+mmyAAAAABJRU5ErkJggg==', 'base64');

test('profile photo shows in the sidebar', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/settings');
  await page.locator('[name=photo]').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('#toast')).toHaveText('Photo updated');
  await expect(page.locator('.side .dd-btn img.av')).toHaveAttribute('src', /^http/);
});

test('display currency converts the totals', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Display currency', exact: true }).click();
  await page.locator('.pop:popover-open .opt[data-v=USD]').click();
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.locator('#toast')).toHaveText('Profile saved');
  await page.goto('/worth');
  await expect(page.locator('.stats .stat', { hasText: 'Net worth' })).toContainText('US$');
});

test('dark theme persists across a reload', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/settings');
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await ready(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('a wrong current password is refused', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/settings');
  const f = page.locator('form.pw');
  await f.locator('[name=cur]').fill('not-my-password');
  await f.locator('[name=pw]').fill('a-new-password-1');
  await f.locator('[name=pw2]').fill('a-new-password-1');
  await f.getByRole('button', { name: 'Change password' }).click();
  await expect(f.locator('.err')).toHaveText('The current password is wrong');
});

test('signing out clears the offline copy of the data', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  const cached = () => page.evaluate(async () => (await indexedDB.databases()).filter(d => d.name?.startsWith('firestore/')).length);
  expect(await cached()).toBeGreaterThan(0);
  await page.locator('.side .dd-btn').last().click();
  await page.locator('.pop:popover-open .opt[data-v=out]').click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect.poll(cached).toBe(0);
});

test('the theme follows the person to another device', async ({ browser }) => {
  const a = await browser.newPage(), b = await browser.newPage(); // separate storage, like two devices
  await signIn(a, 'owner@example.com');
  await ready(a);
  await a.goto('/settings');
  await a.getByRole('radio', { name: 'Dark' }).click();
  await signIn(b, 'owner@example.com');
  await ready(b);
  await expect(b.locator('html')).toHaveAttribute('data-theme', 'dark');
  await a.getByRole('radio', { name: 'Light' }).click();
  await expect(b.locator('html')).toHaveAttribute('data-theme', 'light'); // b is still open, no reload
  await a.close(); await b.close();
});

test('the alerts row explains a browser that blocks them, and check-ins have a switch', async ({ page }) => {
  // Headless Chromium always reports notifications as denied, so this is the state it can show; "Turn on alerts" needs a real browser.
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/settings');
  const row = page.locator('section', { has: page.getByRole('heading', { name: 'Alerts on this device' }) });
  await expect(row).toContainText("Alerts are blocked in this browser's settings");
  await expect(page.locator('label', { hasText: 'Guest check-ins' }).getByRole('switch')).toBeVisible();
});

test('signing out still works with alerts on and no connection to the database', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.evaluate(() => {
    localStorage.setItem('kr-device', 'this-browser'); // as if alerts were turned on here
    // headless Chromium can't hold a real push subscription; this one records whether sign-out drops it
    const sub = { unsubscribe: async () => { localStorage.setItem('unsubscribed', '1'); return true; } };
    navigator.serviceWorker.getRegistration = async () => ({ pushManager: { getSubscription: async () => sub } }) as unknown as ServiceWorkerRegistration;
  });
  await page.route(/:(18080|8080)\//, r => r.abort()); // the database is unreachable; the app itself still loads
  await page.locator('.side .dd-btn').last().click();
  await page.locator('.pop:popover-open .opt[data-v=out]').click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(() => localStorage.getItem('kr-device'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('unsubscribed'))).toBe('1'); // this browser can no longer receive the old token's alerts
});

test('changing language and email in one save still sends the email link', async ({ page }) => {
  await signIn(page, 'tiago@example.com');
  await ready(page);
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Language' }).click();
  await page.locator('.pop:popover-open .opt[data-v=fr]').click();
  await page.locator('[name=email]').fill('tiago.faria@example.com');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible(); // reloaded in French
  const codes = async () => ((await (await fetch(`http://127.0.0.1:${PORTS.auth}/emulator/v1/projects/${PROJECT}/oobCodes`)).json()).oobCodes ?? [])
    .filter((c: { requestType: string; newEmail?: string }) => c.requestType === 'VERIFY_AND_CHANGE_EMAIL' && c.newEmail === 'tiago.faria@example.com').length;
  await expect.poll(codes).toBe(1);
});

test('Settings shows alerts off for this device once the server has removed it', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Notification, 'permission', { get: () => 'granted' }));
  await db.doc('members/u1/devices/kept').set({ token: 'tok', label: 'Mac', createdAt: new Date() });
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.evaluate(() => localStorage.setItem('kr-device', 'kept'));
  await page.goto('/settings');
  await expect(page.getByText('On for this device')).toBeVisible();
  await db.doc('members/u1/devices/kept').delete(); // as sendAlerts does for a dead token
  await page.reload();
  await expect(page.getByRole('button', { name: 'Turn on alerts' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('kr-device'))).toBeNull();
});

test('categories: the list stays short, a rename moves its transactions, a removal moves them elsewhere', async ({ page }) => {
  const count = async (cat: string) => (await db.collection('transactions').where('type', '==', 'out').where('cat', '==', cat).get()).size;
  const repairs = await count('Repairs'), other = await count('Other expense');
  expect(repairs).toBeGreaterThan(0);
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/settings');
  const card = page.locator('section', { has: page.getByRole('heading', { name: 'Transaction categories' }) });
  await expect(card.locator('.sli')).toHaveCount(6);
  await card.getByRole('button', { name: 'Show all 15' }).click();
  await expect(card.locator('.sli')).toHaveCount(15);
  await card.getByRole('button', { name: 'Show fewer' }).click();
  await expect(card.locator('.sli')).toHaveCount(6);
  // The ones the app reads by name stay as they are
  await expect(card.getByRole('button', { name: 'Rename Renovation' })).toHaveCount(0); // not among the first six
  await card.getByRole('searchbox').fill('reno');
  await expect(card.getByRole('button', { name: 'Rename Renovation' })).toHaveAttribute('aria-disabled', 'true');

  await card.getByRole('searchbox').fill('repa');
  await expect(card.locator('.sli')).toHaveCount(1);
  await card.getByRole('button', { name: 'Rename Repairs' }).click();
  await page.locator('#dlg [name=name]').fill('Maintenance');
  await page.locator('#dlg').getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#toast')).toHaveText('Renamed to Maintenance');
  expect(await count('Repairs')).toBe(0);
  expect(await count('Maintenance')).toBe(repairs);
  await expect.poll(async () => (await db.collection('activity').where('text', '==', `Renamed the category Repairs to Maintenance, moving ${repairs} transactions`).get()).size).toBe(1);

  await card.getByRole('searchbox').fill('main');
  await card.getByRole('button', { name: 'Remove Maintenance' }).click();
  await expect(page.locator('#dlg')).toContainText(`It is on ${repairs} transactions`);
  await expect(page.locator('#dlg').getByRole('button', { name: 'Move them to' })).toHaveText('Other expense');
  await page.locator('#dlg').getByRole('button', { name: 'Move and remove' }).click();
  await expect(page.locator('#toast')).toHaveText('Maintenance removed');
  expect(await count('Other expense')).toBe(other + repairs);

  await card.getByRole('button', { name: 'Income' }).click();
  await card.getByRole('button', { name: 'Add income category' }).click();
  await page.locator('#dlg [name=name]').fill('Parking rent');
  await page.locator('#dlg').getByRole('button', { name: 'Add category' }).click();
  await expect(page.locator('#toast')).toHaveText('Parking rent added');
  await expect(card.locator('.sli', { hasText: 'Parking rent' })).toContainText('Not used');
  // It is offered when recording money
  await page.goto('/money');
  await ready(page);
  await page.getByRole('button', { name: 'Add transaction' }).first().click();
  await page.locator('#dlg').getByRole('button', { name: 'Category', exact: true }).click();
  await expect(page.locator('.pop:popover-open').getByRole('option', { name: 'Parking rent' })).toBeVisible();
});
