# Keyring: property manager PWA, design

Date: 2026-12-07. Status: approved 2026-12-07, with currency per portfolio and hidden documents added.

## Why and for whom

The owner has properties in Portugal at different stages:

- delivered and rented (long-term lets or Airbnb)
- delivered and vacant
- fully paid and being renovated
- bought off-plan, partly paid, not yet delivered

They want one place to see what each property earns or costs, what the whole portfolio is worth after debts, and where every document is. A few other people help: a co-owner, a property manager, an accountant and a holiday host. Each of them needs a different level of access to each portfolio.

Success means the owner stops keeping this in spreadsheets and folders. They can answer "am I making or losing money, on which property, and what am I worth" from a phone. Helpers can do their part without seeing what they shouldn't.

## The reference

The clickable prototype `prototype/v2/index.html`, called Design B, is the agreed look and behaviour. The real app ports its screens, copy, tokens and components. Anything this document doesn't mention behaves as the prototype does.

## Goals for version 1

1. **Sign-in and people.**
   - People sign in with email and password, or with Google.
   - The owner invites people by email and gives each one one or more roles.
2. **Access per portfolio.**
   - A role sets one of four levels on each portfolio:
     - **Hidden:** not listed, and left out of every total.
     - **View:** read only.
     - **Edit:** adds money and documents, edits details.
     - **Full:** Edit plus deleting and managing access.
   - When a person has several roles, the most generous level wins.
   - The Owner role is always Full, and at least one Owner must remain.
   - Enforced by the server (security rules), not only hidden in the interface.
   - Hidden means hidden everywhere. A Hidden portfolio's properties, money, calendar items, activity, document records and document files can't be listed, read or downloaded, through the app or the API.
3. **Properties.**
   - Address, portfolio, size and rooms.
   - Stage: Delivered, Renovating, or Not delivered.
   - Rented as: Long-term, Holiday let, or Not rented. Active means rented or listed.
   - Rent, tenant and lease end; nightly rate.
   - Purchase price, current value, loan balance, rate and monthly payment.
   - Monthly fixed costs; works budget.
   - For Not delivered: the developer, the expected delivery date, and a payment schedule with each instalment marked paid or due.
4. **Money.**
   - Income and expense transactions on any property and stage, with an optional receipt.
   - Overview of the latest month: net, income, expenses, occupancy, and the monthly cash-flow chart.
   - Where the money goes, and which properties make or lose money.
   - Profit and loss per property and per portfolio.
   - A filterable ledger, with CSV export.
   - Payments to developers are kept apart from income and expenses.
5. **Net worth.**
   - Market value minus loans minus what is still owed to developers, per property and in total.
   - Split by stage, and by active or inactive.
   - Value updates are kept as a history, each with a date and a source.
6. **Calendar.** Dated items in one month view:
   - rent due and rent overdue
   - loan payments
   - guest stays
   - lease ends
   - documents expiring
   - developer payments and delivery dates
7. **Documents.**
   - Upload to a property, with a category and an expiry date.
   - Preview PDFs and images in the app.
   - Download, print, rename and recategorise.
   - Search, filter, and bulk download or delete.
8. **Needs attention.**
   - Rent overdue.
   - Vacancies.
   - Leases ending within 120 days.
   - Holiday lets that lost money last month.
   - Documents expiring within 60 days.
   - Developer payments due within 90 days or late.
9. **Settings.** Profile photo, name, email, phone, theme (light, dark or system), and a password change for password accounts.
10. **Currencies.**
   - Each portfolio has a currency (EUR, USD, GBP, MAD, CHF and so on), chosen when it is created. Its properties, transactions, values and loans are in that currency.
   - Each person picks a display currency in Settings. The default is EUR.
   - Screens for one portfolio show amounts in its own currency.
   - Screens that add up several portfolios convert every amount to the display currency at the latest exchange rate, and say so: "Converted to EUR at rates of 7 Dec 2026". These are Overview, Net worth, Money with all portfolios, and the Properties totals.
   - A portfolio's currency can't change once it has transactions, because stored amounts would silently change meaning.
11. **PWA.** Installable on phone and desktop. Pages already opened can be read offline. Works at 390px wide and on desktop.
12. **Activity log.** Every change records who made it and when. The server writes the log, so people can't edit it.

## Non-goals for version 1

- Email notifications. The settings switches are shown and saved, but no emails are sent until version 2. Sending needs a mail provider.
- Syncing with Airbnb or Booking. Guest stays and payouts are entered by hand, or imported from CSV in version 2.
- Bank feeds and automatic transaction import.
- Historical exchange rates. Converted totals use today's rate for every month, not the rate on the day the money moved.
- More than one workspace. One deployment serves one owner's group.
- Native app-store apps.

