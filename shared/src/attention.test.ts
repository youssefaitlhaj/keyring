import { it, expect } from 'vitest';
import { attention } from './attention';
import { PROPS, TXS, DOCS, TODAY, cur } from './fixtures.test-data';

const a = attention(PROPS, TXS, DOCS, TODAY, cur);
const titles = a.map(x => `${x.propId}: ${x.title}`);

it('lists an upcoming developer payment', () => expect(titles).toContain('ALG-03: Payment to the developer in 13 days'));
it('lists rent not received', () => expect(titles).toContain('LIS-02: Rent not received'));
it('lists a vacancy', () => expect(titles).toContain('LIS-03: Vacant for 36 days'));
it('lists a lease ending within 120 days', () => expect(titles).toContain('LIS-01: Lease ends in 83 days'));
it('lists a holiday let that lost money last month', () => expect(titles).toContain('ALG-01: Lost €268 in November'));
it('lists a document expiring within 60 days, but not leases', () => {
  expect(titles).toContain('LIS-02: Insurance expires in 24 days');
  expect(titles.filter(t => t.includes('Lease expires'))).toEqual([]);
});
it('ignores developer payments more than 90 days out', () => expect(titles.some(t => t.startsWith('POR-03'))).toBe(false));
it('puts urgent items first', () => expect(a[0].weight).toBe(0));
it('only covers the properties passed in', () => expect(attention([PROPS[0]], TXS, DOCS, TODAY, cur).every(x => x.propId === 'LIS-01')).toBe(true));
it('words a payment on a delivered property as toward the price', () => {
  const p = { ...PROPS[0], code: 'LIS-09', id: 'LIS-09', sched: [{ due: '2026-12-20', label: 'Rest to pay', amount: 500000, paidAt: null }] };
  expect(attention([p], [], [], TODAY, cur).map(x => x.title)).toContain('Payment toward the price in 13 days');
});
