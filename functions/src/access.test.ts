import { it, expect } from 'vitest';
import { computeAccess } from './access';

const roles = {
  owner: { id: 'owner', name: 'Owner', levels: { lis: 3, alg: 3 } as const, locked: true },
  host: { id: 'host', name: 'Holiday host', levels: { lis: 0, alg: 2 } as const },
};
it('gives each member their merged levels and admin flag', () =>
  expect(computeAccess({ u1: ['owner'], u2: ['host'] }, roles, ['lis', 'alg'])).toEqual({
    u1: { levels: { lis: 3, alg: 3 }, admin: true },
    u2: { levels: { lis: 0, alg: 2 }, admin: false },
  }));
it('stops being admin when a portfolio has no level', () =>
  expect(computeAccess({ u1: ['owner'] }, roles, ['lis', 'alg', 'new']).u1.admin).toBe(false));
