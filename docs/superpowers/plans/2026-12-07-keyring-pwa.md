# Keyring PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the property manager described in the spec as a Firebase-backed PWA that looks and behaves like prototype Design B.

**Architecture:**
- **App:** a Vite, React and TypeScript single-page app that talks to Firestore and Storage directly. Security rules enforce access on the server.
- **Access record:** Cloud Functions keep one `access/{uid}` record of levels per person. The rules read it on every request.
- **Numbers:** all money arithmetic lives in pure TypeScript modules under `shared/`. The app and the Functions both use them, and Vitest tests them.

**Tech Stack:**
- **Build and UI:** Vite 8, React 19, react-router-dom 7, TypeScript, lucide-react, pdfjs-dist 5, vite-plugin-pwa
- **Firebase:** client SDK 12, firebase-functions 7, firebase-admin 13, firebase-tools 15 (run with npx)
- **Tests:** Vitest 4, @firebase/rules-unit-testing 5, Playwright 1.57

**Spec:** `docs/superpowers/specs/2026-12-07-keyring-pwa-design.md`
**Visual reference:** `prototype/v2/index.html`. Copy, tokens, layout and component behaviour come from here.

## Global Constraints

- **Money:** every stored amount is an integer number of cents in its portfolio's currency. Rates are relative to EUR. Conversion is `amount / rates[from] * rates[to]`, rounded to whole cents only when shown.
- **Dates:** `YYYY-MM-DD` strings. Shown as "7 Dec 2026", en-GB, weeks start on Monday.
- **Access levels:** 0 Hidden, 1 View, 2 Edit, 3 Full.
  - A person's level is the highest across their roles.
  - The Owner role is locked at 3.
  - At least one Owner must remain.
  - Hidden portfolio data never reaches the device. Rules deny it, and the client never asks for it.
- **Developer payments:** stored in `property.sched` and never counted as transactions.
- **A portfolio's currency:** can't change once it has transactions.
- **Uploads:**
  - Documents: at most 25 MB each. Allowed types are PDF, JPEG, PNG, WebP, HEIC, DOC, DOCX, XLS and XLSX.
  - Profile photos: at most 5 MB, PNG, JPEG or WebP.
- **Exchange rates:** from `https://open.er-api.com/v6/latest/EUR`, written to `config/fx` by Functions only, credited as "Rates by exchangerate-api.com".
- **Copy:** sentence case, no exclamation marks, no emoji. Wording follows the prototype.
- **Style:** one teal accent, `light-dark()` tokens, the font families from the prototype.
- **Prohibited:** UI libraries and chart libraries.

## Review Focus

1. **Missing rate.** A portfolio's currency isn't in `config/fx.rates`. That portfolio drops out of converted totals and the screen says "No exchange rate for XYZ yet". Its amounts must never be added unconverted. Tested in Task 2.
2. **Rates not loaded.** `config/fx` doesn't exist yet. Pages for a single currency still work. Totals across currencies show "Exchange rates not loaded yet" instead of a number. Tested in Task 2 and Task 9.
3. **Access record not ready.** A new member signs in before their `access/{uid}` record exists. The app shows "Setting up your access" and waits for it, with no errors. Tested in Task 7 (e2e).
4. **Deleting or changing a portfolio that has data.** Deleting a portfolio with properties, or changing the currency of one with transactions, is refused by rules and by the interface. Tested in Task 5 and Task 14.
5. **Upload too large or of a disallowed type.** Refused in the form and by Storage rules. Tested in Task 5 and Task 13.

---

## File structure

