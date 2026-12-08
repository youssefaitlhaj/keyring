// Loads the prototype's sample data into the running emulators: `npm run emulators`, then `npm run seed`.
// Admin SDK, so rules don't apply. Records carry lastBy 'seed' so the activity log ignores them.
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp, type WriteBatch } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

const PROJECT = 'demo-keyring', TODAY = '2026-12-07', PASSWORD = 'keyring-dev-1', by = 'seed';
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= '127.0.0.1:9199';
if (!getApps().length) initializeApp({ projectId: PROJECT, storageBucket: `${PROJECT}.appspot.com` });
const db = getFirestore(), auth = getAuth(), bucket = getStorage().bucket();

let s = 11;
const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const c = (eur: number) => Math.round(eur * 100);
const pad = (n: number) => String(n).padStart(2, '0');
const MONTHS = Array.from({ length: 12 }, (_, i) => `2026-${pad(i + 1)}`);

const PORTFOLIOS = [
  { id: 'lis', name: 'Lisbon long-term', currency: 'EUR' }, { id: 'alg', name: 'Algarve holiday lets', currency: 'EUR' },
  { id: 'por', name: 'Porto', currency: 'EUR' }, { id: 'mar', name: 'Marrakech', currency: 'MAD' },
];
type P = Record<string, unknown> & { code: string; pf: string; stage: string; letting: string; from?: string; occ?: number[]; overdue?: boolean };
const base = { loan: 0, loanPay: 0, rate: 0, fixed: {} };
const PROPS: P[] = [
  { ...base, code: 'LIS-01', pf: 'lis', name: 'Rua da Graça 42, 2º Esq', city: 'Lisboa', zip: '1170-165', stage: 'ready', letting: 'longterm', rent: c(1350), rentDay: 3, tenant: 'Marta Ribeiro', leaseEnd: '2027-02-28', deposit: c(2700), price: c(285000), value: c(352000), loan: c(168400), rate: 3.1, loanPay: c(742), fixed: { 'Condo fees': c(85), Insurance: c(28), 'Property tax': c(46) }, area: 78, rooms: '2 bedrooms' },
  { ...base, code: 'LIS-02', pf: 'lis', name: 'Av. Almirante Reis 118, 4º Dto', city: 'Lisboa', zip: '1150-021', stage: 'ready', letting: 'longterm', rent: c(1100), rentDay: 3, tenant: 'João and Ana Pires', leaseEnd: '2028-06-30', deposit: c(2200), price: c(248000), value: c(271000), loan: c(181900), rate: 3.6, loanPay: c(861), fixed: { 'Condo fees': c(60), Insurance: c(24), 'Property tax': c(38) }, area: 64, rooms: '2 bedrooms', overdue: true },
  { ...base, code: 'LIS-03', pf: 'lis', name: 'Rua de São Bento 210, 1º', city: 'Lisboa', zip: '1200-821', stage: 'ready', letting: 'none', rent: c(980), rentDay: 3, vacantSince: '2026-11-01', price: c(162000), value: c(238000), fixed: { 'Condo fees': c(55), Insurance: c(21), 'Property tax': c(31) }, area: 52, rooms: '1 bedroom' },
  { ...base, code: 'ALG-01', pf: 'alg', name: 'Casa Azul, Rua do Sol 7', city: 'Lagos', zip: '8600-512', stage: 'ready', letting: 'holiday', adr: c(142), occ: [.22, .28, .41, .58, .69, .86, .97, .98, .83, .57, .31, .34], price: c(395000), value: c(428000), loan: c(276500), rate: 3.9, loanPay: c(1468), fixed: { Insurance: c(46), 'Property tax': c(62) }, area: 110, rooms: '3 bedrooms' },
  { ...base, code: 'ALG-02', pf: 'alg', name: 'Marina Residence 3B', city: 'Portimão', zip: '8500-843', stage: 'ready', letting: 'holiday', adr: c(96), occ: [.14, .18, .3, .45, .6, .78, .93, .95, .7, .42, .14, .2], price: c(219000), value: c(226000), loan: c(171200), rate: 4.2, loanPay: c(1012), fixed: { 'Condo fees': c(95), Insurance: c(31), 'Property tax': c(35) }, area: 58, rooms: '1 bedroom' },
  { ...base, code: 'POR-01', pf: 'por', name: 'Rua das Flores 55', city: 'Porto', zip: '4050-265', stage: 'reno', letting: 'longterm', from: '2026-04', worksBudget: c(60000), price: c(310000), value: c(310000), fixed: { Insurance: c(38), 'Property tax': c(52) }, area: 140, rooms: 'Building, 3 units' },
  { ...base, code: 'POR-02', pf: 'por', name: 'Rua de Cedofeita 301, 3º', city: 'Porto', zip: '4050-181', stage: 'ready', letting: 'longterm', rent: c(920), rentDay: 3, tenant: 'Diogo Matos', leaseEnd: '2027-01-31', deposit: c(1840), price: c(176000), value: c(214000), loan: c(98700), rate: 2.8, loanPay: c(512), fixed: { 'Condo fees': c(40), Insurance: c(22), 'Property tax': c(29) }, area: 61, rooms: '1 bedroom' },
  { ...base, code: 'POR-03', pf: 'por', name: 'Bonjardim Residences, 4º B', city: 'Porto', zip: '4000-124', stage: 'plan', letting: 'longterm', developer: 'Norte Living Lda', signedAt: '2025-06-16', delivery: '2027-06-30', price: c(295000), value: c(318000), area: 84, rooms: '2 bedrooms',
    sched: [{ due: '2025-06-16', label: 'Promissory contract, 10%', amount: c(29500), paidAt: '2025-06-16' }, { due: '2026-01-15', label: 'Structure complete, 20%', amount: c(59000), paidAt: '2026-01-14' }, { due: '2026-09-30', label: 'Roof and facade, 20%', amount: c(59000), paidAt: '2026-09-29' }, { due: '2027-06-30', label: 'Deed on delivery, 50%', amount: c(147500), paidAt: null }] },
  { ...base, code: 'ALG-03', pf: 'alg', name: 'Lagos Bay Villas, lot 12', city: 'Lagos', zip: '8600-302', stage: 'plan', letting: 'holiday', developer: 'Baía Construções SA', signedAt: '2026-03-02', delivery: '2027-10-31', price: c(420000), value: c(436000), area: 126, rooms: '3 bedrooms, pool',
    sched: [{ due: '2026-03-02', label: 'Promissory contract, 20%', amount: c(84000), paidAt: '2026-03-02' }, { due: '2026-12-20', label: 'Structure complete, 15%', amount: c(63000), paidAt: null }, { due: '2027-05-31', label: 'Finishes, 15%', amount: c(63000), paidAt: null }, { due: '2027-10-31', label: 'Deed on delivery, 50%', amount: c(210000), paidAt: null }] },
  { ...base, code: 'MAR-01', pf: 'mar', name: 'Riad Dar Zitoun, Derb Sidi Bouloukat', city: 'Marrakech', zip: '40000', stage: 'ready', letting: 'longterm', rent: c(9000), rentDay: 5, tenant: 'Youssef Benali', leaseEnd: '2027-08-31', deposit: c(18000), price: c(2100000), value: c(2400000), fixed: { Insurance: c(250), 'Property tax': c(400) }, area: 160, rooms: '4 bedrooms, patio' },
];

