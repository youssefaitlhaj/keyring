#!/bin/sh
# Runs Playwright against fresh emulators: e2e/run.sh [playwright args]
set -e
cd "$(dirname "$0")/.."
npm run build -w functions >/dev/null
exec npx firebase emulators:exec --only auth,firestore,storage,functions "npx playwright test $*"
