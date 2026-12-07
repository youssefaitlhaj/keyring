import { it, expect } from 'vitest';
import { monthEvents } from './calendar';
import { PROPS, TXS, BOOKINGS, DOCS, TODAY, cur } from './fixtures.test-data';

it('shows the delivery deed payment in June 2027', () => {
  const e = monthEvents(PROPS, TXS, BOOKINGS, DOCS, 2027, 5, TODAY, cur);
  expect(e.some(x => x.kind === 'buy' && x.date === '2027-06-30' && x.text.includes('Deed on delivery, 50%'))).toBe(true);
});
it('marks this month\'s missing rent as overdue', () => {
  const e = monthEvents(PROPS, TXS, BOOKINGS, DOCS, 2026, 11, TODAY, cur);
  expect(e.find(x => x.propId === 'LIS-02' && x.date === '2026-12-03')?.kind).toBe('over');
  expect(e.find(x => x.propId === 'ALG-03' && x.date === '2026-12-20')?.label).toBe('Payment');
});
it('shows check-ins and expiring documents', () => {
  const nov = monthEvents(PROPS, TXS, BOOKINGS, DOCS, 2026, 10, TODAY, cur);
  expect(nov.filter(x => x.kind === 'stay')).toHaveLength(2);
  const dec = monthEvents(PROPS, TXS, BOOKINGS, DOCS, 2026, 11, TODAY, cur);
  expect(dec.some(x => x.kind === 'exp' && x.date === '2026-12-31')).toBe(true);
});