type Tx = { pf: string; propId: string; date: string; type: 'in' | 'out'; cat: string; amount: number; note: string };
const txs: Tx[] = [], bookings: Record<string, unknown>[] = [];
const add = (p: P, date: string, type: 'in' | 'out', cat: string, eur: number, note = '') => { if (date <= TODAY) txs.push({ pf: p.pf, propId: p.code, date, type, cat, amount: c(eur), note }); };
const GUESTS = ['M. Laurent', 'S. Novak', 'The Brennans', 'A. Rossi', 'K. Yamada', 'L. Schmidt', 'J. Okafor', 'E. Lindqvist', 'R. Duarte', 'C. Moreau', 'H. Kim', 'P. Walsh'];
MONTHS.forEach((m, i) => {
  for (const p of PROPS) {
    if (p.stage === 'plan' || (p.from && m < p.from)) continue;
    const d = (n: number) => `${m}-${pad(n)}`, rent = (p.rent as number) / 100, cur = p.pf === 'mar' ? 10 : 1;
    if (p.loanPay) add(p, d(8), 'out', 'Loan payment', (p.loanPay as number) / 100, 'Monthly instalment');
    for (const [k, v] of Object.entries(p.fixed as Record<string, number>)) add(p, d(k === 'Condo fees' ? 5 : k === 'Insurance' ? 12 : 20), 'out', k, v / 100);
    const isLet = (p.stage === 'ready' && p.letting === 'longterm') || (p.letting === 'none' && m < String(p.vacantSince).slice(0, 7));
    if (isLet && !(p.overdue && m === '2026-12')) {
      add(p, d((p.rentDay as number) ?? 3), 'in', 'Rent', rent, p.tenant ? `From ${p.tenant}` : 'From previous tenant');
      if (p.pf === 'lis') add(p, d(6), 'out', 'Management', rent * 0.08, 'Almeida Gestão, 8% of rent');
    }
    if (p.letting === 'holiday' && p.stage === 'ready') {
      // Stays that fill the month's occupancy; each stay's payout is income on check-out.
      const adr = (p.adr as number) / 100, target = Math.round(30 * p.occ![i]);
      let day = 1 + Math.floor(rnd() * 3), nights = 0, stays = 0;
      while (nights < target && day <= 28) {
        const n = Math.min(target - nights, 2 + Math.floor(rnd() * 5), 29 - day);
        const checkIn = d(day), payout = n * adr;
        if (checkIn <= TODAY) {
          bookings.push({ pf: p.pf, propId: p.code, checkIn, nights: n, guest: pick(GUESTS), payout: c(payout), lastBy: by });
          add(p, d(Math.min(28, day + n)), 'in', 'Booking payouts', payout, `${n} nights`);
        }
        nights += n; stays++; day += n + Math.floor(rnd() * 2);
      }
      add(p, d(15), 'out', 'Platform fees', nights * adr * 0.03, 'Host service fee 3%');
      add(p, d(28), 'out', 'Cleaning', stays * 45, `${stays} turnovers`);
      add(p, d(18), 'out', 'Utilities', 70 + rnd() * 90, 'Electricity, water, internet');
    }
    if (p.stage === 'reno' && m >= '2026-05') add(p, d(25), 'out', 'Renovation', 3500 + rnd() * 4500, pick(['Structural works', 'Electrical rewiring', 'Plumbing', 'Window frames', 'Kitchen units', 'Plaster and paint']));
    if (p.stage !== 'reno' && rnd() < 0.22) add(p, d(10 + Math.floor(rnd() * 15)), 'out', 'Repairs', (80 + rnd() * 480) * cur, pick(['Boiler service', 'Leaking tap', 'Washing machine repair', 'Door lock replaced', 'Repainting hallway', 'Electrician call-out']));
  }
});
// Upcoming stays into the new year, for the calendar.
for (const code of ['ALG-01', 'ALG-02']) {
  const p = PROPS.find(x => x.code === code)!;
  for (let t = Date.UTC(2026, 11, 9); t < Date.UTC(2027, 2, 31); t += (3 + Math.floor(rnd() * 9)) * 864e5) {
    const n = 2 + Math.floor(rnd() * 5), checkIn = new Date(t).toISOString().slice(0, 10);
    bookings.push({ pf: p.pf, propId: code, checkIn, nights: n, guest: pick(GUESTS), payout: n * (p.adr as number), lastBy: by });
    t += n * 864e5;
  }
}
const P = (code: string) => PROPS.find(p => p.code === code)!;
add(P('POR-03'), '2026-01-20', 'out', 'Legal and accounting', 1850, 'Lawyer, contract review');
add(P('POR-03'), '2026-10-02', 'out', 'Other expense', 420, 'Bank valuation for the mortgage');
add(P('ALG-03'), '2026-03-04', 'out', 'Legal and accounting', 2400, 'Lawyer, promissory contract');
add(P('ALG-03'), '2026-03-04', 'out', 'Notary and registry', 640, 'Contract registration');
add(P('ALG-03'), '2026-11-14', 'out', 'Furnishing', 3200, 'Kitchen appliances, 40% deposit');

