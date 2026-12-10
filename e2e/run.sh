#!/bin/sh
# Runs Playwright against fresh emulators, one emulator session per spec file so seeds and wipes in one
# file can't leave triggers running into the next: e2e/run.sh [spec files] [playwright args]
cd "$(dirname "$0")/.."
npm run build -w functions >/dev/null || exit 1
node scripts/test-config.mjs
# The seed fires hundreds of triggers at once and the emulator starts a worker process for each one it can't
# reuse; under load some take longer than its default 30 s to start ("Failed to load function").
export FUNCTIONS_DISCOVERY_TIMEOUT=120
files="" args=""
for a in "$@"; do case "$a" in *.spec.ts) files="$files $a" ;; *) args="$args '$a'" ;; esac; done
[ -n "$files" ] || files=$(ls e2e/*.spec.ts)
status=0
for f in $files; do
  npx firebase --config firebase.test.json emulators:exec --only auth,firestore,storage,functions "npx playwright test $f $args" || status=1
done
exit $status