```
PropertyManager/
  package.json            root: firebase-tools, rules tests, playwright, workspaces [app, functions, shared]
  firebase.json  .firebaserc  firestore.rules  firestore.indexes.json  storage.rules
  shared/src/             pure domain code, no Firebase imports
    types.ts              Portfolio, Role, Member, Access, Property, Tx, Booking, Doc, Fx, Level
    money.ts              formatting, signed, short, cents helpers, convert(), sumConverted()
    dates.ts              today, days(), fdate(), fmon(), monthKey()
    access.ts             mergeLevels(), viaRole(), isAdmin()
    numbers.ts            io(), series(), pl(), occupancy(), grossYield(), netYield(), worth(), owed(), paid(), nextInst(), stage(), active()
    attention.ts          attention()
    calendar.ts           monthEvents()
    csv.ts                txCsv()
    *.test.ts
  functions/src/
    index.ts              exports
    access.ts             recomputeAccess triggers
    bootstrap.ts          claimWorkspace callable (first owner), claimInvite callable
    activity.ts           Firestore triggers that write activity/
    fx.ts                 refreshRates (scheduled), refreshRatesNow (callable), parseRates()
    fx.test.ts
  tests/rules/firestore.test.ts  tests/rules/storage.test.ts
  app/
    index.html  vite.config.ts  public/icons/*
    src/main.tsx  src/App.tsx  src/firebase.ts  src/styles.css
    src/data/             Store.tsx (context + listeners), useLevel.ts, write.ts (all Firestore writes), files.ts (Storage)
    src/ui/               Dropdown.tsx DatePicker.tsx CalendarGrid.tsx Dialog.tsx Toast.tsx Facade.tsx CashChart.tsx Stat.tsx Tag.tsx
    src/views/            SignIn Overview Properties Property Worth CalendarView Money Documents DocViewer Access Settings Components
    src/forms/            PropertyForm TxForm UploadForm ValueForm PersonForm PortfolioForm
  scripts/seed.ts         loads the prototype's sample data into the emulators
  e2e/*.spec.ts
```

---

### Task 1: Repository and toolchain

**Files:**
- Create: root `package.json`, `.gitignore`, `firebase.json`, `.firebaserc`, `firestore.indexes.json`, `shared/package.json`, `shared/tsconfig.json`, `functions/package.json`, `functions/tsconfig.json`, `functions/src/index.ts`
- Create: `app/` from the Vite `react-ts` template

**Interfaces:**
- Produces: these npm scripts at the root:
  - `test`: Vitest in `shared` and `functions`
  - `test:rules`: emulators plus rules tests
  - `e2e`: Playwright against the emulators
  - `dev`: emulators plus `vite`
  - `seed`
- Produces: emulator ports, which the app and tests assume:
  - auth 9099
  - firestore 8080
  - storage 9199
  - functions 5001
  - hosting 5000
  - ui 4000

- [ ] **Step 1:** Run `git init`, and add a `.gitignore` covering node_modules, dist, .firebase, `*-debug.log` and `.env*`.
- [ ] **Step 2:** Scaffold `app` with `npm create vite@latest app -- --template react-ts`. Set up workspaces, and install the dependencies listed in the Tech Stack.
- [ ] **Step 3:** In `firebase.json`, configure firestore, storage, functions (source `functions`, runtime nodejs22, predeploy build), hosting (public `app/dist`, single-page rewrite to `/index.html`) and the emulators with the ports above. Set the `.firebaserc` default project to `demo-keyring` so the emulators run offline.
- [ ] **Step 4:** Verify. Run `npm run build -w app` and expect the build to succeed. Run `npx firebase emulators:exec --only firestore "echo ok"` and expect `ok`.
- [ ] **Step 5:** Commit: `chore: scaffold app, functions, shared and firebase config`.

### Task 2: Money, currency and dates

**Files:**
- Create: `shared/src/types.ts`, `shared/src/money.ts`, `shared/src/dates.ts`
- Test: `shared/src/money.test.ts`, `shared/src/dates.test.ts`

**Interfaces:**
- Produces:
  - `type Cur = string` (an ISO 4217 code)
  - `type Fx = { base:'EUR'; date:string; rates:Record<Cur,number> }`
  - `fmt(cents:number, cur:Cur):string`: whole units with the currency symbol and en-GB grouping. Negative amounts use "−" (U+2212).
  - `signed(cents, cur)`, `short(cents, cur)`. Short formats as €1.41M or €238k, as in the prototype.
  - `convert(cents:number, from:Cur, to:Cur, fx:Fx|null): number|null`. Returns null when `fx` is null or either rate is missing. Returns the input unchanged when `from === to`.
  - `sumConverted(items:{cents:number,cur:Cur}[], to:Cur, fx:Fx|null): { cents:number; missing:Cur[]; noRates:boolean }`
  - `days(a,b)`, `fdate(s)`, `fmon(s)`, `addMonths(ym,n)`, `todayISO()`