const DOCS: [string, string, string, string, string?][] = [
  ['LIS-01', 'Deed of purchase.pdf', 'Deed', '2019-06-12'], ['LIS-01', 'Lease, Marta Ribeiro 2025.pdf', 'Lease', '2025-02-20', '2027-02-28'], ['LIS-01', 'Home insurance 2026.pdf', 'Insurance', '2026-03-01', '2027-03-01'], ['LIS-01', 'Energy certificate.pdf', 'Certificate', '2017-01-20', '2027-01-20'],
  ['LIS-02', 'Deed of purchase.pdf', 'Deed', '2021-09-30'], ['LIS-02', 'Lease, Pires 2023.pdf', 'Lease', '2023-07-01', '2028-06-30'], ['LIS-02', 'Home insurance 2026.pdf', 'Insurance', '2026-01-01', '2026-12-31'],
  ['LIS-03', 'Deed of purchase.pdf', 'Deed', '2016-04-18'], ['LIS-03', 'Listing photos November.pdf', 'Photo', '2026-11-21'],
  ['ALG-01', 'Deed of purchase.pdf', 'Deed', '2022-05-10'], ['ALG-01', 'Local lodging licence 128341-AL.pdf', 'Permit', '2022-06-02'], ['ALG-01', 'Insurance with liability cover.pdf', 'Insurance', '2026-01-15', '2027-01-15'], ['ALG-01', 'Cleaning invoice November.pdf', 'Invoice', '2026-12-05'],
  ['ALG-02', 'Deed of purchase.pdf', 'Deed', '2023-03-28'], ['ALG-02', 'Local lodging licence 140022-AL.pdf', 'Permit', '2023-04-15'], ['ALG-02', 'Condominium rules.pdf', 'Other', '2023-03-28'],
  ['POR-01', 'Deed of purchase.pdf', 'Deed', '2026-03-18'], ['POR-01', 'Building permit, Câmara do Porto.pdf', 'Permit', '2026-04-22', '2027-09-30'], ['POR-01', 'Contractor quote, Obras Norte.pdf', 'Invoice', '2026-04-30'], ['POR-01', 'Floor plans as built.pdf', 'Other', '2026-05-02'],
  ['POR-02', 'Deed of purchase.pdf', 'Deed', '2020-10-07'], ['POR-02', 'Lease, Diogo Matos 2024.pdf', 'Lease', '2024-02-01', '2027-01-31'], ['POR-02', 'Home insurance 2026.pdf', 'Insurance', '2026-05-10', '2027-05-10'],
  ['POR-03', 'Promissory contract.pdf', 'Contract', '2025-06-16'], ['POR-03', 'Receipt, roof and facade stage.pdf', 'Invoice', '2026-09-30'],
  ['ALG-03', 'Promissory contract.pdf', 'Contract', '2026-03-02'], ['ALG-03', 'Bank guarantee on deposit.pdf', 'Certificate', '2026-03-02', '2027-10-31'],
  ['MAR-01', 'Title deed (Moulkia).pdf', 'Deed', '2024-04-10'], ['MAR-01', 'Lease, Youssef Benali.pdf', 'Lease', '2025-09-01', '2027-08-31'],
];

