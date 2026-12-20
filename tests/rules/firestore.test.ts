import { afterAll, beforeAll, describe, it } from 'vitest';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where, type Firestore } from 'firebase/firestore';
import { setup, type RulesTestEnvironment } from './env';

let env: RulesTestEnvironment, u: Firestore, o: Firestore;
beforeAll(async () => {
  env = await setup();
  u = env.authenticatedContext('u').firestore() as unknown as Firestore;
  o = env.authenticatedContext('o').firestore() as unknown as Firestore;
});
afterAll(() => env.cleanup());

const tx = (pf: string, propId: string, by = 'u') => ({ pf, propId, date: '2026-12-01', type: 'out', cat: 'Repairs', amount: 12000, note: '', lastBy: by });

describe('a Hidden portfolio stays hidden', () => {
  it('blocks its properties', () => assertFails(getDoc(doc(u, 'properties/ALG-01'))));
  it('blocks its document records', () => assertFails(getDoc(doc(u, 'documents/dAlg'))));
  it('blocks a query for its documents', () => assertFails(getDocs(query(collection(u, 'documents'), where('pf', '==', 'alg')))));
  it('blocks its transactions', () => assertFails(getDoc(doc(u, 'transactions/tAlg'))));
  it('blocks its activity', () => assertFails(getDoc(doc(u, 'activity/aAlg'))));
  it('blocks the portfolio itself', () => assertFails(getDoc(doc(u, 'portfolios/alg'))));
  it('still allows a query over visible portfolios', () => assertSucceeds(getDocs(query(collection(u, 'documents'), where('pf', 'in', ['lis', 'por'])))));
});

describe('View, Edit and Full', () => {
  it('lets View read', () => assertSucceeds(getDoc(doc(u, 'properties/POR-01'))));
  it('stops View adding money', () => assertFails(setDoc(doc(u, 'transactions/t1'), tx('por', 'POR-01'))));
  it('lets Edit add money', () => assertSucceeds(setDoc(doc(u, 'transactions/t2'), tx('lis', 'LIS-01'))));
  it('refuses moving a record to another portfolio', () => assertFails(updateDoc(doc(u, 'transactions/t2'), { pf: 'alg', lastBy: 'u' })));
  it('refuses a transaction filed under a property of another portfolio', () => assertFails(setDoc(doc(u, 'transactions/t3'), tx('lis', 'ALG-01'))));
  it('refuses writing as someone else', () => assertFails(setDoc(doc(u, 'transactions/t4'), tx('lis', 'LIS-01', 'o'))));
  it('refuses a non-positive or fractional amount', async () => {
    await assertFails(setDoc(doc(u, 'transactions/t5'), { ...tx('lis', 'LIS-01'), amount: 0 }));
    await assertFails(setDoc(doc(u, 'transactions/t6'), { ...tx('lis', 'LIS-01'), amount: 1.5 }));
  });
  it('lets Edit change a record without moving it', () => assertSucceeds(updateDoc(doc(u, 'transactions/t2'), { note: 'Boiler', lastBy: 'u' })));
  it('lets Edit add a property under a generated id, and refuses changing its code', async () => {
    const p = { pf: 'lis', code: 'LIS-09', name: 'Rua Nova 1', city: 'Lisboa', stage: 'ready', letting: 'none', price: 100, value: 100, loan: 0, loanPay: 0, lastBy: 'u' };
    await assertSucceeds(setDoc(doc(u, 'properties/autoId123'), p));
    await assertFails(updateDoc(doc(u, 'properties/autoId123'), { code: 'LIS-10', lastBy: 'u' }));
  });
  it('accepts a property with only a name, an address and its own currency, and refuses a bad currency', async () => {
    const p = { pf: 'lis', code: 'LIS-11', name: 'Riad Zitoun', address: 'Derb Sidi Bouloukat 12', currency: 'MAD', stage: 'ready', letting: 'none', price: 0, value: 0, loan: 0, loanPay: 0, lastBy: 'u' };
    await assertSucceeds(setDoc(doc(u, 'properties/autoId124'), p));
    await assertFails(setDoc(doc(u, 'properties/autoId125'), { ...p, code: 'LIS-12', currency: 'EURO' }));
    // Formatting money with a malformed code throws, which would break every page showing it
    for (const currency of ['eu', 'eur', '€', 3]) await assertFails(setDoc(doc(u, 'properties/autoId125'), { ...p, code: 'LIS-12', currency }));
  });
  it('keeps a property\'s picture in its own folder, so replacing it can never delete another file', async () => {
    const p = { pf: 'lis', code: 'LIS-14', name: 'Rua Velha 2', stage: 'ready', letting: 'none', price: 0, value: 0, loan: 0, loanPay: 0, lastBy: 'u' };
    await assertSucceeds(setDoc(doc(u, 'properties/autoId140'), { ...p, photo: 'props/autoId140/1734567890123.jpg' }));
    for (const photo of ['docs/ALG-01/deed.pdf', 'props/autoId999/1.jpg', 'props/autoId140/../x.jpg', 'props/autoId140/1.png'])
      await assertFails(updateDoc(doc(u, 'properties/autoId140'), { photo, lastBy: 'u' }));
  });
  it('lets Full delete', () => assertSucceeds(deleteDoc(doc(u, 'transactions/t2'))));
  it('refuses a document record that points at another portfolio\'s file', () =>
    assertFails(setDoc(doc(u, 'documents/dX'), { pf: 'lis', propId: 'LIS-01', name: 'x.pdf', cat: 'Other', date: '2026-12-01', path: 'docs/alg/ALG-01/dAlg', lastBy: 'u' })));
  it('accepts a document record at its own path', () =>
    assertSucceeds(setDoc(doc(u, 'documents/dY'), { pf: 'lis', propId: 'LIS-01', name: 'y.pdf', cat: 'Other', date: '2026-12-01', path: 'docs/lis/LIS-01/dY', size: 10, contentType: 'application/pdf', lastBy: 'u' })));
});

