#!/bin/sh
# Runs Playwright against fresh emulators, one emulator session per spec file so seeds and wipes in one
# file can't leave triggers running into the next: e2e/run.sh [spec files] [playwright args]
cd "$(dirname "$0")/.."
npm run build -w functions >/dev/null || exit 1
files="" args=""
for a in "$@"; do case "$a" in *.spec.ts) files="$files $a" ;; *) args="$args '$a'" ;; esac; done
[ -n "$files" ] || files=$(ls e2e/*.spec.ts)
status=0
for f in $files; do
  npx firebase emulators:exec --only auth,firestore,storage,functions "npx playwright test $f $args" || status=1
done
exit $status
