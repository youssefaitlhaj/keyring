import { test, expect } from '@playwright/test';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';
import { db } from './admin';
import { convert, fmt, type Fx } from '../shared/src';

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
  await page.locator('#dlg summary').click(); // Other details
  await dlg.getByRole('button', { name: 'Type', exact: true }).click();
  await page.locator('.pop:popover-open .opt[data-v=apartment]').click();
  await dlg.getByRole('button', { name: 'Portfolio' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Lisbon long-term' }).click();
  await dlg.getByRole('button', { name: 'Stage' }).click();
  await page.locator('.pop:popover-open .opt[data-v=plan]').click();
  await dlg.locator('[name=developer]').fill('Tejo Homes');
  await dlg.locator('[name=paidSoFar]').fill('60000');
  await dlg.locator('[name=price]').fill('300000');
  await dlg.locator('[name=value]').fill('300000');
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

test('owner adds a type, gives it to a property, and filters by it', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/settings');
  const card = page.locator('section', { has: page.getByRole('heading', { name: 'Property types' }) });
  await card.getByRole('button', { name: 'Add type' }).click();
  await page.locator('#dlg [name=name]').fill('Chalet');
  await page.locator('#dlg').getByRole('button', { name: 'Add type' }).click();
  await expect(page.locator('#toast')).toHaveText('Chalet added');
  await expect(card).toContainText('Chalet');

  await page.goto('/properties/LIS-01');
  await ready(page);
  await page.getByRole('button', { name: 'Edit details' }).click();
  await page.locator('#dlg summary').click(); // Other details
  await page.locator('#dlg').getByRole('button', { name: 'Type', exact: true }).click();
  await page.locator('.pop:popover-open').getByRole('option', { name: 'Chalet' }).click();
  await page.locator('#dlg').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('#dlg')).toBeHidden();
  await expect(page.locator('#main')).toContainText('Chalet');

  await page.goto('/properties');
  await ready(page);
  await page.getByRole('button', { name: 'Type', exact: true }).click();
  await page.locator('.pop:popover-open').getByRole('option', { name: /^Chalet/ }).click();
  await expect(page.locator('.pcard')).toHaveCount(1);
  await expect(page.locator('.pcard')).toContainText('LIS-01');
});

test('a type in use cannot be removed', async ({ page }) => {
  const n = (await db.collection('properties').where('type', '==', 'apartment').get()).size;
  expect(n).toBeGreaterThan(1);
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/settings');
  const remove = page.getByRole('button', { name: 'Remove Apartment' });
  await expect(remove).toHaveAttribute('aria-disabled', 'true');
  await expect(remove).toHaveAttribute('data-tip', `Used by ${n} properties`);
});

test('owner moves a Lisbon flat to Marrakech and both totals follow', async ({ page }) => {
  const p = (await db.doc('properties/LIS-02').get()).data()!;
  const fx = (await db.doc('config/fx').get()).data() as Fx;
  const marBefore = (await db.collection('properties').where('pf', '==', 'mar').get()).size;
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties/LIS-02');
  await ready(page);
  await page.getByRole('button', { name: 'Move to another portfolio' }).click();
  const dlg = page.locator('#dlg');
  await dlg.getByRole('button', { name: 'Portfolio', exact: true }).click();
  await page.locator('.pop:popover-open .opt[data-v=mar]').click();
  await expect(dlg).toContainText(`Price ${fmt(p.price, 'EUR')} becomes ${fmt(Math.round(convert(p.price, 'EUR', 'MAD', fx)!), 'MAD')}`);
  await dlg.getByRole('button', { name: 'Move' }).click();
  await expect(page.locator('#toast')).toHaveText(`LIS-02 moved to Marrakech, now MAR-0${marBefore + 1}`);
  await expect(page).toHaveURL(new RegExp(`/properties/MAR-0${marBefore + 1}$`));
  await expect(page.locator('#main')).toContainText('Marrakech');
  await expect(page.locator('#main')).toContainText('MAD');

  await page.getByRole('tab', { name: /Documents/ }).click();
  await page.locator('#main tbody tr', { hasText: 'Deed of purchase.pdf' }).locator('td').nth(1).click();
  await expect(page.locator('#viewer .stage canvas')).toHaveCount(1);
  await page.keyboard.press('Escape');

  await page.locator('nav a[href="/properties"]').first().click();
  await page.getByRole('button', { name: 'Portfolio', exact: true }).click();
  await page.locator('.pop:popover-open .opt[data-v=mar]').click();
  await expect(page.locator('.pcard')).toHaveCount(marBefore + 1);
  await expect.poll(async () => (await db.doc('portfolios/mar').get()).get('propCount')).toBe(marBefore + 1);
});

