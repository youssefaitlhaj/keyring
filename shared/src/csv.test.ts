import { it, expect } from 'vitest';
import { txCsv } from './csv';
import { PROPS, TXS, cur } from './fixtures.test-data';

const csv = txCsv(TXS, Object.fromEntries(PROPS.map(p => [p.id, p])), cur);
it('starts with the header', () => expect(csv.split('\n')[0]).toBe('date,property,type,category,amount,currency,note'));
it('escapes quotes and commas', () => expect(csv).toContain('"Leak, ""urgent"""'));
it('writes amounts in units with the currency', () => expect(csv).toContain('"2026-11-25","POR-01","Expense","Renovation","6420.00","EUR"'));
