#!/bin/sh
# Runs the rules suite against Google's local Firestore emulator. Never touches a real project.
cd "$(dirname "$0")" || exit 1
export FIRESTORE_JAR="${FIRESTORE_JAR:-$(ls "$HOME"/.cache/firebase/emulators/cloud-firestore-emulator-*.jar | tail -1)}"
[ -d node_modules/esbuild ] || npm ci --silent --no-audit --no-fund
[ -d "$HOME/pearl-ui/node_modules/jsdom" ] || npm i --silent --no-audit --no-fund --prefix "$HOME/pearl-ui" jsdom@26
export PEARL_UI="$HOME/pearl-ui/node_modules/jsdom"
node run-emulator.mjs > "$HOME/pearl-test.log" 2>&1
echo "EXIT $?"
grep -v "^[A-Z][a-z]* [0-9]*, 20\|WARNING\|INFO\|io.g" "$HOME/pearl-test.log" | tail -${1:-25} | cut -c1-300
