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
5. **Point this folder at the project.** The alias is "prod" so that `npm run dev` keeps using the practice emulators (`demo-keyring`) and never touches real data:
   ```sh
   npx firebase login
   npx firebase use --add      # pick the project, then give it the alias "prod"
   npx firebase apps:create WEB Keyring --project prod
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

   Then let Storage read Firestore. The Storage rules look up each person's access level in Firestore, and Google refuses every upload until Storage has this role. `firebase deploy` only offers to grant it when it runs in a terminal and the Storage rules have changed, never from GitHub:
   ```sh
   N=$(gcloud projects describe YOUR-PROJECT --format='value(projectNumber)')
   gcloud projects add-iam-policy-binding YOUR-PROJECT --condition=None \
     --member serviceAccount:service-$N@gcp-sa-firebasestorage.iam.gserviceaccount.com --role roles/firebaserules.firestoreServiceAgent
   ```
8. **Sign in straight away.** Open your site, choose **Create one**, and sign up with your own email and a password. The first person to sign in becomes the Owner, with Full access on everything, and the workspace starts with one portfolio, "My properties", in euros. Then add everyone else from **People and access** with **Add person** (see below).

If a deploy stops with "Ruleset is too complex to compile", run it again: Google's rules service sometimes times out and reports it that way, even for small rule files. On a brand-new project, the first deploy of the server functions can also fail while Google finishes setting up; wait a few minutes and run it again.

After a code change, run `npm run deploy` again. Installed copies of the app update themselves the next time they're opened.

## Automatic deploys

Every push to `main` on GitHub runs `.github/workflows/deploy.yml`: it builds, runs the unit and security-rules tests, and deploys to Firebase only if they pass. The browser tests (`sh e2e/run.sh`) stay local; run them before pushing a big change. Follow a run under the repository's **Actions** tab.

GitHub logs in to Google without a stored key. Set this up once, in Google Cloud Shell (console.cloud.google.com, the `>_` icon):

```sh
P=keyring-88c5e; REPO=youssefaitlhaj/keyring; SA=github-deploy@$P.iam.gserviceaccount.com
N=$(gcloud projects describe $P --format='value(projectNumber)')
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com --project $P
gcloud iam service-accounts create github-deploy --display-name "GitHub deploy" --project $P
for r in firebase.admin cloudfunctions.admin run.admin artifactregistry.admin cloudscheduler.admin eventarc.admin iam.serviceAccountUser serviceusage.serviceUsageConsumer serviceusage.serviceUsageViewer; do
  gcloud projects add-iam-policy-binding $P --member serviceAccount:$SA --role roles/$r --condition=None -q > /dev/null
done
gcloud iam workload-identity-pools create github --location global --display-name GitHub --project $P
gcloud iam workload-identity-pools providers create-oidc github --location global --workload-identity-pool github --project $P \
  --issuer-uri https://token.actions.githubusercontent.com \
  --attribute-mapping google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref \
  --attribute-condition "assertion.repository=='$REPO' && assertion.ref=='refs/heads/main'"
gcloud iam service-accounts add-iam-policy-binding $SA --project $P --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/github/attribute.repository/$REPO"
```

Then, in the repository's **Settings › Secrets and variables › Actions › Variables**, set `GCP_WIF_PROVIDER` to `projects/<project number>/locations/global/workloadIdentityPools/github/providers/github` and `GCP_DEPLOY_SA` to `github-deploy@keyring-88c5e.iam.gserviceaccount.com`. Only pushes to `main` of this repository can deploy.

## Adding people

Admins (people with Full access on every portfolio, such as the Owner) add people from **People and access**, using **Add person**. Tick the roles the person gets, then choose how they sign in:

- **Email them a sign-in link.** Keyring emails an invitation. The person opens it, or signs in with Google using that address, and their roles apply.
- **Set a password now.** The account is created at once, with the email as the username and the password you type, which you pass on to them. Leave **Ask them to choose their own password when they first sign in** ticked, and they must replace it before they can see anything. If they forget their password later, **Forgot password** on the sign-in screen emails them a reset link.

An email that already has a Keyring sign-in can't get a second account. Invite it instead, so the person keeps their own password.

## Currencies

Each portfolio keeps its money in its own currency. You can change a portfolio's currency until its first transaction is recorded. Totals across portfolios are converted into each person's display currency, which they set in **Settings**, using rates from [exchangerate-api.com](https://www.exchangerate-api.com). The rates are refreshed every day at 06:00 Lisbon time. If a refresh fails, the previous day's rates stay in use. A portfolio whose currency has no rate is left out of the totals, and a note names it.

## Alerts

Each person can turn on alerts in **Settings**, once per phone or computer. Every morning at 08:00 Lisbon time, Keyring sends a notification about guest check-ins, rent that didn't arrive, payments due to developers and documents about to expire. The switches under **Notifications** choose which of these each person gets. Alerts only mention portfolios that person can see, and never archived ones. More than three on the same morning arrive as a single summary.

- Alerts need the app online, with Cloud Messaging switched on in the Firebase console. They don't work on the emulators.
- On iPhone, alerts only work in the installed app: open Keyring in Safari, tap Share, then Add to Home Screen.
- Signing out turns this device's alerts off.

## Languages

Keyring is in English and French. Each person picks a language in **Settings**, and it follows them to their other devices. Before signing in, the app uses the browser's language. Names, notes and categories people type themselves are not translated.

## Not in this version

- **Email notifications.** The switches in Settings are saved, but no emails are sent yet. Sending needs a mail provider.
- **Importing** from Airbnb or from banks.
