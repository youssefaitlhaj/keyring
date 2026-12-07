/** ISO 4217 code, e.g. EUR, USD, MAD. */
export type Cur = string;
/** Exchange rates relative to EUR, as written to config/fx by the refreshRates function. */
export type Fx = { base: 'EUR'; date: string; rates: Record<Cur, number>; source?: string };