- [ ] **Step 1: Write the failing tests.**
  - `fmt(135000,'EUR')==='€1,350'`
  - `fmt(-10700,'EUR')==='−€107'`
  - `fmt(1000000,'MAD')` contains `MAD`
  - `convert(10000,'EUR','USD',{base:'EUR',date:'2026-12-07',rates:{EUR:1,USD:1.05}})===10500`
  - `convert(10500,'USD','EUR',fx)===10000`
  - `convert(1,'EUR','XYZ',fx)===null`
  - `convert(5,'EUR','EUR',null)===5`
  - `sumConverted([{cents:100,cur:'EUR'},{cents:100,cur:'GBP'}],'EUR',fxWithoutGBP)` deep-equals `{cents:100,missing:['GBP'],noRates:false}`
  - with `fx=null` and two currencies, `noRates===true`
  - `days('2026-12-03','2026-12-07')===4`
  - `fdate('2026-12-07')==='7 Dec 2026'`
- [ ] **Step 2:** Run `npx vitest run shared` and expect it to fail on missing modules.
- [ ] **Step 3:** Implement. Use `Intl.NumberFormat('en-GB',{style:'currency',currency:cur,maximumFractionDigits:0})`.
- [ ] **Step 4:** Run `npx vitest run shared` and expect it to pass.
- [ ] **Step 5:** Commit: `feat(shared): money, currency conversion and dates`.

### Task 3: Domain numbers, attention, calendar, CSV, access merge

**Files:**
- Create: `shared/src/numbers.ts`, `attention.ts`, `calendar.ts`, `csv.ts`, `access.ts`, plus a `*.test.ts` for each
- Port the logic from `prototype/v2/index.html`: `io`, `series`, `janNov`, `occ`, `gross`, `overdue`, `status`, `attention`, `monthEvents`, `stage`, `active`, `paidOf`, `owed`, `nextInst`, `worth`, `lvl` and `via`.

**Interfaces:**
- Consumes: Task 2 types.
- Produces:
  - `stage(p):'ready'|'reno'|'plan'`, `active(p):boolean`
  - `paid(p)`, `owed(p)`, `nextInst(p)`, `worth(p)`. All return cents in the property's currency.
  - `io(txs, monthPrefix?)` returns `{i,o,n}`
  - `series(txs, year)` returns 12 entries of `{m,i,o,n}`
  - `occupancy(p, bookings, ym)` returns `number|null`
  - `grossYield(p, txs, asOf)` and `netYield(...)` return `number|null`
  - `overdue(p, txs, today)`
  - `status(p, txs, today)` returns `[tone, text]`
  - `attention(props, txs, docs, today)` returns `Attn[]` (`{propId, icon, title, text, weight}`)
  - `monthEvents(props, bookings, docs, y, m)` returns `Ev[]`
  - `txCsv(txs, propsById)` returns a string
  - `mergeLevels(roleIds, roles)` returns `Record<pfId,Level>`
  - `viaRole(roleIds, roles, pf)` returns a string
  - `isAdmin(levels, pfIds)`

- [ ] **Step 1: Write the failing tests**, using fixtures copied from the prototype's seed data (LIS-02 overdue, ALG-03 off-plan, POR-01 renovating).
  - `owed(ALG03)===33600000`
  - `worth(LIS01)===35200000-16840000`
  - `stage(POR01)==='reno'`
  - `active(LIS03)===false`
  - `nextInst(ALG03).due==='2026-12-20'`
  - `attention(...)` includes `{title:'Payment to the developer in 13 days'}` for ALG-03 and `'Rent not received'` for LIS-02
  - `monthEvents(...,2027,5)` includes a `buy` event "Deed on delivery, 50%" on 2027-06-30
  - `mergeLevels(['pm','host'],roles).alg===2`
  - `mergeLevels([],roles)` deep-equals `{}`
  - `txCsv` escapes quotes: `'"Leak, ""urgent"""'`
  - occupancy is null for 'plan' and 'reno'
- [ ] **Step 2:** Run `npx vitest run shared` and expect it to fail.
- [ ] **Step 3:** Implement as pure functions. Pass `today` explicitly everywhere; nothing reads the clock.
- [ ] **Step 4:** Run `npx vitest run shared` and expect it to pass.
- [ ] **Step 5:** Commit: `feat(shared): property numbers, attention, calendar events, csv, access merge`.

### Task 4: Functions for access, bootstrap, invites, activity and rates