/** A one-page PDF that says what the sample document is. */
export function samplePdf(title: string, sub: string) {
  const esc = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '').replace(/[()\\]/g, m => '\\' + m);
  const stream = `BT /F1 20 Tf 72 760 Td (${esc(title)}) Tj 0 -28 Td /F1 12 Tf (${esc(sub)}) Tj 0 -18 Td (Sample document from the Keyring seed data) Tj ET`;
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 4 0 R>>>>/Contents 5 0 R>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>', `<</Length ${stream.length}>>\nstream\n${stream}\nendstream`];
  let out = '%PDF-1.4\n';
  const offs = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

export const USERS = [
  { uid: 'u1', email: 'owner@example.com', name: 'Alex Moreau', roles: ['owner'] },
  { uid: 'u2', email: 'ines.costa@example.com', name: 'Inês Costa', roles: ['coowner'] },
  { uid: 'u3', email: 'rui@example.com', name: 'Rui Almeida', roles: ['pm', 'host'] },
  { uid: 'u4', email: 'helena.duarte@example.com', name: 'Helena Duarte', roles: ['acc'] },
  { uid: 'u5', email: 'tiago@example.com', name: 'Tiago Faria', roles: ['host'] },
];
const ROLES = {
  owner: { name: 'Owner', levels: { lis: 3, alg: 3, por: 3, mar: 3 }, locked: true },
  coowner: { name: 'Co-owner', levels: { lis: 2, alg: 2, por: 1, mar: 2 } },
  pm: { name: 'Property manager', levels: { lis: 2, alg: 0, por: 2, mar: 0 } },
  acc: { name: 'Accountant', levels: { lis: 1, alg: 1, por: 1, mar: 1 } },
  host: { name: 'Holiday host', levels: { lis: 0, alg: 2, por: 0, mar: 0 } },
};

async function commitAll(writes: ((b: WriteBatch) => void)[]) {
  for (let i = 0; i < writes.length; i += 400) {
    const b = db.batch();
    writes.slice(i, i + 400).forEach(w => w(b));
    await b.commit();
  }
}

const hub = (on: boolean) => fetch(`http://127.0.0.1:4400/functions/${on ? 'enable' : 'disable'}BackgroundTriggers`, { method: 'PUT' });
/**
 * Empties Firestore and Auth. Wiping fires delete triggers, which would then change data written after it,
 * so triggers are off meanwhile. Turning them back on reloads every function: wait until one answers again.
 */
