import { it, expect } from 'vitest';
import { leavesNoOwner } from './members';

it('refuses removing the Owner role from the only owner', () => expect(leavesNoOwner(['o'], 'o', [])).toBe(true));
it('refuses removing the only owner', () => expect(leavesNoOwner(['o'], 'o', null)).toBe(true));
it('allows it when another owner remains', () => expect(leavesNoOwner(['o', 'u'], 'o', null)).toBe(false));
it('allows changing someone else', () => expect(leavesNoOwner(['o'], 'u', [])).toBe(false));