**Files:**
- Create: `functions/src/access.ts`, `bootstrap.ts`, `activity.ts`, `fx.ts`, `index.ts`
- Test: `functions/src/fx.test.ts`, plus an access recompute test that runs against the emulator

**Interfaces:**
- Consumes: `mergeLevels` from shared.
- Produces:
  - `onRoleWritten` and `onMemberWritten` recompute `access/{uid}` as `{levels, updatedAt}`: for every member holding the role, or for that one member.
  - `claimWorkspace()` (callable). Runs only if `config/app` is missing. It creates:
    - `config/app {ownerUids:[uid]}`
    - the Owner role, with levels 3 on all portfolios and `locked:true`
    - `members/{uid}`
    - a first portfolio, "My properties" in EUR
  - `claimInvite()` (callable). Moves `invites/{emailLower}` into `members/{uid}` and returns `{ok:true}`. Throws `not-found` when there is no invite.
  - `onPortfolioCreated` adds the portfolio to the Owner role at level 3.
  - `onTxCreated` sets `portfolios/{pf}.hasTx=true`.
  - `onPropertyWritten` keeps `portfolios/{pf}.propCount` up to date.
  - Activity triggers on properties, transactions, documents, members and roles write `activity/{id} {at, uid, name, pf, propId, text}`. `uid` comes from a `lastBy` field the client writes on every change.
  - `refreshRates` (scheduled `every day 06:00`, Europe/Lisbon), and `refreshRatesNow` (callable, admins only).
  - `parseRates(json): Fx` throws unless `json.result==='success'`.

- [ ] **Step 1: Write the failing test.** `parseRates({result:'success',time_last_update_unix:1796601600,rates:{EUR:1,USD:1.05,MAD:10.8}})` deep-equals `{base:'EUR',date:'2026-12-07',rates:{EUR:1,USD:1.05,MAD:10.8},source:'exchangerate-api.com'}`. `parseRates({result:'error'})` throws.
- [ ] **Step 2:** Run `npx vitest run functions` and expect it to fail.
- [ ] **Step 3:** Implement. The scheduled refresh keeps the old `config/fx` when the fetch fails, and logs a warning.
- [ ] **Step 4:** Run `npx vitest run functions` and expect it to pass. Then `npm run build -w functions` should compile.
- [ ] **Step 5:** Commit: `feat(functions): access recompute, bootstrap, invites, activity, exchange rates`.

### Task 5: Firestore and Storage security rules

**Files:**
- Create: `firestore.rules`, `storage.rules`
- Test: `tests/rules/firestore.test.ts`, `tests/rules/storage.test.ts`

**Interfaces:**
- Produces these rules contracts:
  - `lv(pf)` is `get(/access/$(uid)).data.levels[pf]`, defaulting to 0.
  - Read needs `lv>=1`, create and update need `lv>=2`, delete needs `lv==3`.
  - These apply to `properties`, `properties/*/valuations`, `transactions`, `bookings` and `documents`. Their `pf` can't change on update.
  - `activity` is readable when `lv(resource.data.pf)>=1`, or when `pf` is null and the reader is an admin. No client writes.
  - `access/{uid}` is readable only by that person. No client writes.
  - `config/*`: any member can read. No client writes.
  - `portfolios`: readable when `lv>=1`. Only admins can create or update.
  - The `currency` field can't change while `hasTx` is true. `hasTx` is set by a function on the first transaction.
  - A portfolio can be deleted only when `propCount==0`.
  - `roles`, `members` and `invites` writes are admin-only. A person may update their own `name`, `phone`, `photoPath`, `notif` and `displayCurrency`.
  - Storage `docs/{pf}/{prop}/{file}` follows the same levels. Size is under 25 MB and contentType is in the allowed list.
  - Storage `users/{uid}/avatar`: only that person can write it, any signed-in user can read it. At most 5 MB, image types only.

- [ ] **Step 1: Write the failing tests.** Seed with `withSecurityRulesDisabled`, using access levels `{lis:3,alg:0,por:1}` for a test user.
  - The user can't read `properties/ALG01` and can't read `documents/{alg doc}`.
  - A query `documents where pf=='alg'` is denied.
  - The user can't get `docs/alg/ALG01/x.pdf` from Storage.
  - The user can read `por` data but can't create transactions there.
  - The user can create transactions in `lis`, and can't change their `pf` to `alg`.
  - The user can't write `access/*` or `activity/*`.
  - Removing the Owner role from the last owner's member record is denied.
  - Uploading 26 MB is denied, and so is uploading `application/x-msdownload`.
  - Changing the currency of a portfolio with `hasTx:true` is denied.
