import { it, expect } from 'vitest';
import { mergeLevels, viaRole, isAdmin } from './access';
import { ROLES } from './fixtures.test-data';

it('takes the most generous level across roles', () => expect(mergeLevels(['pm', 'host'], ROLES).alg).toBe(2));
it('gives nothing without roles', () => expect(mergeLevels([], ROLES)).toEqual({}));
it('ignores roles that no longer exist', () => expect(mergeLevels(['gone', 'acc'], ROLES)).toEqual({ lis: 1, alg: 1, por: 1 }));
it('names the role that grants the level', () => expect(viaRole(['pm', 'host'], ROLES, 'alg')).toBe('Holiday host'));
it('is admin only with Full on every portfolio', () => {
  expect(isAdmin({ lis: 3, alg: 3 }, ['lis', 'alg'])).toBe(true);
  expect(isAdmin({ lis: 3 }, ['lis', 'alg'])).toBe(false);
  expect(isAdmin({}, [])).toBe(false);
});
