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
  /** tenant is the tenant's name, copied from tenants/{tenantId} so lists and alerts need no lookup. */
  rent?: number; rentDay?: number; tenant?: string; tenantId?: string; leaseStart?: string; leaseEnd?: string; deposit?: number; adr?: number; cleaningFee?: number; vacantSince?: string;
  /** loan is what is left to repay; borrowed is what the loan started at. */
  price: number; value: number; valuedAt?: string; loan: number; rate?: number; loanPay: number; lender?: string; borrowed?: number; loanStart?: string; loanEnd?: string;
  fixed?: Record<string, number>; worksBudget?: number;
  developer?: string; signedAt?: string; delivery?: string; sched?: Instalment[];
  /** Storage path of its picture, props/{id}/{file}; a new picture gets a new file. */
  photo?: string;
};
/** A transaction category; transactions keep its name, so renaming or removing one goes through a function that moves them too. */
export type Category = { id: string; name: string; type: 'in' | 'out' };
// Stored values stay English (i18n-skip on each line); they are shown through t().
export const DEFAULT_CATS = {
  in: ['Rent', 'Booking payouts', 'Deposit received', 'Other income'], // i18n-skip
  out: ['Loan payment', 'Repairs', 'Renovation', 'Cleaning', 'Utilities', 'Insurance', 'Property tax', 'Condo fees', 'Management', 'Platform fees', 'Furnishing', 'Legal and accounting', 'Purchase taxes', 'Notary and registry', 'Other expense'], // i18n-skip
};
/** Categories the app reads by name (rent received, stay payouts, works spent): they can't be renamed or removed. */
export const APP_CATS = ['Rent', 'Booking payouts', 'Renovation']; // i18n-skip
/** The fixed id of a standard category, so seeding twice never doubles it. */
export const catId = (type: 'in' | 'out', name: string) => `${type}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
export const defaultCats = (): Category[] => (['in', 'out'] as const).flatMap(type => DEFAULT_CATS[type].map(name => ({ id: catId(type, name), name, type })));
export type Tx = { id: string; pf: string; propId: string; date: string; type: 'in' | 'out'; cat: string; amount: number; note?: string; by?: string; receiptDocId?: string };
/** site is where it was booked (Airbnb, Booking.com, ...), link the reservation's page there. */
export type Booking = { id: string; pf: string; propId: string; checkIn: string; nights: number; guest: string; payout: number; site?: string; link?: string };
/** Someone renting, or who rented, a property of the portfolio. Linked to a property by its tenantId. */
export type Tenant = {
  id: string; pf: string; first: string; last: string; phone?: string; email?: string; idNo?: string; born?: string; nationality?: string;
  prevAddress?: string; employer?: string; guarantor?: string; guarantorPhone?: string; notes?: string;
};
export type Doc = { id: string; pf: string; propId: string; name: string; cat: string; date: string; expires?: string | null; by?: string; size?: number; contentType?: string; path?: string };