- [ ] **Step 2:** Run `npm run test:rules` and expect it to fail.
- [ ] **Step 3:** Implement both rules files.
- [ ] **Step 4:** Run `npm run test:rules` and expect every test to pass.
- [ ] **Step 5:** Commit: `feat: firestore and storage security rules with tests`.

### Task 6: App foundation: styles, components, theme, router, shell

**Files:**
- Create: `app/src/styles.css`, ported from the prototype's `<style>`: tokens, components and responsive rules.
- Create: `app/src/ui/*`
- Create: `app/src/App.tsx`, `app/src/main.tsx`, `app/src/theme.ts`, `app/src/views/Components.tsx`

**Interfaces:**
- Produces:
  - `<Dropdown name value options onChange label size?/>`, where options are `{v,l,html?,sub?,g?}`. Built on the Popover API, with keyboard behaviour as in the prototype.
  - `<DatePicker name value onChange min? max? optional? label/>` and `<CalendarGrid/>`
  - `useDialog()` returns `{open(node), close()}`
  - `toast(text)`
  - `<Facade p/>`
  - `<CashChart data kind:'cash'|'net' cur/>`
  - `<Stat k v d/>`
  - `<Tag id/>`
  - `<Shell>` with the sidebar, the phone tab bar, and the Components and Settings links
  - `theme.get()` and `theme.set(mode)` (localStorage key `kr-theme`)

- [ ] **Step 1:** Port the CSS and build the components. Render all of them in `Components.tsx`, which is the development-only route `/ui`.
- [ ] **Step 2:** Verify with Playwright: `e2e/components.spec.ts` opens `/ui`, picks a dropdown option with the keyboard, and picks a date with the arrow keys plus Enter. It passes.
- [ ] **Step 3:** Commit: `feat(app): design B components, theme and shell`.

### Task 7: Sign-in, data store and access-scoped listeners

**Files:**
- Create: `app/src/firebase.ts`. In development it connects to the emulators when `import.meta.env.DEV`. Firestore uses `persistentLocalCache`.
- Create: `app/src/data/Store.tsx`, `app/src/data/write.ts`, `app/src/views/SignIn.tsx`

**Interfaces:**
- Produces:
  - `useStore()` returns `{me, member, levels, portfolios, props, txs, bookings, docs, roles, members, activity, fx, ready}`
  - Listeners are opened only for portfolio ids with level of at least 1, using `where('pf','in',chunk)` in chunks of 30. They are re-subscribed when `levels` changes.
  - `useLevel(pf)` returns a Level.
  - `write.*` functions, one per mutation. Each adds `lastBy:uid` and `updatedAt`.
- **States:**
  - Signed out shows the SignIn screen: email and password, Google, and "Create account".
  - When `config/app` is missing, the app calls `claimWorkspace`.
  - When the person has no member record, the app calls `claimInvite`. On `not-found` it shows "Ask the owner to invite you".
  - When the access record is missing, it shows "Setting up your access" until the listener fires.

- [ ] **Step 1:** Write the failing e2e test `e2e/auth.spec.ts`:
  - The first sign-up becomes owner and sees Overview.
  - A second account with no invite sees "Ask the owner to invite you".
  - An invited account sees only the portfolios its roles allow.
- [ ] **Step 2:** Run `npm run e2e -- auth` and expect it to fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm run e2e -- auth` and expect it to pass.
- [ ] **Step 5:** Commit: `feat(app): auth, workspace claim, invites and access-scoped data`.

### Task 8: Seed script

**Files:**
- Create: `scripts/seed.ts`. It uses the admin SDK against the emulators.

**Interfaces:**
- Produces: `npm run seed`. It loads:
  - the prototype's three portfolios, all EUR, plus a fourth called "Marrakech" in MAD with one property, so currency conversion shows
  - 9 properties
  - the 2026 transactions
  - the bookings
  - document records, each with a small generated PDF in Storage
  - five users with passwords `keyring-dev-1`, and their roles
  - `config/fx` with fixed rates `{EUR:1,USD:1.05,GBP:0.86,MAD:10.8}`

- [ ] **Step 1:** Implement the script. Verify by running `npm run seed` and opening the emulator UI at `http://localhost:4000/firestore`: `properties` should hold 10 documents.
- [ ] **Step 2:** Commit: `chore: seed emulators with sample data`.

