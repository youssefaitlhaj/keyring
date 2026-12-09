# Keyring 1.1: navigation, forms, portfolios, property types, French, synced settings, notifications

Builds on `2026-12-07-keyring-pwa-design.md`. Everything there still holds unless changed here.

## Why

The owner has used the first version and asked for nine changes. Most remove friction:
- the page should open at the top
- forms should say clearly what's missing
- settings should follow the person across devices
- a "Components" link shouldn't confuse people

Three add capability:
- moving a property between portfolios, and archiving portfolios
- a property type, from a list the owner can edit
- alerts on the phone or computer for what's coming up

French opens the app to French-speaking partners and family.

## Decisions taken by the owner (9 Dec 2026)

- **Moving a property between currencies converts every amount at the day's rate.** This covers price, value, loan, payments, past transactions, stays and valuations. The person sees the converted figures before confirming.
- **Notifications are phone and browser alerts**, using Firebase Cloud Messaging. No in-app bell, no email.
- **Archiving makes a portfolio read-only and leaves it out of totals.** Its data stays readable and it can be restored.

## The changes

1. **Scroll to top.** Every change of page (section, property, tab of another page) starts at the top. Going back keeps the browser's own scroll position.
2. **"Components" link removed** from the menu. The `/ui` page stays for development only.
3. **Required fields.** Each form marks which fields are required. On submit, every empty required field gets a red border (`aria-invalid`), and the message at the bottom reads "Fill in the required fields". This covers text fields, dropdowns and date pickers. A field's border goes back to normal as soon as it's filled. Specific checks, such as a valid email or at least 10 characters, still show their own message once nothing required is empty.
4. **Move a property to another portfolio.**
   - It's an action on the property page. It needs Full on both portfolios.
   - A server function moves the property, its transactions, stays, documents, valuations and stored files in one go.
   - When the currencies differ, it converts every amount using the stored rates. If the rates don't include both currencies, the move is refused.
   - Both portfolios' property counts update, and the target's "has transactions" flag is set if needed. Totals follow, because they are computed from the records.
   - The property keeps its code; codes stay unique by the existing rule.
   - The change log records the move.
5. **Manage portfolios.** On People and access, a portfolio can be added, renamed, changed in currency (until it holds amounts), archived, restored, or deleted when it's empty.
   - **Archived portfolios:**
     - They're listed under "Archived" and offered in the portfolio picker as a separate group.
     - "All portfolios" excludes them, so Overview, Money, Net worth, the calendar, Documents counts and notifications leave them out.
     - Opened on their own, they show their data, documents and files read-only.
     - The rules refuse every write into an archived portfolio. The exceptions are restoring it (admins only) and reading.
   - **Deleting** stays refused while a portfolio holds properties. The message says to move or delete them first.
6. **Property types.**
   - Every property has a type. The starting list is Apartment, House, Villa, Shop, Office, Land, Garage and Building, and the seed gives each sample property one.
   - Admins manage the list in Settings, in a "Property types" card: add, rename, remove. A type in use by a property you can see can't be removed; one used only in portfolios hidden from you shows as "No type" after removal.
   - The type shows on cards and the property page. The Properties page can filter by it, and it's a column in the CSV.
7. **French.**
   - Every screen, form, message, toast and email-free notification is available in French. Dates use French month names, and numbers use French formatting (1 234,56 €).
   - The language follows the device the first time, and can be changed in Settings. That choice syncs (item 8).
   - The change log keeps entries in the language they were written in.
8. **Settings sync across devices.**
   - Theme, language, display currency and notification choices live in the person's member record.
   - A local copy is kept only so the first screen paints in the right theme before sign-in finishes.
   - A change on one device reaches the others while they're open.
9. **Notifications.**
   - **Turning them on:** in Settings, "Alerts on this device" asks the browser for permission and registers the device. A person can register several devices and turn any one off.
   - **The daily job:** every morning at 08:00 Lisbon time, a scheduled function picks each person's items for today and tomorrow, from the portfolios they can see that aren't archived. The kinds are:
     - check-ins
     - rent not received
     - payments due to developers
     - documents about to expire
     - the weekly summary, on Mondays
   - **The rest of the job:** it honours each person's switches, sends one alert per item (grouped when there are more than three), and removes device registrations Firebase reports as gone.
   - **Delivery:** tapping an alert opens the matching page. Alerts are written in each person's language.
   - **iPhone:** alerts need Keyring added to the home screen (iOS 16.4 or later). Settings says so when it detects an iPhone browser tab.

## Non-goals

- No in-app notification bell, and no email sending.
- No change to how access levels work.
- No new currencies beyond the stored rates.
- Codes aren't renumbered when a property moves.
- Translating the change log's old entries is out of scope.

## Anti-goals

- **An archived portfolio must never count in totals,** and must never be writable by a stale client.
- **A move must never leave records split across two portfolios.** That means records left in the old one, or files under the old path.
- **Alerts must never mention a portfolio the person can't see.**

## What's left to the builder

- **French translations:** use plain, natural French. The wording should match the English copy rules: sentence case, no exclamation marks, short labels.
- **Screens:** layout of the move dialog and the types card, following the existing dialogs and cards.
- **The required-fields mechanism:** how forms declare it, as long as every form uses one mechanism.
