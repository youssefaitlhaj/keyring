# Keyring

A web app you can install on a phone or computer for managing rental properties: what each one earns and costs, what it's worth, its documents, and who may see or change each portfolio. It runs on Firebase: Auth, Firestore, Storage, Functions and Hosting.

- `app/` is the React app (Vite).
- `shared/` holds money, dates and the calculations that both the app and the functions use.
- `functions/` computes access, keeps counters, writes the change log, refreshes exchange rates and handles sign-up and invites.
- `firestore.rules` and `storage.rules` are the security boundary. Hidden means hidden, for documents too.

## Run it on your machine

You need Node 22 or later and Java 21 or later, because the Firebase emulators need Java.

```sh
npm install
npm run dev          # emulators (Auth, Firestore, Storage, Functions) and the app at http://localhost:5173
npm run seed         # in a second terminal: sample portfolios, properties, money and documents
```

The seed resets the emulators. You can then sign in as any of these people, all with the password `keyring-dev-1`:

| Email | Roles |
|---|---|
| owner@example.com | Owner, Full on every portfolio |
| ines.costa@example.com | Co-owner |
| rui@example.com | Property manager and Holiday host |
| helena.duarte@example.com | Accountant, View only |
| tiago@example.com | Holiday host |

The emulator UI is at http://localhost:4000. The design prototype the app follows is `prototype/v2/index.html`.

## Tests

```sh
npm test             # money, numbers, calendar, CSV, access and function logic (Vitest)
npm run test:rules   # Firestore and Storage rules against the emulators
npm run e2e          # browser tests; each spec file gets fresh emulators
sh e2e/run.sh e2e/money.spec.ts -g calendar   # one file, one test
```

The browser tests use Playwright's Chromium. If it isn't installed, run `npx playwright install chromium`.

## Put it online

Do these once, in this order:

1. **Create the project.** Go to https://console.firebase.google.com and add a project. Google Analytics isn't needed.
2. **Turn on the Blaze plan.** Functions need it. Usage for a handful of people stays within the free allowance. Set a budget alert anyway.
3. **Turn on sign-in.** Under Authentication, then Sign-in method, enable:
   - **Email/Password**, including "Email link (passwordless sign-in)", which invitations use
   - **Google**

   Under Settings, then Authorized domains, add your own domain if you'll use one.
4. **Create the databases.** Create a Firestore database and a Storage bucket in production mode. The rules deploy in step 6. Pick a location near you, such as `eur3` or `europe-west1`.
5. **Point this folder at the project:**
   ```sh
   npx firebase login
   npx firebase use --add      # pick the project, then give it the alias "default"
   ```
6. **Deploy:**
   ```sh
   npm run deploy              # builds, then deploys rules, indexes, functions and hosting
   ```
7. **Let the browser read stored files.** The document viewer and downloads fetch files straight from Storage, and the bucket refuses that until it allows your site. In `storage.cors.json`, replace `YOUR-PROJECT` with your project id, and add your own domain if you use one. Then run:
   ```sh
   gcloud storage buckets update gs://YOUR-PROJECT.firebasestorage.app --cors-file=storage.cors.json
   ```
   The bucket name is shown at the top of Storage in the console.
8. **Sign in straight away.** The first person to sign in becomes the Owner, and the workspace starts with one portfolio, "My properties", in euros. Invite everyone else from **People and access**. Each invite emails a sign-in link, and invited people can also sign in with Google using the invited address.

After a code change, run `npm run deploy` again. Installed copies of the app update themselves the next time they're opened.

## Currencies

Each portfolio keeps its money in its own currency. You can change a portfolio's currency until its first transaction is recorded. Totals across portfolios are converted into each person's display currency, which they set in **Settings**, using rates from [exchangerate-api.com](https://www.exchangerate-api.com). The rates are refreshed every day at 06:00 Lisbon time. If a refresh fails, the previous day's rates stay in use. A portfolio whose currency has no rate is left out of the totals, and a note names it.

## Not in this version

- **Email notifications.** The switches in Settings are saved, but no emails are sent yet. Sending needs a mail provider.
- **Importing** from Airbnb or from banks.
