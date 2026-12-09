import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onCall } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import type { Fx } from '@keyring/shared';
import { db, caller } from './db';

// FX_URL is set only for the emulated demo project (functions/.env.demo-keyring), so tests never call the internet.
const URL = process.env.FX_URL || 'https://open.er-api.com/v6/latest/EUR';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const parseRates = (j: any): Fx & { source: string } => {
  if (j?.result !== 'success' || typeof j.rates !== 'object') throw new Error(`Rate service answered ${j?.result ?? 'nothing'}`);
  const rates = Object.fromEntries(Object.entries(j.rates).filter(([, v]) => typeof v === 'number' && v > 0)) as Record<string, number>;
  return { base: 'EUR', date: new Date(j.time_last_update_unix * 1000).toISOString().slice(0, 10), rates, source: 'exchangerate-api.com' };
};
export const fetchRates = async () => {
  const r = await fetch(URL, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`Rate service HTTP ${r.status}`);
  return parseRates(await r.json());
};
export const saveRates = (fx: Fx) => db().doc('config/fx').set(fx);

/** Daily refresh; a failed fetch keeps the last stored rates. */
export const refreshRates = onSchedule({ schedule: 'every day 06:00', timeZone: 'Europe/Lisbon' }, async () => {
  try { await saveRates(await fetchRates()); } catch (e) { logger.warn('Keeping the last exchange rates', e); }
});
export const refreshRatesNow = onCall(async req => {
  await caller(req, true);
  const fx = await fetchRates();
  await saveRates(fx);
  return fx;
});
