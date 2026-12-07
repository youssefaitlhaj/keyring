import type { Property, Tx, Booking, Doc, Role } from './types';
// Prototype sample data in cents; today is 2026-12-07.
export const TODAY = '2026-12-07';
const base = { loan: 0, loanPay: 0, rate: 0 };
export const LIS01: Property = { ...base, id: 'LIS-01', code: 'LIS-01', pf: 'lis', name: 'Rua da Graça 42, 2º Esq', city: 'Lisboa', stage: 'ready', letting: 'longterm', rent: 135000, rentDay: 3, tenant: 'Marta Ribeiro', leaseEnd: '2027-02-28', price: 28500000, value: 35200000, loan: 16840000, loanPay: 74200 };
export const LIS02: Property = { ...base, id: 'LIS-02', code: 'LIS-02', pf: 'lis', name: 'Av. Almirante Reis 118, 4º Dto', city: 'Lisboa', stage: 'ready', letting: 'longterm', rent: 110000, rentDay: 3, tenant: 'João and Ana Pires', leaseEnd: '2028-06-30', price: 24800000, value: 27100000, loan: 18190000, loanPay: 86100 };
export const LIS03: Property = { ...base, id: 'LIS-03', code: 'LIS-03', pf: 'lis', name: 'Rua de São Bento 210, 1º', city: 'Lisboa', stage: 'ready', letting: 'none', rent: 98000, vacantSince: '2026-11-01', price: 16200000, value: 23800000 };
export const ALG01: Property = { ...base, id: 'ALG-01', code: 'ALG-01', pf: 'alg', name: 'Casa Azul, Rua do Sol 7', city: 'Lagos', stage: 'ready', letting: 'holiday', adr: 14200, price: 39500000, value: 42800000, loan: 27650000, loanPay: 146800 };
export const POR01: Property = { ...base, id: 'POR-01', code: 'POR-01', pf: 'por', name: 'Rua das Flores 55', city: 'Porto', stage: 'reno', letting: 'longterm', worksBudget: 6000000, price: 31000000, value: 31000000 };
export const POR03: Property = { ...base, id: 'POR-03', code: 'POR-03', pf: 'por', name: 'Bonjardim Residences, 4º B', city: 'Porto', stage: 'plan', letting: 'longterm', developer: 'Norte Living Lda', delivery: '2027-06-30', price: 29500000, value: 31800000,
  sched: [{ due: '2025-06-16', label: 'Promissory contract, 10%', amount: 2950000, paidAt: '2025-06-16' }, { due: '2026-01-15', label: 'Structure complete, 20%', amount: 5900000, paidAt: '2026-01-14' }, { due: '2026-09-30', label: 'Roof and facade, 20%', amount: 5900000, paidAt: '2026-09-29' }, { due: '2027-06-30', label: 'Deed on delivery, 50%', amount: 14750000, paidAt: null }] };
export const ALG03: Property = { ...base, id: 'ALG-03', code: 'ALG-03', pf: 'alg', name: 'Lagos Bay Villas, lot 12', city: 'Lagos', stage: 'plan', letting: 'holiday', developer: 'Baía Construções SA', delivery: '2027-10-31', price: 42000000, value: 43600000,
  sched: [{ due: '2026-03-02', label: 'Promissory contract, 20%', amount: 8400000, paidAt: '2026-03-02' }, { due: '2026-12-20', label: 'Structure complete, 15%', amount: 6300000, paidAt: null }, { due: '2027-05-31', label: 'Finishes, 15%', amount: 6300000, paidAt: null }, { due: '2027-10-31', label: 'Deed on delivery, 50%', amount: 21000000, paidAt: null }] };
export const PROPS = [LIS01, LIS02, LIS03, ALG01, POR01, POR03, ALG03];

let n = 0;
const t = (p: Property, date: string, type: 'in' | 'out', cat: string, amount: number, note = ''): Tx => ({ id: 't' + ++n, pf: p.pf, propId: p.id, date, type, cat, amount, note });
export const TXS: Tx[] = [
  t(LIS01, '2026-11-03', 'in', 'Rent', 135000), t(LIS01, '2026-11-08', 'out', 'Loan payment', 74200), t(LIS01, '2026-12-03', 'in', 'Rent', 135000),
  t(LIS02, '2026-11-03', 'in', 'Rent', 110000), t(LIS02, '2026-10-03', 'in', 'Rent', 110000),
  t(ALG01, '2026-11-15', 'in', 'Booking payouts', 120000), t(ALG01, '2026-11-08', 'out', 'Loan payment', 146800), t(ALG01, '2026-10-15', 'in', 'Booking payouts', 400000),
  t(POR01, '2026-11-25', 'out', 'Renovation', 642000, 'Leak, "urgent"'),
];
export const BOOKINGS: Booking[] = [
  { id: 'b1', pf: 'alg', propId: 'ALG-01', checkIn: '2026-11-03', nights: 4, guest: 'M. Laurent', payout: 56800 },
  { id: 'b2', pf: 'alg', propId: 'ALG-01', checkIn: '2026-11-28', nights: 5, guest: 'S. Novak', payout: 71000 },
];
export const DOCS: Doc[] = [
  { id: 'd1', pf: 'lis', propId: 'LIS-02', name: 'Home insurance 2026.pdf', cat: 'Insurance', date: '2026-01-01', expires: '2026-12-31' },
  { id: 'd2', pf: 'lis', propId: 'LIS-01', name: 'Lease, Marta Ribeiro 2025.pdf', cat: 'Lease', date: '2025-02-20', expires: '2027-02-28' },
];
export const ROLES: Record<string, Role> = {
  owner: { id: 'owner', name: 'Owner', levels: { lis: 3, alg: 3, por: 3 }, locked: true },
  pm: { id: 'pm', name: 'Property manager', levels: { lis: 2, alg: 0, por: 2 } },
  host: { id: 'host', name: 'Holiday host', levels: { lis: 0, alg: 2, por: 0 } },
  acc: { id: 'acc', name: 'Accountant', levels: { lis: 1, alg: 1, por: 1 } },
};
export const cur = () => 'EUR';