describe('transaction categories', () => {
  const cat = { name: 'Gardening', type: 'out', lastBy: 'o' };
  it('anyone signed in reads them; only an admin adds one', async () => {
    await assertSucceeds(getDocs(collection(u, 'categories')));
    await assertFails(setDoc(doc(u, 'categories/c1'), { ...cat, lastBy: 'u' }));
    await assertSucceeds(setDoc(doc(o, 'categories/c1'), cat));
    await assertFails(setDoc(doc(o, 'categories/c2'), { ...cat, type: 'both' }));
    await assertFails(setDoc(doc(o, 'categories/c3'), { ...cat, name: '' }));
  });
  it('renaming or removing goes through the function, never straight from the app', async () => {
    await assertFails(updateDoc(doc(o, 'categories/c1'), { name: 'Garden' }));
    await assertFails(deleteDoc(doc(o, 'categories/c1')));
  });
});

describe('tenants and stays', () => {
  const tenant = (pf: string) => ({ pf, first: 'Marta', last: 'Ribeiro', phone: '+351 912 000 000', idNo: 'AB123456', born: '1990-04-12', lastBy: 'u' });
  it('lets Edit add a tenant to its portfolio, and View only read', async () => {
    await assertSucceeds(setDoc(doc(u, 'tenants/tn1'), tenant('lis')));
    await assertFails(setDoc(doc(u, 'tenants/tn2'), tenant('por')));
  });
  it('hides a Hidden portfolio\'s tenants', () => assertFails(getDocs(query(collection(u, 'tenants'), where('pf', '==', 'alg')))));
  it('refuses a tenant without a first name or with a bad date of birth', async () => {
    await assertFails(setDoc(doc(u, 'tenants/tn3'), { ...tenant('lis'), first: '' }));
    await assertFails(setDoc(doc(u, 'tenants/tn4'), { ...tenant('lis'), born: '12/04/1990' }));
  });
  it('lets a property name its tenant and loan details', () =>
    assertSucceeds(setDoc(doc(u, 'properties/autoId130'), { pf: 'lis', code: 'LIS-13', name: 'Flat', stage: 'ready', letting: 'longterm', price: 0, value: 0, loan: 50000, loanPay: 500, borrowed: 80000, lender: 'CGD', loanStart: '2024-01-05', loanEnd: '2044-01-05', tenantId: 'tn1', tenant: 'Marta Ribeiro', leaseStart: '2026-03-01', cleaningFee: 2500, lastBy: 'u' })));
  it('accepts a stay with where it was booked and a web link, and refuses a script link', async () => {
    const b = { pf: 'lis', propId: 'LIS-01', checkIn: '2026-12-20', nights: 7, guest: 'Claire Martin', payout: 0, site: 'Airbnb', lastBy: 'u' };
    await assertSucceeds(setDoc(doc(u, 'bookings/bk1'), { ...b, link: 'https://www.airbnb.com/hosting/reservations/details/HM4K2X9QPA' }));
    await assertFails(setDoc(doc(u, 'bookings/bk2'), { ...b, link: 'javascript:alert(1)' }));
  });
});

