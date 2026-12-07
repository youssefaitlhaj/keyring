import type { Level, Role } from './types';

/** Per portfolio, the most generous level across a person's roles. */
export const mergeLevels = (roleIds: string[], roles: Record<string, Role>) => {
  const out: Record<string, Level> = {};
  for (const r of roleIds) for (const [pf, l] of Object.entries(roles[r]?.levels ?? {})) out[pf] = Math.max(out[pf] ?? 0, l) as Level;
  return out;
};
/** Name of the role that grants the person's level on a portfolio. */
export const viaRole = (roleIds: string[], roles: Record<string, Role>, pf: string) => {
  let best = '', v = -1;
  for (const r of roleIds) {
    const x = roles[r]?.levels[pf] ?? 0;
    if (roles[r] && x > v) { v = x; best = roles[r].name; }
  }
  return best;
};
/** Full on every portfolio that exists: may manage people, roles and portfolios. */
export const isAdmin = (levels: Record<string, Level>, allPfIds: string[]) => allPfIds.length > 0 && allPfIds.every(pf => levels[pf] === 3);
