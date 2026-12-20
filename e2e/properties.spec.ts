import { test, expect } from '@playwright/test';
import { seed } from '../scripts/seed';
import { signIn, ready } from './ui';
import { db } from './admin';
import { convert, fmt, type Fx } from '../shared/src';

test.describe.configure({ mode: 'serial' });
test.beforeAll(async () => { await seed(); });

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');

test('needs attention scrolls from ten items, and its count opens them all on a page', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  const card = page.locator('#attention'), count = card.locator('.ch a.sub'), list = card.locator('.att');
  // Wait until everything has loaded: the list stops growing
  let n = -1;
  await expect.poll(async () => { const m = await list.locator('a').count(), same = m === n; n = m; return same && m > 0; }, { intervals: [800] }).toBe(true);
  await expect(count).toHaveText(`${n} items`);
  if (n >= 10) expect(await list.evaluate(e => e.scrollHeight > e.clientHeight)).toBe(true);
  else await expect(list).not.toHaveClass(/scroll/);
  await count.click();
  await expect(page).toHaveURL(/\/attention$/);
  await expect(page.getByRole('heading', { name: 'Needs attention' })).toBeVisible();
  await expect(page.locator('.attpage .att a')).toHaveCount(n);
  // The page's own link and the browser's Back both go home
  await page.getByRole('link', { name: 'Overview' }).first().click();
  await expect(page).toHaveURL(/\/$/);
  await count.click();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(card).toBeVisible();
});

test('overview converts totals across currencies', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await expect(page.locator('.fxnote')).toHaveCount(0); // only a missing rate is mentioned
  // Net worth under the month's figures, with what makes it up; it opens the Net worth page
  const strip = page.locator('.mworth');
  await expect(strip).toContainText('Net worth');
  await expect(strip.locator('.mw-parts')).toContainText('Market value');
  await expect(strip.locator('.mw-parts')).toContainText('Loans left');
  await page.goto('/worth');
  await expect(page.locator('.stats .stat', { hasText: 'Net worth' })).toContainText('€');
  await page.goto('/');
  await expect(page.locator('.att')).toContainText(/Payment to the developer in \d+ days/);
});

