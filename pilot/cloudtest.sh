#!/bin/sh
# Runs the rules suite against Google's local Firestore emulator. Never touches a real project.
cd "$(dirname "$0")" || exit 1
jar=/tmp/cloud-firestore-emulator-v1.22.0.jar
if [ -z "$FIRESTORE_JAR" ]; then
 unzip -tq "$jar" >/dev/null 2>&1 || curl -fsSL --retry 5 --retry-all-errors -C - -o "$jar" "https://storage.googleapis.com/firebase-preview-drop/emulator/$(basename "$jar")" || { df -h "$HOME" /tmp; exit 1; }
 export FIRESTORE_JAR="$jar"
fi
[ -d node_modules/esbuild ] || npm ci --silent --no-audit --no-fund
[ -d "$HOME/pearl-ui/node_modules/jsdom" ] || npm i --silent --no-audit --no-fund --prefix "$HOME/pearl-ui" jsdom@26
export PEARL_UI="$HOME/pearl-ui/node_modules/jsdom"
node run-emulator.mjs > "$HOME/pearl-test.log" 2>&1
echo "EXIT $?"
grep "^FAIL\|^PROBE\|^PASS\|^[A-Za-z]*Error\|^EXIT\|at async file\|expected\|actual\|io.grpc.StatusRuntimeException: [A-Z_]*: [^e]" "$HOME/pearl-test.log" | grep -v "^PASS [A-Z][a-z ]*$\|PERMISSION_DENIED" | tail -${1:-22} | cut -c1-260