describe('server-only records', () => {
  it('refuses writing access', () => assertFails(setDoc(doc(u, 'access/u'), { levels: { alg: 3 }, admin: true })));
  it('refuses writing activity', () => assertFails(setDoc(doc(u, 'activity/x'), { pf: 'lis', text: 'x' })));
  it('refuses writing rates', () => assertFails(setDoc(doc(o, 'config/fx'), { rates: {} })));
  it('lets a person read only their own access', async () => {
    await assertSucceeds(getDoc(doc(u, 'access/u')));
    await assertFails(getDoc(doc(u, 'access/o')));
  });
  it('shows people activity to admins only', async () => {
    await assertFails(getDoc(doc(u, 'activity/aPeople')));
    await assertSucceeds(getDoc(doc(o, 'activity/aPeople')));
  });
});

describe('people, roles and portfolios', () => {
  it('refuses changing roles or removing people from the app; a Function does it in a transaction', async () => {
    await assertFails(updateDoc(doc(o, 'members/u'), { roles: ['pm', 'owner'] }));
    await assertFails(updateDoc(doc(o, 'members/o'), { roles: [] }));
    await assertFails(deleteDoc(doc(o, 'members/u')));
  });
  it('refuses changing the Owner role', () => assertFails(updateDoc(doc(o, 'roles/owner'), { 'levels.lis': 1 })));
  it('lets a person edit their own profile but not their roles', async () => {
    await assertSucceeds(updateDoc(doc(u, 'members/u'), { name: 'Rui A.', displayCurrency: 'USD' }));
    await assertFails(updateDoc(doc(u, 'members/u'), { roles: ['owner'] }));
    // After choosing their own password a person clears the flag; nobody sets it on themselves.
    await assertSucceeds(updateDoc(doc(u, 'members/u'), { mustChangePassword: false }));
    await assertFails(updateDoc(doc(u, 'members/u'), { mustChangePassword: true }));
    // Settings that follow the person across devices.
    await assertSucceeds(updateDoc(doc(u, 'members/u'), { theme: 'dark', lang: 'fr' }));
    await assertFails(updateDoc(doc(u, 'members/u'), { theme: 'pink' }));
    await assertFails(updateDoc(doc(u, 'members/u'), { lang: 'de' }));
  });
  it('stops non-admins managing roles or invites', async () => {
    await assertFails(updateDoc(doc(u, 'roles/pm'), { 'levels.alg': 3 }));
    await assertFails(setDoc(doc(u, 'invites/x@example.com'), { roles: ['owner'] }));
  });
  it('lets an admin invite and change a role', async () => {
    await assertSucceeds(setDoc(doc(o, 'invites/x@example.com'), { roles: ['pm'], invitedBy: 'o' }));
    await assertSucceeds(updateDoc(doc(o, 'roles/pm'), { 'levels.alg': 2 }));
  });
  it('refuses changing a currency once the portfolio has transactions', async () => {
    await assertFails(updateDoc(doc(o, 'portfolios/lis'), { currency: 'USD' }));
  });
  it('refuses changing a currency once the portfolio has properties, whose amounts are in it', async () => {
    await assertFails(updateDoc(doc(o, 'portfolios/alg'), { currency: 'USD' }));
    await assertSucceeds(setDoc(doc(o, 'portfolios/empty'), { name: 'Empty', currency: 'EUR', hasTx: false, propCount: 0, lastBy: 'o' }));
    await assertSucceeds(updateDoc(doc(o, 'portfolios/empty'), { currency: 'USD' }));
  });
  it('only admins manage property types', async () => {
    await assertSucceeds(setDoc(doc(o, 'types/flat'), { name: 'Flat', order: 9 }));
    await assertSucceeds(updateDoc(doc(o, 'types/flat'), { name: 'Flats' }));
    await assertFails(setDoc(doc(o, 'types/long'), { name: 'x'.repeat(41), order: 10 }));
    await assertFails(setDoc(doc(u, 'types/mine'), { name: 'Mine', order: 11 }));
    await assertSucceeds(getDoc(doc(u, 'types/flat')));
    await assertSucceeds(deleteDoc(doc(o, 'types/flat')));
  });
  it("refuses a property type longer than 40 characters", () =>
    assertFails(updateDoc(doc(u, 'properties/LIS-01'), { type: 'x'.repeat(41), lastBy: 'u' })));
  it('refuses an invalid currency code', () => assertFails(updateDoc(doc(o, 'portfolios/alg'), { currency: 'dollars' })));
  it('refuses deleting a portfolio that has properties', () => assertFails(deleteDoc(doc(o, 'portfolios/por'))));
  it('refuses setting counters from the app', () => assertFails(updateDoc(doc(o, 'portfolios/alg'), { hasTx: false, propCount: 0 })));
});

