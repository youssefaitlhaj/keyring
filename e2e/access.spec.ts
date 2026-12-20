import { test, expect, type Page } from '@playwright/test';
import { seed } from '../scripts/seed';
import { adminAuth, db, until, PASSWORD, PROJECT } from './admin';
import { signIn, ready } from './ui';

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => { await seed(); });

const pick = async (page: Page, label: string, option: string) => {
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.locator('.pop:popover-open .opt', { hasText: option }).first().click();
};

test('hiding Porto from Accountant hides its properties and documents from Helena', async ({ page, browser }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/access');
  await pick(page, 'Accountant on Porto', 'Hidden');
  await expect(page.locator('#toast')).toContainText('Accountant');
  const helena = (await db.collection('members').where('email', '==', 'helena.duarte@example.com').get()).docs[0].id;
  await until(async () => (await db.doc(`access/${helena}`).get()).get('levels.por') === 0);

  const h = await (await browser.newContext()).newPage();
  await signIn(h, 'helena.duarte@example.com');
  await ready(h);
  await h.goto('/properties');
  await expect(h.locator('.pcard').first()).toBeVisible();
  await expect(h.locator('.pcard', { hasText: 'POR-' })).toHaveCount(0);
  const visible = (await db.collection('documents').get()).docs.filter(d => d.get('pf') !== 'por').length;
  await expect(h.locator('nav a[href="/documents"] .ct')).toHaveText(String(visible));

  // The rules refuse it too, not only the screens
  const login = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'helena.duarte@example.com', password: PASSWORD, returnSecureToken: true }),
  }).then(r => r.json());
  const porDoc = (await db.collection('documents').where('pf', '==', 'por').limit(1).get()).docs[0].id;
  const res = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${PROJECT}/databases/(default)/documents/documents/${porDoc}`, { headers: { authorization: `Bearer ${login.idToken}` } });
  expect(res.status).toBe(403);
  expect((await res.json()).error.status).toBe('PERMISSION_DENIED');
});

test('owner adds a portfolio in pounds; currencies lock once money is recorded', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/access');
  await page.getByRole('button', { name: 'Add portfolio' }).click();
  const dlg = page.locator('#dlg');
  await dlg.locator('[name=name]').fill('London');
  await pick(page, 'Currency', 'GBP');
  await dlg.getByRole('button', { name: 'Add portfolio' }).click();
  const london = page.locator('.pfrow', { hasText: 'London' });
  await expect(london).toContainText('GBP');
  await expect(london.getByRole('button', { name: 'Delete London' })).not.toHaveAttribute('aria-disabled', 'true');
  const lisbon = page.locator('.pfrow', { hasText: 'Lisbon long-term' });
  await expect(lisbon.getByRole('button', { name: 'Currency of Lisbon long-term' })).toBeDisabled();
  await expect(lisbon.getByRole('button', { name: 'Delete Lisbon long-term' })).toHaveAttribute('aria-disabled', 'true');
});

test('owner invites a person, who appears as invited until they sign in', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/access');
  await page.getByRole('button', { name: 'Add person' }).click();
  const dlg = page.locator('#dlg');
  await dlg.locator('[name=name]').fill('Sofia Lopes');
  await dlg.locator('[name=email]').fill('Sofia.Lopes@example.com');
  await dlg.getByRole('button', { name: 'Send invite' }).click();
  await expect(dlg.locator('.err')).toHaveText('Tick at least one role');
  await dlg.getByLabel(/^Accountant/).check();
  await dlg.getByRole('button', { name: 'Send invite' }).click();
  await expect(page.locator('#toast')).toHaveText('Invite emailed to Sofia.Lopes@example.com');
  await expect(page.locator('tr', { hasText: 'sofia.lopes@example.com · invited' })).toContainText('Accountant');
  expect((await db.doc('invites/sofia.lopes@example.com').get()).get('roles')).toEqual(['acc']);
});

test('an admin refreshes the exchange rates by hand', async ({ page }) => {
  // The emulated functions read rates from FX_URL (functions/.env.demo-keyring), served here instead of the internet.
  const { createServer } = await import('node:http');
  const body = JSON.stringify({ result: 'success', time_last_update_unix: Date.UTC(2026, 11, 9) / 1000, rates: { EUR: 1, USD: 1.08, GBP: 0.85, CHF: 0.95, MAD: 10.9 } });
  const server = createServer((_, res) => { res.setHeader('content-type', 'application/json'); res.end(body); });
  await new Promise<void>(r => server.listen(4599, '127.0.0.1', r));
  try {
    await signIn(page, 'owner@example.com');
    await ready(page);
    await page.goto('/access');
    await expect(page.locator('.rates')).toContainText('Rates of 7 Dec 2026');
    await page.getByRole('button', { name: 'Refresh rates' }).click();
    await expect(page.locator('#toast')).toHaveText('Exchange rates updated to 9 Dec 2026');
    await expect(page.locator('.rates')).toContainText('Rates of 9 Dec 2026');
  } finally { server.close(); }
});

test('owner creates an account with a password, and the person picks their own at first sign-in', async ({ page, browser }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/access');
  await page.getByRole('button', { name: 'Add person' }).click();
  const dlg = page.locator('#dlg');
  await dlg.getByRole('radio', { name: 'Set a password now' }).check();
  await dlg.locator('[name=name]').fill('Marta Reis');
  await dlg.locator('[name=email]').fill('Marta@example.com');
  await dlg.getByLabel(/^Accountant/).check();
  await dlg.locator('[name=password]').fill('short');
  await dlg.getByRole('button', { name: 'Create account' }).click();
  await expect(dlg.locator('.err')).toHaveText('Use at least 10 characters for the password');
  await dlg.locator('[name=password]').fill('first-pass-123');
  await expect(dlg.getByRole('checkbox', { name: 'Ask them to choose their own password when they first sign in' })).toBeChecked();
  await dlg.getByRole('button', { name: 'Create account' }).click();
  await expect(page.locator('#toast')).toHaveText('Account created for marta@example.com');
  await expect(page.locator('tr', { hasText: 'Marta Reis' })).toContainText('Accountant');

  const marta = await browser.newPage();
  await signIn(marta, 'marta@example.com', 'first-pass-123');
  await expect(marta.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  await marta.locator('[name=pw]').fill('martas-own-pass');
  await marta.locator('[name=pw2]').fill('martas-other-pass');
  await marta.getByRole('button', { name: 'Save password' }).click();
  await expect(marta.locator('.err')).toHaveText('The new passwords differ');
  await marta.locator('[name=pw2]').fill('martas-own-pass');
  await marta.getByRole('button', { name: 'Save password' }).click();
  await ready(marta);
  await marta.locator('.side .dd-btn').last().click();
  await marta.locator('.pop:popover-open .opt[data-v=out]').click();
  await expect(marta.getByRole('heading', { name: 'Sign in' })).toBeVisible(); // sign-out clears the offline copy, then reloads
  await signIn(marta, 'marta@example.com', 'martas-own-pass');
  await ready(marta);
  await marta.close();
});

test('an account is created ready to use when no password change is asked, and an existing email is refused', async ({ page, browser }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/access');
  await page.getByRole('button', { name: 'Add person' }).click();
  const dlg = page.locator('#dlg');
  await dlg.getByRole('radio', { name: 'Set a password now' }).check();
  await dlg.locator('[name=name]').fill('Paulo');
  await dlg.locator('[name=email]').fill('paulo@example.com');
  await dlg.getByLabel(/^Holiday host/).check();
  await dlg.locator('[name=password]').fill('paulos-pass-123');
  await dlg.getByRole('checkbox', { name: 'Ask them to choose their own password when they first sign in' }).uncheck();
  await dlg.getByRole('button', { name: 'Create account' }).click();
  await expect(page.locator('#toast')).toHaveText('Account created for paulo@example.com');

  const paulo = await browser.newPage();
  await signIn(paulo, 'paulo@example.com', 'paulos-pass-123');
  await ready(paulo);
  await paulo.close();

  // An email that is already a member, then one that signs in elsewhere but is not a member, are both refused.
  await page.getByRole('button', { name: 'Add person' }).click();
  await dlg.getByRole('radio', { name: 'Set a password now' }).check();
  await dlg.locator('[name=name]').fill('Paulo again');
  await dlg.locator('[name=email]').fill('paulo@example.com');
  await dlg.getByLabel(/^Holiday host/).check();
  await dlg.locator('[name=password]').fill('another-pass-123');
  await dlg.getByRole('button', { name: 'Create account' }).click();
  await expect(dlg.locator('.err')).toHaveText('Someone already has that email');
  await adminAuth.createUser({ email: 'stranger@example.com', password: 'strangers-pass-1' });
  await dlg.locator('[name=email]').fill('stranger@example.com');
  await dlg.getByRole('button', { name: 'Create account' }).click();
  await expect(dlg.locator('.err')).toHaveText('An account with that email already exists. Invite it instead, so they keep their own password');
});

test('owner archives Porto; it leaves the totals and becomes read-only', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  const worth = page.locator('.stats .stat', { hasText: 'Net worth' });
  await page.goto('/worth');
  const before = await worth.textContent();
  await page.goto('/access');
  await page.getByRole('button', { name: 'Archive Porto' }).click();
  await page.locator('#dlg').getByRole('button', { name: 'Archive' }).click();
  await expect(page.locator('#toast')).toHaveText('Porto archived');
  await expect(page.getByRole('button', { name: 'Restore Porto' })).toBeVisible();

  await page.goto('/worth');
  await ready(page);
  await expect(worth).not.toHaveText(before!);
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Portfolio', exact: true }).click();
  await expect(page.locator('.pop:popover-open .og')).toHaveText('Archived');
  await page.locator('.pop:popover-open .opt[data-v=por]').click();
  await page.locator('nav a[href="/properties"]').first().click();
  await expect(page.locator('.pcard')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Add property' })).toHaveAttribute('aria-disabled', 'true');

  await page.goto('/access');
  await page.getByRole('button', { name: 'Restore Porto' }).click();
  await expect(page.locator('#toast')).toHaveText('Porto restored');
  await page.goto('/');
  await ready(page);
  await page.getByRole('button', { name: 'Portfolio', exact: true }).click();
  await page.locator('.pop:popover-open .opt[data-v=all]').click();
  await page.goto('/worth');
  await ready(page);
  await expect(worth).toHaveText(before!);
});