test('a workspace from before property types gets the standard list, so properties can still be saved', async ({ page }) => {
  const old = await db.collection('types').get();
  await Promise.all(old.docs.map(d => d.ref.delete()));
  await signIn(page, 'owner@example.com');
  await ready(page);
  await expect.poll(async () => (await db.collection('types').get()).size, { timeout: 15000 }).toBe(8);
  await page.goto('/properties/LIS-01');
  await ready(page);
  await page.getByRole('button', { name: 'Edit details' }).click();
  await page.locator('#dlg summary').click(); // Other details
  await page.locator('#dlg').getByRole('button', { name: 'Type', exact: true }).click();
  await expect(page.locator('.pop:popover-open').getByRole('option', { name: 'Apartment' })).toBeVisible();
});

test('a property can be added with only its current value, the price left empty', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties');
  await page.getByRole('button', { name: 'Add property' }).click();
  const dlg = page.locator('#dlg');
  await dlg.locator('[name=name]').fill('Rua do Inherited 3');
  await dlg.locator('[name=city]').fill('Lisboa');
  await page.locator('#dlg summary').click(); // Other details
  await dlg.getByRole('button', { name: 'Type', exact: true }).click();
  await page.locator('.pop:popover-open .opt[data-v=house]').click();
  await dlg.getByRole('button', { name: 'Portfolio' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Lisbon long-term' }).click();
  await dlg.locator('[name=value]').fill('250000');
  await dlg.getByRole('button', { name: 'Add property' }).click();
  await expect(page).toHaveURL(/\/properties\/LIS-\d+$/);
});

test('a property needs only a name, can keep its own currency and shows its address under the name', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties');
  await page.getByRole('button', { name: 'Add property' }).click();
  const dlg = page.locator('#dlg');
  await dlg.getByRole('button', { name: 'Add property' }).click();
  await expect(dlg.locator('.err')).toHaveText('Fill in the required fields');
  await expect(dlg.locator('[aria-invalid=true]')).toHaveCount(1); // the name, and nothing else
  await dlg.locator('[name=name]').fill('Riad Zitoun');
  await dlg.locator('[name=address]').fill('Derb Sidi Bouloukat 12');
  await dlg.getByRole('button', { name: 'Portfolio' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Lisbon long-term' }).click();
  await page.locator('#dlg summary').click(); // Other details
  await dlg.getByRole('button', { name: 'Currency' }).click();
  await page.locator('.pop:popover-open .opt[data-v=MAD]').click();
  await expect(dlg.getByLabel('Monthly rent in MAD')).toBeVisible();
  await dlg.getByLabel('Monthly rent in MAD').fill('9000');
  await dlg.getByRole('button', { name: 'Add property' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Riad Zitoun' })).toBeVisible();
  await expect(page.locator('.phero p')).toContainText('Derb Sidi Bouloukat 12');
  await expect(page.locator('.dl').first()).toContainText('MAD 9,000 a month');
});

test('changing a property\'s currency converts its amounts and records at today\'s rate', async ({ page }) => {
  const fx = (await db.doc('config/fx').get()).data() as Fx, before = (await db.doc('properties/LIS-01').get()).data()!;
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties/LIS-01');
  await page.getByRole('button', { name: 'Edit details' }).click();
  const dlg = page.locator('#dlg');
  await page.locator('#dlg summary').click(); // Other details
  await dlg.getByRole('button', { name: 'Currency' }).click();
  await page.locator('.pop:popover-open .opt[data-v=MAD]').click();
  await expect(dlg.getByLabel("Convert them to MAD at today's rate")).toBeChecked();
  await dlg.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('.dl').last()).toContainText('CurrencyMAD');
  await expect.poll(async () => (await db.doc('properties/LIS-01').get()).get('value')).toBe(Math.round(before.value * fx.rates.MAD));
});

test('the form shows price, paid and what is left, and loan fields only once there is a loan', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties');
  await page.getByRole('button', { name: 'Add property' }).click();
  const dlg = page.locator('#dlg');
  await dlg.locator('[name=name]').fill('Rua Nova 5');
  await dlg.getByRole('button', { name: 'Portfolio' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Lisbon long-term' }).click();
  await expect(dlg.locator('[name=area]')).toBeHidden(); // under Other details
  await expect(dlg.locator('[name=loan]')).toBeHidden();
  await dlg.getByLabel('Has a loan').check();
  await dlg.locator('[name=loan]').fill('100000');
  await dlg.locator('[name=price]').fill('200000');
  await dlg.locator('[name=paidSoFar]').fill('150000');
  await expect(dlg.locator('output')).toHaveText('€50,000');
  await dlg.getByRole('button', { name: 'Add property' }).click();
  await expect(dlg.locator('.err')).toHaveText('Pick when the rest is due');
  await dlg.getByRole('button', { name: 'Rest due on' }).click();
  await expect(page.locator('.pop:popover-open[aria-label="Rest due on"] :focus')).toBeVisible();
  for (let i = 0; i < 2; i++) await page.keyboard.press('PageDown');
  await page.keyboard.press('Enter');
  await dlg.getByRole('button', { name: 'Add property' }).click();
  await expect(page).toHaveURL(/\/properties\/LIS-\d+$/);
  await expect(page.getByRole('heading', { name: 'Payments toward the price' })).toBeVisible();
  await expect(page.locator('tr', { hasText: 'Rest to pay' })).toContainText('€50,000');
  await expect(page.locator('.figs')).toContainText('€100k');
});

test('a payment toward the price can be added from Add transaction and from Edit details', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties/ALG-03');
  await ready(page);
  const left = () => page.locator('.figs .stat', { hasText: 'Net worth' }).innerText();
  const before = await left();
  await page.getByRole('button', { name: 'Add expense' }).click();
  const dlg = page.locator('#dlg');
  await dlg.getByRole('button', { name: 'Category' }).click();
  for (const g of ['out|', 'in|']) { // each group by name, the payment among the expenses
    const names = await page.locator(`.pop:popover-open .opt[data-v^="${g}"]${g === 'out|' ? ', .pop:popover-open .opt[data-v="pay|"]' : ''}`).evaluateAll(os => os.map(o => o.querySelector('.ol')!.textContent!));
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
  }
  await page.locator('.pop:popover-open .opt', { hasText: 'Payment toward the price' }).click();
  await dlg.locator('[name=amt]').fill('99,000,000');
  await dlg.getByRole('button', { name: 'Add transaction' }).click();
  await expect(dlg.locator('.err')).toContainText('is left to pay');
  await expect(dlg.locator('.err')).toBeInViewport(); // under the receipt box, it is brought into view
  await dlg.locator('[name=amt]').fill('5,000'); // with a thousands separator
  await dlg.getByRole('button', { name: 'Add transaction' }).click();
  await expect(page.locator('#toast')).toHaveText('€5,000 toward the price of ALG-03');
  await expect(page.locator('tr', { hasText: 'Payment' }).first()).toContainText('€5,000');
  await expect.poll(left).not.toBe(before);

  await page.getByRole('button', { name: 'Edit details' }).click();
  await expect(dlg).toContainText('left to pay');
  await dlg.locator('[name=payNow]').fill('1000');
  await dlg.getByRole('button', { name: 'Save changes' }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator('tr', { hasText: '€1,000' })).toContainText('Payment');
});
