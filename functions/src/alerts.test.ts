import { it, expect } from 'vitest';
import { latestOwners } from './alerts';

it('a token shared by two people belongs only to whoever registered it last', () => {
  const rows = [
    { uid: 'marta', token: 'browser-1', at: 100, id: 'a' },
    { uid: 'helena', token: 'browser-1', at: 200, id: 'b' }, // signed in later on the same browser
    { uid: 'marta', token: 'phone-1', at: 50, id: 'c' },
  ];
  const { keep, stale } = latestOwners(rows);
  expect(keep.map(r => r.id).sort()).toEqual(['b', 'c']);
  expect(stale.map(r => r.id)).toEqual(['a']);
});