### Task 9: Overview, Properties, Property detail

**Files:**
- Create: `app/src/views/Overview.tsx`, `Properties.tsx`, `Property.tsx`, `app/src/forms/PropertyForm.tsx`, `app/src/forms/TxForm.tsx`, `app/src/forms/BookingForm.tsx`. Holiday lets get a Bookings tab: add or delete a stay with check-in date, nights, guest and payout. The payout is also written as a "Booking payouts" income transaction.
- Test: `e2e/properties.spec.ts`

**Interfaces:**
- Consumes: `useStore`, the shared numbers module, `sumConverted`, `write.saveProperty(p)`, `write.addTx(tx, receipt?)` and `write.markPaid(propId, index)`.
- **Totals across portfolios** use `member.displayCurrency`. They show the note "Converted to {cur} at rates of {date}. Rates by exchangerate-api.com", and they handle `missing` and `noRates` as described in the Review Focus.

- [ ] **Step 1:** Write the failing e2e tests.
  - **As the owner:**
    - Overview shows "Net worth" in EUR with the conversion note.
    - Add a Not delivered property with a developer, a delivery date and 60,000 paid. The property page shows "Payments to the developer" and "€240,000" still due.
    - Mark the next payment as paid.
    - Add an expense with a receipt.
    - Filter by Inactive and by "Not delivered".
  - **As Helena (View):** the Add buttons are disabled.
- [ ] **Step 2:** Run the tests and expect them to fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and expect them to pass.
- [ ] **Step 5:** Commit: `feat(app): overview, properties and property detail`.

### Task 10: Money and Net worth

**Files:**
- Create: `app/src/views/Money.tsx`, `app/src/views/Worth.tsx`, `app/src/forms/ValueForm.tsx`
- Test: `e2e/money.spec.ts`

**Interfaces:**
- Consumes: `pl`, `txCsv`, `worth`, `owed`, and `write.addValuation(propId, {value,date,source})`. That call updates `property.value` and `valuedAt` in one batch.
- **Profit and loss tables** group by portfolio, each in its own currency. Rows for all portfolios are converted.
- **CSV** has a `currency` column.

- [ ] **Step 1:** Write the failing e2e tests.
  - The ledger filters work.
  - "Copy as CSV" puts the header `date,property,type,category,amount,currency,note` on the clipboard.
  - Updating the value of LIS-03 to 250,000 changes net worth by €12,000.
  - The Marrakech portfolio row shows MAD on its own page and is converted on the all-portfolios view.
- [ ] **Step 2:** Run the tests and expect them to fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and expect them to pass.
- [ ] **Step 5:** Commit: `feat(app): money ledger, profit and loss, net worth and valuations`.

### Task 11: Calendar

**Files:**
- Create: `app/src/views/CalendarView.tsx`
- Test: extend `e2e/money.spec.ts`

- [ ] **Step 1:** Write the failing e2e test. In December 2026, 20 Dec shows "ALG-03 Payment" and 3 Dec shows "LIS-02 Rent overdue". Turning off "Guest stays" hides every check-in.
- [ ] **Step 2:** Implement with `monthEvents`, and the month grid and agenda from the prototype.
- [ ] **Step 3:** Run the test and expect it to pass.
- [ ] **Step 4:** Commit: `feat(app): calendar`.

### Task 12: People and access, portfolios and currencies

**Files:**
- Create: `app/src/views/Access.tsx`, `app/src/forms/PersonForm.tsx`, `app/src/forms/PortfolioForm.tsx`
- Test: `e2e/access.spec.ts`

**Interfaces:**
- Consumes:
  - `write.setRoleLevel(roleId, pf, level)`
  - `write.invite(email, roleIds)`, which also calls `sendSignInLinkToEmail`
  - `write.updateMember(uid, roles)`
  - `write.removeMember(uid)`
  - `write.savePortfolio({id?, name, currency})`
  - `write.deletePortfolio(id)`
- **Portfolios card:**
  - Shows each portfolio's name and currency, with a Dropdown of common ISO codes plus "Other" with free entry of three capital letters.
  - The currency control is disabled when `hasTx`, with the tooltip "Currency is fixed once a portfolio has transactions".
  - Delete is disabled while the portfolio has properties.