## Anti-goals: it fails if it does any of these

- Someone sees, through the app or the API, a portfolio their roles hide.
- Money totals include payments to developers as costs, or include hidden portfolios.
- Amounts in different currencies are added together without converting them.
- A deleted document or transaction is gone with no trace in the activity log.
- Document files can be reached by anyone with the link, without access to that portfolio.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| Supabase: Postgres with row-level security | SQL suits money reports, and the database enforces access | Not chosen |
| **Firebase: Firestore, Auth, Storage, Functions, Hosting** | Fast setup and offline support built in. No joins, so totals are computed in the app | **Chosen by the owner** |
| Own server with Postgres | Full control, but the owner runs backups and updates | Not chosen |

## How it is built

### Stack

- **App:** Vite, React and TypeScript, as a single-page app. `vite-plugin-pwa` provides the app manifest and offline cache.
- **Firebase services:**
  - Authentication, with email and password, and Google.
  - Firestore, with offline persistence switched on.
  - Cloud Storage for documents and profile photos.
  - Cloud Functions (2nd gen, Node 22) for anything the client must not be trusted with.
  - Hosting for the app.
- **Billing:** the project needs the Blaze (pay-as-you-go) plan, because new projects need it for Cloud Storage and Functions. At this scale the expected cost is €0 a month, within the free quotas.
- **Styling:** Design B's CSS tokens (`light-dark()`, one teal accent), carried over as plain CSS. The custom dropdown, date picker, calendar, dialog, toast and facade drawing are rebuilt as React components. No UI library.
- **Icons:** `lucide-react`.
- **Charts:** hand-drawn SVG, as in the prototype. No chart library.
- **PDF preview:** `pdfjs-dist`, so previews also work on iOS Safari. Images show natively. Word and Excel files show a "no preview" message with a download button.
- **Locale:** en-GB, EUR, dates as "7 Dec 2026", Monday-first weeks.

### Data model (Firestore)

```
config/app                     { ownerUids: [] }   set once by the bootstrap function
config/fx                      { base: 'EUR', date, rates: { USD: 1.05, ... }, source }   written only by Functions
portfolios/{pfId}              { name, currency: 'EUR', createdAt }
roles/{roleId}                 { name, levels: { [pfId]: 0..3 }, locked: bool }   Owner is locked at 3
members/{uid}                  { name, email, phone, photoPath, roles: [roleId], notif: {...}, displayCurrency: 'EUR', status: invited|active }
invites/{emailLower}           { roles: [roleId], invitedBy, createdAt }
access/{uid}                   { levels: { [pfId]: 0..3 }, updatedAt }   written only by Functions
properties/{propId}            { pf, code "LIS-01", name, zip, city, area, rooms,
                                 stage: ready|reno|plan, letting: longterm|holiday|none,
                                 rent, tenant, leaseEnd, deposit, adr, vacantSince,
                                 price, value, valuedAt, loan, rate, loanPay, fixed: {cat: monthly},
                                 worksBudget, developer, signedAt, delivery,
                                 sched: [{ due, label, amount, paidAt|null }] }
properties/{propId}/valuations/{id}   { value, date, source, by }
transactions/{txId}            { pf, propId, date, type: in|out, cat, amount (cents), note, by, receiptDocId }
bookings/{id}                  { pf, propId, checkIn, nights, guest, payout }
documents/{docId}              { pf, propId, name, cat, date, expires, by, size, contentType, path }
activity/{id}                  { at, uid, name, pf, propId, text }   written only by Functions
```

- Every record that belongs to a portfolio carries `pf`, so a security rule can check access with a single read of `access/{uid}`.
- Money is stored in integer cents of the portfolio's currency, so totals never pick up floating-point rounding errors. Amounts are converted only when several portfolios are added up: `amount / rates[from] * rates[to]`, with rates relative to EUR.
- Dates are `YYYY-MM-DD` strings. Only times for the activity log use Timestamps.
- "Active" is derived from the property: `stage == ready && letting != none`. Rent overdue is derived from rent transactions; nothing stores it.

### Access enforcement

- **Computing access.** A Cloud Function runs whenever `roles/*` or `members/*` changes. It recomputes `access/{uid}` for the people affected: for each portfolio, the highest level across their roles.
- **Data rules.** Security rules allow:
  - reading a record when `access.levels[pf] >= 1`
  - creating or updating one when `>= 2`
  - deleting one when `== 3`