test('owner adds an off-plan property, pays an instalment and books an expense', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties');
  await page.getByRole('button', { name: 'Add property' }).click();
  await expect(page).toHaveURL(/\/properties\/new$/);
  const pe = page.locator('form.pedit'), dlg = page.locator('#dlg');
  await pe.locator('[name=name]').fill('Marvila Riverside, 2º A');
  await pe.locator('[name=city]').fill('Lisboa');
  await pe.getByRole('button', { name: 'Type', exact: true }).click();
  await page.locator('.pop:popover-open .opt[data-v=apartment]').click();
  await pe.getByRole('button', { name: 'Portfolio' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Lisbon long-term' }).click();
  await pe.getByRole('button', { name: 'Stage' }).click();
  await page.locator('.pop:popover-open .opt[data-v=plan]').click();
  await pe.locator('[name=developer]').fill('Tejo Homes');
  await pe.locator('[name=paidSoFar]').fill('60000');
  await pe.locator('[name=price]').fill('300000');
  await pe.locator('[name=value]').fill('300000');
  await pe.getByRole('button', { name: 'Expected delivery' }).click();
  await expect(page.locator('.pop:popover-open[aria-label="Expected delivery"] :focus')).toBeVisible();
  for (let i = 0; i < 8; i++) await page.keyboard.press('PageDown');
  await page.keyboard.press('Enter');
  await expect(pe.getByRole('button', { name: 'Expected delivery' })).not.toHaveText('Pick a date');
  await pe.getByRole('button', { name: 'Add property' }).click();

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
  await expect(page).toHaveURL(/\/properties\/LIS-01\/edit$/);
  await page.locator('form.pedit').getByRole('button', { name: 'Type', exact: true }).click();
  await page.locator('.pop:popover-open').getByRole('option', { name: 'Chalet' }).click();
  await page.locator('form.pedit').getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(/\/properties\/LIS-01$/);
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
  await page.locator('form.pedit').getByRole('button', { name: 'Type', exact: true }).click();
  await expect(page.locator('.pop:popover-open').getByRole('option', { name: 'Apartment' })).toBeVisible();
});

test('a property can be added with only its current value, the price left empty', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties');
  await page.getByRole('button', { name: 'Add property' }).click();
  const dlg = page.locator('form.pedit');
  await dlg.locator('[name=name]').fill('Rua do Inherited 3');
  await dlg.locator('[name=city]').fill('Lisboa');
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
  const dlg = page.locator('form.pedit');
  await dlg.getByRole('button', { name: 'Add property' }).click();
  await expect(dlg.locator('.err')).toHaveText('Fill in the required fields');
  await expect(dlg.locator('[aria-invalid=true]')).toHaveCount(1); // the name, and nothing else
  await dlg.locator('[name=name]').fill('Riad Zitoun');
  await dlg.locator('[name=address]').fill('Derb Sidi Bouloukat 12');
  await dlg.getByRole('button', { name: 'Portfolio' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Lisbon long-term' }).click();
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
  const dlg = page.locator('form.pedit');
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
  const dlg = page.locator('form.pedit');
  await dlg.locator('[name=name]').fill('Rua Nova 5');
  await dlg.getByRole('button', { name: 'Portfolio' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Lisbon long-term' }).click();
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


  // Any payment can be changed or deleted; what is left to pay follows
  await page.locator('tr', { hasText: 'Payment' }).filter({ hasText: '€5,000' }).getByRole('button', { name: 'Edit payment' }).click();
  await dlg.locator('[name=amt]').fill('6,000');
  await dlg.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('#toast')).toHaveText('Payment saved');
  await page.locator('tr', { hasText: 'Payment' }).filter({ hasText: '€6,000' }).getByRole('button', { name: 'Delete payment' }).click();
  await dlg.getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('#toast')).toHaveText('Payment deleted');
  await expect.poll(left).toBe(before);
  // The edit page leaves payments to the Money tab
  await page.getByRole('button', { name: 'Edit details' }).click();
  await expect(page.locator('form.pedit')).not.toContainText('Paid so far');
});

test('a tenant is added on their own, picked on a property, and listed as renting', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/tenants');
  await page.getByRole('button', { name: 'Add tenant' }).click();
  const dlg = page.locator('.tnpanel');
  await dlg.locator('[name=first]').fill('Inês');
  await dlg.locator('[name=last]').fill('Carvalho');
  await dlg.locator('[name=phone]').fill('+351 912 345 678');
  await dlg.locator('[name=idNo]').fill('CC 12345678');
  await dlg.getByRole('button', { name: 'Portfolio' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Lisbon long-term' }).click();
  await dlg.getByRole('button', { name: 'Add tenant' }).click();
  await expect(page.locator('#toast')).toHaveText('Inês Carvalho added');
  await page.getByRole('button', { name: 'Show', exact: true }).click();
  await page.locator('.pop:popover-open').getByRole('option', { name: /^Former tenants/ }).click();
  await expect(page.locator('.tnlist')).toContainText('Inês Carvalho');

  await page.goto('/properties/LIS-03/edit');
  const pe = page.locator('form.pedit');
  // Parts fold away and come back with their values
  await pe.locator('summary', { hasText: 'Details' }).click();
  await expect(pe.locator('[name=name]')).toBeHidden();
  await pe.locator('summary', { hasText: 'Details' }).click();
  await expect(pe.locator('[name=name]')).toBeVisible();
  await pe.getByRole('button', { name: 'Long-term' }).click();
  await pe.getByRole('button', { name: 'Tenant', exact: true }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Inês Carvalho' }).click();
  await pe.locator('[name=rent]').fill('1200');
  await pe.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(/\/properties\/LIS-03$/);
  await expect(page.locator('.dl').first()).toContainText('Inês Carvalho · +351 912 345 678');
  await page.goto('/tenants');
  await page.getByRole('button', { name: 'Show', exact: true }).click();
  await page.locator('.pop:popover-open').getByRole('option', { name: /^Renting now/ }).click();
  await expect(page.locator('.tnrow', { hasText: 'Inês Carvalho' }).locator('.tag')).toHaveText('LIS-03');

  // On a phone, search and who to show share one row
  await page.setViewportSize({ width: 390, height: 844 });
  const box = async (l: import('@playwright/test').Locator) => (await l.boundingBox())!;
  const find = await box(page.getByRole('searchbox')), show = await box(page.getByRole('button', { name: 'Show', exact: true }));
  expect(Math.abs(find.y - show.y)).toBeLessThan(4);
  expect(show.x + show.width).toBeLessThanOrEqual(390 - 12);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('a transaction can be changed after it is recorded', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties/POR-02');
  await ready(page);
  await page.getByRole('tab', { name: 'Money' }).click();
  const row = page.locator('tbody tr').first();
  await row.getByRole('button', { name: 'Edit transaction' }).click();
  const dlg = page.locator('#dlg');
  await dlg.locator('[name=amt]').fill('4321');
  await dlg.locator('[name=note]').fill('Corrected');
  await dlg.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('#toast')).toHaveText('Transaction saved');
  await expect(page.locator('tbody tr', { hasText: 'Corrected' })).toContainText('€4,321');
});

test('a holiday stay keeps where it was booked and a link to the reservation', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties/ALG-02/edit');
  const pe = page.locator('form.pedit');
  await pe.locator('[name=guest]').fill('Claire Martin');
  await pe.getByRole('button', { name: 'Booked on' }).click();
  await page.locator('.pop:popover-open .opt', { hasText: 'Booking.com' }).click();
  for (const [name, n] of [['Check-in', 40], ['Check-out', 45]] as const) {
    await pe.getByRole('button', { name, exact: true }).click();
    await expect(page.locator(`.pop:popover-open[aria-label="${name}"] :focus`)).toBeVisible();
    for (let i = 0; i < n; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
  }
  await pe.locator('[name=link]').fill('javascript:alert(1)');
  await pe.getByRole('button', { name: 'Save changes' }).click();
  await expect(pe.locator('.err')).toHaveText('The link must start with https://');
  await pe.locator('[name=link]').fill('https://admin.booking.com/reservation/4417');
  await pe.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(/\/properties\/ALG-02$/);
  await page.getByRole('tab', { name: /^Stays/ }).click();
  const row = page.locator('tbody tr', { hasText: 'Claire Martin' });
  await expect(row.getByRole('link', { name: 'Booking.com' })).toHaveAttribute('href', 'https://admin.booking.com/reservation/4417');
});

test('a tenant\'s nationality comes from the list or is typed in, and the birth date is picked by year', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/tenants');
  await ready(page);
  await page.getByRole('button', { name: 'Add tenant' }).first().click();
  const dlg = page.locator('.tnpanel');
  await dlg.locator('[name=first]').fill('Salma');
  await dlg.locator('[name=last]').fill('Bennani');
  await dlg.getByRole('button', { name: 'Nationality', exact: true }).click();
  const list = page.locator('.ssel:popover-open');
  await list.getByRole('searchbox').fill('moroc');
  await list.getByRole('option', { name: 'Moroccan' }).click();
  await expect(dlg.getByRole('button', { name: 'Nationality', exact: true })).toHaveText('Moroccan');
  // Decades back in two picks, then the day
  await dlg.getByRole('button', { name: 'Date of birth', exact: true }).click();
  const cal = page.locator('.pop:popover-open[aria-label="Date of birth"]');
  await cal.getByRole('button', { name: 'Year', exact: true }).click();
  await page.locator('.pop:popover-open[aria-label=Year]').getByRole('option', { name: '1990' }).click();
  await cal.getByRole('button', { name: 'Month', exact: true }).click();
  await page.locator('.pop:popover-open[aria-label=Month]').getByRole('option', { name: 'April' }).click();
  await cal.getByRole('button', { name: '12 Apr 1990' }).click();
  await expect(dlg.getByRole('button', { name: 'Date of birth', exact: true })).toHaveText('12 Apr 1990');
  await dlg.getByRole('button', { name: 'Add tenant' }).click();
  await expect(page.locator('#toast')).toHaveText('Salma Bennani added');
  const salma = (await db.collection('tenants').where('first', '==', 'Salma').get()).docs[0].data();
  expect(salma).toMatchObject({ nationality: 'Moroccan', born: '1990-04-12' });

  // One not in the list is added by typing it, and offered from then on
  await page.getByRole('button', { name: 'Add tenant' }).first().click();
  await dlg.locator('[name=first]').fill('Aru');
  await dlg.getByRole('button', { name: 'Nationality', exact: true }).click();
  await list.getByRole('searchbox').fill('Kazakhstani');
  await list.getByRole('button', { name: 'Add “Kazakhstani”' }).click();
  await dlg.getByRole('button', { name: 'Add tenant' }).click();
  await expect(page.locator('#toast')).toHaveText('Aru added');
  await page.getByRole('button', { name: 'Add tenant' }).first().click();
  await dlg.getByRole('button', { name: 'Nationality', exact: true }).click();
  await list.getByRole('searchbox').fill('kazakhstani');
  await expect(list.getByRole('option', { name: 'Kazakhstani' })).toBeVisible();
  await expect(list.getByRole('button', { name: /^Add/ })).toHaveCount(0);
});

test('on a wide screen a tenant opens beside the list, asks before leaving unsaved changes, and is deleted from there', async ({ page }) => {
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/tenants');
  await ready(page);
  const panel = page.locator('.tnpanel'), ask = page.locator('#dlg');
  for (const [first, last] of [['Rita', 'Sousa'], ['Tomás', 'Neves']]) {
    await page.getByRole('button', { name: 'Add tenant' }).first().click();
    await panel.locator('[name=first]').fill(first);
    await panel.locator('[name=last]').fill(last);
    await panel.getByRole('button', { name: 'Add tenant' }).click();
    await expect(page.locator('#toast')).toHaveText(`${first} ${last} added`);
  }
  await expect(ask).toBeHidden();
  await page.getByRole('button', { name: 'Edit Rita Sousa' }).click();
  await expect(panel.locator('[name=first]')).toHaveValue('Rita');
  await expect(page.locator('.tnrow[aria-current=true]')).toContainText('Rita Sousa');
  // The form uses the page's width: first name to date of birth on one row
  const top = async (l: import('@playwright/test').Locator) => (await l.boundingBox())!.y;
  expect(await top(panel.getByRole('button', { name: 'Date of birth', exact: true }))).toBe(await top(panel.locator('[name=first]')));
  await panel.locator('[name=phone]').fill('+351 900 000 001');
  await expect(panel).toContainText('Unsaved changes');

  // Another tenant asks first; keep editing stays, discard drops the change
  await page.getByRole('button', { name: 'Edit Tomás Neves' }).click();
  await expect(ask).toContainText('Your changes to Rita Sousa are not saved yet');
  await ask.getByRole('button', { name: 'Keep editing' }).click();
  await expect(panel.locator('[name=phone]')).toHaveValue('+351 900 000 001');
  await page.getByRole('button', { name: 'Edit Tomás Neves' }).click();
  await ask.getByRole('button', { name: 'Discard' }).click();
  await expect(panel.locator('[name=first]')).toHaveValue('Tomás');
  const rita = async () => (await db.collection('tenants').where('first', '==', 'Rita').get()).docs[0]?.data();
  expect((await rita())?.phone).toBeUndefined();

  // Closing asks too; saving there saves, then closes
  await panel.locator('[name=phone]').fill('+351 900 000 002');
  await panel.getByRole('button', { name: 'Close' }).click();
  await ask.getByRole('button', { name: 'Save changes' }).click();
  await expect(panel).toBeHidden();
  await expect(page.locator('.tnrow', { hasText: 'Tomás Neves' })).toContainText('+351 900 000 002');

  // Delete is in the panel; no bin on the rows
  await expect(page.locator('.tnrow').getByRole('button', { name: /^Delete/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit Rita Sousa' }).click();
  await panel.getByRole('button', { name: 'Delete', exact: true }).click();
  await ask.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.locator('#toast')).toHaveText('Rita Sousa deleted');
  await expect(panel).toBeHidden();
  await expect(page.locator('.tnlist')).not.toContainText('Rita Sousa');
  expect(await rita()).toBeUndefined();
});

test('a property gets a picture, shown on its page and in the list, and loses it again', async ({ page }) => {
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAEUlEQVR4nGM4URGAFTEMpAQAEWBLAVKLM+cAAAAASUVORK5CYII=', 'base64'); // 8×6, decodable
  const id = (await db.collection('properties').where('code', '==', 'LIS-01').get()).docs[0].id;
  await signIn(page, 'owner@example.com');
  await ready(page);
  await page.goto('/properties/LIS-01/edit');
  await ready(page);
  await page.locator('.pic input[type=file]').setInputFiles({ name: 'flat.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('.pic-img img')).toBeVisible();
  await page.locator('form.pedit').getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(/\/properties\/LIS-01$/);
  await expect(page.locator('.phero .facade img.photo')).toHaveAttribute('src', /^blob:/);
  const first = (await db.doc(`properties/${id}`).get()).get('photo') as string;
  expect(first).toMatch(new RegExp(`^props/${id}/\\d+\\.jpg$`));

  // Changed straight from the property page
  await page.locator('.photo-btn input[type=file]').setInputFiles({ name: 'flat2.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('#toast')).toHaveText('Picture saved');
  await expect.poll(async () => (await db.doc(`properties/${id}`).get()).get('photo')).not.toBe(first);

  await page.goto('/properties');
  await ready(page);
  await expect(page.locator('.pcard', { hasText: 'LIS-01' }).locator('img.photo')).toBeVisible();

  await page.goto('/properties/LIS-01/edit');
  await ready(page);
  await page.locator('.pic').getByRole('button', { name: 'Remove' }).click();
  await page.locator('form.pedit').getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL(/\/properties\/LIS-01$/);
  await expect(page.locator('.phero .facade > svg')).toBeVisible();
  expect((await db.doc(`properties/${id}`).get()).get('photo')).toBeUndefined();
});
