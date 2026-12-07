import { test, expect } from '@playwright/test';
import { db, reset, user, until } from './admin';
import { signIn, signUp, scopeOptions, ready } from './ui';

test.describe.configure({ mode: 'serial' });
test.beforeAll(reset);

test('the first account becomes the owner', async ({ page }) => {
  await signUp(page, 'Alex Owner', 'owner@example.com');
  await ready(page);
  await expect(page.locator('#main h1')).toHaveText('Overview');
  expect(await scopeOptions(page)).toEqual(['All portfolios', 'My properties']);
  await expect(page.locator('.side .dd-btn .dd-name')).toHaveText('Alex Owner');
});

test('an account with no invite is told to ask the owner', async ({ page }) => {
  await signUp(page, 'Stranger', 'stranger@example.com');
  await expect(page.getByRole('heading', { name: 'You are not in this workspace yet' })).toBeVisible({ timeout: 30000 });
  await expect(page.getByText('Ask the owner to invite you')).toBeVisible();
});

test('an invited person sees only the portfolios their roles allow', async ({ page }) => {
  await db.doc('portfolios/lis').set({ name: 'Lisbon long-term', currency: 'EUR', hasTx: false, propCount: 0 });
  await db.doc('portfolios/alg').set({ name: 'Algarve holiday lets', currency: 'EUR', hasTx: false, propCount: 0 });
  await db.doc('roles/host').set({ name: 'Holiday host', levels: { alg: 2 } });
  await db.doc('invites/host@example.com').set({ roles: ['host'] });
  // Wait for the owner's role to pick up the new portfolios, as the app would.
  await until(async () => (await db.doc('roles/owner').get()).get('levels.alg') === 3);
  await user('host@example.com', 'Tiago Faria');
  const refused: string[] = [];
  page.on('console', m => m.text().includes('Listener stopped') && refused.push(m.text()));
  await signIn(page, 'host@example.com');
  await ready(page);
  expect(await scopeOptions(page)).toEqual(['All portfolios', 'Algarve holiday lets']);
  const access = await db.doc(`access/${(await db.collection('members').where('email', '==', 'host@example.com').get()).docs[0].id}`).get();
  expect(access.get('levels')).toMatchObject({ alg: 2, lis: 0 });
  expect(refused).toEqual([]);
});