export async function wipe() {
  await hub(false);
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
  await hub(true);
  for (let i = 0; i < 60; i++) {
    const r = await fetch(`http://127.0.0.1:5001/${PROJECT}/europe-west1/claimWorkspace`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"data":{}}' }).catch(() => null);
    if (r?.status === 401) return; // loaded: it refuses a caller who isn't signed in
    await new Promise(res => setTimeout(res, 500));
  }
  throw new Error('Functions did not come back after the wipe');
}

export async function seed() {
  await wipe();
  await bucket.deleteFiles({ prefix: 'docs/' }).catch(() => undefined);

  const w: ((b: WriteBatch) => void)[] = [];
  w.push(b => b.set(db.doc('config/app'), { ownerUids: ['u1'] }));
  w.push(b => b.set(db.doc('config/fx'), { base: 'EUR', date: TODAY, rates: { EUR: 1, USD: 1.05, GBP: 0.86, MAD: 10.8, CHF: 0.94 }, source: 'exchangerate-api.com' }));
  for (const [id, r] of Object.entries(ROLES)) w.push(b => b.set(db.doc(`roles/${id}`), { ...r, lastBy: by }));
  for (const p of PORTFOLIOS) w.push(b => b.set(db.doc(`portfolios/${p.id}`), { name: p.name, currency: p.currency, hasTx: false, propCount: 0, createdAt: Timestamp.now(), lastBy: by }));
  for (const u of USERS) w.push(b => b.set(db.doc(`members/${u.uid}`), { name: u.name, email: u.email, phone: '', photoPath: null, roles: u.roles, notif: { week: true, rent: true }, displayCurrency: 'EUR', lastBy: by, status: 'active' }));
  await commitAll(w);
  for (const u of USERS) await auth.createUser({ uid: u.uid, email: u.email, displayName: u.name, password: PASSWORD, emailVerified: true });

  const w2: ((b: WriteBatch) => void)[] = [];
  for (const x of PROPS) {
    const { from: _from, occ: _occ, overdue: _overdue, ...p } = x; // generator hints, not stored
    w2.push(b => b.set(db.doc(`properties/${p.code}`), { ...p, valuedAt: '2026-06-30', lastBy: by }));
  }
  txs.forEach((t, i) => w2.push(b => b.set(db.doc(`transactions/seed-${i}`), { ...t, lastBy: by })));
  bookings.forEach((x, i) => w2.push(b => b.set(db.doc(`bookings/seed-${i}`), x)));
  for (const [i, [code, name, cat, date, expires]] of DOCS.entries()) {
    const p = P(code), id = `seed-doc-${i}`, path = `docs/${p.pf}/${code}/${id}`, pdf = samplePdf(name.replace(/\.pdf$/, ''), `${p.name}, ${code}`);
    await bucket.file(path).save(pdf, { contentType: 'application/pdf' });
    w2.push(b => b.set(db.doc(`documents/${id}`), { pf: p.pf, propId: code, name, cat, date, expires: expires ?? null, size: pdf.length, contentType: 'application/pdf', path, lastBy: by }));
  }
  const log: [string, string, string | null, string | null, string][] = [
    ['2026-12-06T18:42:00Z', 'u3', 'lis', 'LIS-02', 'Noted December rent not received, tenant contacted'],
    ['2026-12-05T09:10:00Z', 'u5', 'alg', 'ALG-01', 'Uploaded Cleaning invoice November.pdf'],
    ['2026-11-28T11:03:00Z', 'u1', 'por', 'POR-01', 'Added renovation expense €6,420'],
    ['2026-11-21T16:50:00Z', 'u3', 'lis', 'LIS-03', 'Listed for rent at €980 a month'],
    ['2026-11-03T10:15:00Z', 'u1', null, null, 'Changed the roles of Tiago Faria'],
  ];
  log.forEach(([at, uid, pf, propId, text], i) => w2.push(b => b.set(db.doc(`activity/seed-${i}`), { at: Timestamp.fromDate(new Date(at)), uid, name: USERS.find(u => u.uid === uid)!.name, pf, propId, text })));
  await commitAll(w2);

  // Functions compute access and counters from these writes; wait for them.
  for (let i = 0; i < 120; i++) {
    const [acc, pfs] = await Promise.all([db.collection('access').get(), db.collection('portfolios').get()]);
    if (acc.size === USERS.length && pfs.docs.every(d => d.get('propCount') === PROPS.filter(p => p.pf === d.id).length)) return { props: PROPS.length, txs: txs.length, bookings: bookings.length, docs: DOCS.length };
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('Functions did not finish: are the functions emulators running?');
}

if (import.meta.url === `file://${process.argv[1]}`) seed().then(r => { console.log('Seeded', r); process.exit(0); }, e => { console.error(e); process.exit(1); });