- **People and roles.** Only someone at level 3 on every portfolio can write `roles`, `members` and `invites`. Rules block removing the last Owner and changing the Owner role's levels.
- **Files.** Storage rules for `docs/{pf}/{propId}/{docId}` read `access/{uid}` through cross-service rules and apply the same levels. Profile photos sit under `users/{uid}/`, which only that person can write and any signed-in member can read.
- **Lists.** The client only queries portfolios whose level is at least 1, so queries match the rules. Hidden portfolios never reach the device.
- **Activity log.** Functions triggered on writes to properties, transactions, documents and members write `activity`. Clients can only read it, and only for portfolios they can see.
- **Rules tests.** The security rules get their own test suite, run against the emulator (`@firebase/rules-unit-testing`). It has one case per level per collection, plus the last-Owner case. For Hidden, it checks that no property, transaction, document record, activity entry or document file can be read.

### Exchange rates

- A Function runs daily at 06:00 Lisbon time. It fetches `https://open.er-api.com/v6/latest/EUR` and writes the rates to `config/fx`. The service is free, needs no key, and covers about 160 currencies including MAD.
- An owner can also refresh the rates by hand.
- The app only reads `config/fx`. The browser never calls the rate service, so everyone sees the same rates.
- If a fetch fails, the last rates stay in use and the screen shows their date.
- Converted totals carry the credit the provider asks for: "Rates by exchangerate-api.com".

### Invites and first owner

- **First owner.** The first account to sign in becomes Owner, through a bootstrap Function. It runs only while `config/app` doesn't exist yet.
- **Inviting.** The owner enters an email and roles. This creates `invites/{email}` and sends a Firebase sign-in link to that address, so no separate mail service is needed for invites.
- **Accepting.** When that person first signs in, a Function turns the invite into a `members/{uid}` record and recomputes their access.

### Numbers (pure TypeScript, unit tested)

- **Cash and profit:**
  - Monthly income, expenses and net per property, portfolio and total.
  - Profit and loss from January to the last full month.
  - Net yield: annualised net on current value, for delivered properties only.
  - Gross yield.
- **Occupancy:**
  - Holiday lets: nights booked ÷ nights in the month.
  - Long-term lets count as 1.
  - Vacant counts as 0 after the vacancy date.
  - Properties not delivered or being renovated are left out.
- **Net worth:**
  - Per property: value − loan − unpaid instalments.
  - Total: the sum over visible portfolios only.
- **Needs-attention rules** as listed in goal 8. **Calendar events** come from properties, bookings and documents, as in the prototype.

### Screens

The same screens as the prototype:

- Overview
- Properties: cards and list, filters by status and stage, search
- Property detail: Summary, Money, Documents and Activity tabs, plus the developer payment schedule for Not delivered
- Net worth
- Calendar
- Money
- Documents, with the viewer
- People and access
- Settings

Routing uses React Router with the prototype's URLs (`/properties/:code`, `/worth`, …). The Components sheet stays as a development-only route.

### Testing

- **Vitest:** numbers, access merge, needs-attention rules, CSV export, currency conversion.
- **Rules unit tests:** Firestore and Storage, on the emulator.
- **Playwright on the emulators:**
  - sign in
  - add a property in each stage
  - add a transaction with a receipt
  - mark an instalment paid
  - update a value
  - upload, preview, download and delete a document
  - a View-only person is blocked
  - Hidden portfolio data never loads
  - a 390px phone layout, in dark mode

### Delivery

- **Repository:** git, initialised in `PropertyManager/` with `app/`, `functions/`, `firestore.rules`, `storage.rules` and `firebase.json`. The prototypes stay in `prototype/`.
- **Two Firebase projects:** `keyring-dev`, used with the emulators, and `keyring-prod`. The owner creates them and links billing, because that needs their Google account. Claude does the rest with the Firebase CLI.
- **Seed script:** fills the emulator with the prototype's sample data, for development and the end-to-end tests.

## Calls Claude made (the owner should check these)

- **App setup:** Vite single-page app, not Next.js, because Firebase does the server work and nothing needs server rendering.
- **Sign-in:** email and password, plus Google. Invites arrive as sign-in links.
- **Access:** computed into one `access/{uid}` record by a Function, so security rules stay simple and quick.
- **Workspace:** one per deployment.
- **Currency per portfolio:** I read "project" in your request as portfolio.
- **Exchange rates:** from open.er-api.com, fetched daily. Today's rate is used for every month.
- **Deferred to version 2:** email notifications, and Airbnb or bank import.
- **PDF preview:** pdf.js, for iOS.
- **Money:** stored in cents.

## Left to the builder

- Component file layout, naming and state management. Firestore listeners plus React context are enough; no Redux.
- Exact Function names, and how the activity log text is worded, following the prototype's copy.
- Seed data details.
