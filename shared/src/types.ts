/** ISO 4217 code, e.g. EUR, USD, MAD. */
export type Cur = string;
/** Exchange rates relative to EUR, as written to config/fx by the refreshRates function. */
export type Fx = { base: 'EUR'; date: string; rates: Record<Cur, number>; source?: string };

/** 0 Hidden, 1 View, 2 Edit, 3 Full. */
export type Level = 0 | 1 | 2 | 3;
export type Stage = 'ready' | 'reno' | 'plan';
/** For reno and plan this is the planned use once delivered or finished. */
export type Letting = 'longterm' | 'holiday' | 'none';

export type Portfolio = { id: string; name: string; currency: Cur; hasTx?: boolean; propCount?: number; archived?: boolean };
/** A kind of property (apartment, villa, ...), from a list admins manage. */
export type PropType = { id: string; name: string; order: number };
/** The list a new workspace and the sample data start with. */
export const DEFAULT_TYPES: [string, string][] = [['apartment', 'Apartment'], ['house', 'House'], ['villa', 'Villa'], ['shop', 'Shop'], ['office', 'Office'], ['land', 'Land'], ['garage', 'Garage'], ['building', 'Building']];
export type Role = { id: string; name: string; levels: Record<string, Level>; locked?: boolean };
export type Instalment = { due: string; label: string; amount: number; paidAt: string | null };

/** Every amount is integer cents in the property's currency: its own when set, else its portfolio's. Its records use the same one. */
export type Property = {
  id: string; pf: string; code: string; name: string; address?: string; city?: string; currency?: Cur; type?: string; zip?: string; area?: number; rooms?: string;
  stage: Stage; letting: Letting;
  rent?: number; rentDay?: number; tenant?: string; leaseEnd?: string; deposit?: number; adr?: number; vacantSince?: string;
  price: number; value: number; valuedAt?: string; loan: number; rate?: number; loanPay: number;
  fixed?: Record<string, number>; worksBudget?: number;
  developer?: string; signedAt?: string; delivery?: string; sched?: Instalment[];
};
export type Tx = { id: string; pf: string; propId: string; date: string; type: 'in' | 'out'; cat: string; amount: number; note?: string; by?: string; receiptDocId?: string };
export type Booking = { id: string; pf: string; propId: string; checkIn: string; nights: number; guest: string; payout: number };
export type Doc = { id: string; pf: string; propId: string; name: string; cat: string; date: string; expires?: string | null; by?: string; size?: number; contentType?: string; path?: string };