it('a person manages only their own devices', async () => {
  await assertSucceeds(setDoc(doc(u, 'members/u/devices/d1'), { token: 'tok', label: 'Mac', createdAt: 1 }));
  await assertSucceeds(getDoc(doc(u, 'members/u/devices/d1')));
  await assertFails(setDoc(doc(u, 'members/u/devices/d2'), { token: 'x'.repeat(5000), label: 'Mac', createdAt: 1 }));
  await assertSucceeds(deleteDoc(doc(u, 'members/u/devices/d1')));
  await assertFails(getDoc(doc(u, 'members/o/devices/x')));
  await assertFails(setDoc(doc(u, 'members/o/devices/x'), { token: 'tok', label: 'Mac', createdAt: 1 }));
});

describe('an archived portfolio', () => {
  const archive = (on: boolean) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'portfolios/por'), { archived: on }, { merge: true }));
  beforeAll(() => archive(true));
  afterAll(() => archive(false));
  it('refuses new money, edits and deletions', async () => {
    await assertFails(setDoc(doc(o, 'transactions/tArch'), tx('por', 'POR-01', 'o')));
    await assertFails(updateDoc(doc(o, 'properties/POR-01'), { name: 'Renamed', lastBy: 'o' }));
    await assertFails(setDoc(doc(o, 'properties/POR-09'), { pf: 'por', code: 'POR-09', name: 'x', city: 'x', stage: 'ready', letting: 'none', price: 1, value: 1, loan: 0, loanPay: 0, lastBy: 'o' }));
  });
  it('can still be read', () => assertSucceeds(getDoc(doc(o, 'properties/POR-01'))));
  it('can be restored by an admin, and only by an admin', async () => {
    await assertFails(updateDoc(doc(u, 'portfolios/por'), { archived: false }));
    await assertSucceeds(updateDoc(doc(o, 'portfolios/por'), { archived: false }));
    await assertSucceeds(updateDoc(doc(o, 'portfolios/por'), { archived: true }));
  });
});

describe('every write into an archived portfolio waits for its restore', () => {
  const archive = (on: boolean) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'portfolios/por'), { archived: on }, { merge: true }));
  const put = (path: string, data: object) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), path), data));
  // Refused while archived, accepted once restored: so the refusal is the archive, not a bad payload.
  const waitsForRestore = async (write: () => Promise<unknown>) => {
    await archive(true);
    await assertFails(write());
    await archive(false);
    await assertSucceeds(write());
  };
  it('bookings', () => waitsForRestore(() => setDoc(doc(o, 'bookings/bArch'), { pf: 'por', propId: 'POR-01', checkIn: '2026-12-20', nights: 2, guest: 'Ana', payout: 20000, lastBy: 'o' })));
  it('document records', () => waitsForRestore(() => setDoc(doc(o, 'documents/dArch'), { pf: 'por', propId: 'POR-01', name: 'x.pdf', cat: 'Other', date: '2026-12-01', path: 'docs/por/POR-01/dArch', size: 10, contentType: 'application/pdf', lastBy: 'o' })));
  it('valuations', () => waitsForRestore(() => setDoc(doc(o, 'properties/POR-01/valuations/vArch'), { value: 100, date: '2026-12-01', lastBy: 'o' })));
  it('deleting a transaction', async () => {
    await put('transactions/tDel', tx('por', 'POR-01', 'o'));
    await waitsForRestore(() => deleteDoc(doc(o, 'transactions/tDel')));
  });
  it('deleting a valuation', async () => {
    await put('properties/POR-01/valuations/vDel', { value: 100, date: '2026-12-01', lastBy: 'o' });
    await waitsForRestore(() => deleteDoc(doc(o, 'properties/POR-01/valuations/vDel')));
  });
  it('renaming the portfolio', () => waitsForRestore(() => updateDoc(doc(o, 'portfolios/por'), { name: 'Porto rentals', lastBy: 'o' })));
});