- [ ] **Step 1:** Write the failing e2e tests.
  - As the owner, set Accountant to Hidden on Porto.
  - Sign in as Helena. She sees no Porto property, and no Porto document on Documents.
  - A direct Firestore read of a Porto document in the page's context rejects with `permission-denied`.
  - Create a portfolio "London" in GBP.
  - The currency control of "Lisbon long-term" is disabled.
- [ ] **Step 2:** Run the tests and expect them to fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and expect them to pass.
- [ ] **Step 5:** Commit: `feat(app): people, roles, invites, portfolios and currencies`.

### Task 13: Documents and viewer

**Files:**
- Create: `app/src/views/Documents.tsx`, `app/src/views/DocViewer.tsx`, `app/src/forms/UploadForm.tsx`, `app/src/data/files.ts`
- Test: `e2e/documents.spec.ts`

**Interfaces:**
- Consumes:
  - `files.upload(pf, propId, file)` returns `{path,size,contentType}`
  - `files.blob(path)` returns a Blob, using `getBlob`
  - `files.remove(path)`
  - `write.addDoc`, `write.updateDoc`, `write.deleteDocs(ids)`. Deleting removes the Storage file first, then the record.
- **Viewer:**
  - Behaves as the prototype: previous and next, zoom, download, print, open in a new tab, and an edit side panel.
  - PDFs render with pdfjs-dist, one canvas per page.
  - Print uses a hidden iframe built from the blob URL.
  - Download uses an anchor `download` link with the blob.

- [ ] **Step 1:** Write the failing e2e tests.
  - Upload a PDF and a PNG, then preview each. The PDF canvas count is 1.
  - Download the PDF and check its suggested filename.
  - Rename it.
  - Bulk-select 2 documents and delete them.
  - Uploading a 26 MB file shows "One file is over 25 MB".
  - Uploading an .exe file is refused.
- [ ] **Step 2:** Run the tests and expect them to fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and expect them to pass.
- [ ] **Step 5:** Commit: `feat(app): documents with preview, download, print and bulk actions`.

### Task 14: Settings

**Files:**
- Create: `app/src/views/Settings.tsx`
- Test: `e2e/settings.spec.ts`

**Interfaces:**
- Consumes:
  - `files.uploadAvatar(file)`
  - `write.updateProfile({name, phone, displayCurrency, notif, photoPath})`
  - `updatePassword` after `reauthenticateWithCredential`
  - `updateEmail`: changing email sends a verification email through `verifyBeforeUpdateEmail`
- **Display currency** is a Dropdown of the currencies in `config/fx.rates`. EUR is first.

- [ ] **Step 1:** Write the failing e2e tests.
  - Upload a photo, and it appears in the sidebar.
  - Set the display currency to USD. Overview net worth then shows `$` and the note "Converted to USD".
  - The theme card "Dark" sets `data-theme=dark` on `<html>`, and it persists across a reload.
  - A wrong current password shows "The current password is wrong".
- [ ] **Step 2:** Run the tests and expect them to fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and expect them to pass.
- [ ] **Step 5:** Commit: `feat(app): settings with profile photo, display currency, theme and password`.

### Task 15: PWA, phone check, deploy

**Files:**
- Modify: `app/vite.config.ts` to add VitePWA with the manifest and icons.
  - Manifest: name "Keyring", `theme_color` `#0e6b68`, `background_color` `#f6f5f2`, `display` standalone.
  - Workbox: precache the app shell. No caching of Firestore traffic; Firestore persistence handles offline data.
- Create: `app/public/icons/` with 192, 512 and maskable PNGs, made from the house mark.
- Create: `README.md` covering dev, test, seed and deploy. It includes the steps the owner must do: create the project, enable Blaze, enable the Email/Password and Google providers, run `firebase use --add`, then `npm run deploy`.
- Test: `e2e/pwa.spec.ts`

- [ ] **Step 1:** Write the failing e2e test.
  - `navigator.serviceWorker.ready` resolves on the preview build.
  - The manifest link exists.
  - At a 390px viewport in dark mode, every route has `scrollWidth===390`.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run all checks and expect them to pass: `npm test && npm run test:rules && npm run e2e`.
- [ ] **Step 4:** Commit: `feat: installable PWA, phone layout checks and deploy docs`.
