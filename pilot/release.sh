#!/bin/sh
# Run in Google Cloud Shell. "sh release.sh" backs up and compares the live rules. "sh release.sh go" also publishes.
# The owner is the signed-in Google account, and must already be the owner in the live rules.
set -e
cd "$(dirname "$0")"
P=pearl-chicken-odoema
OWNER=$(gcloud config get account 2>/dev/null)
T=$(gcloud auth print-access-token)
api(){ curl -fsS -H "Authorization: Bearer $T" -H "x-goog-user-project: $P" "https://firebaserules.googleapis.com/v1/$1"; }
B="$HOME/rules-backup-$(date +%Y%m%d-%H%M%S).rules"
S=$(api "projects/$P/releases/cloud.firestore" | jq -r .rulesetName)
api "$S" | jq -r '.source.files[0].content' > "$B"
test -s "$B"
echo "BACKUP $B $(wc -l < "$B") lines, from $S"
grep -q "'$OWNER'" "$B" && echo "OWNER matches live rules" || { echo "OWNER $OWNER is not the live owner. Stopped."; exit 1; }
W=$(mktemp -d)
git show fbdf97d:pilot/firestore.rules | sed "s/owner@example.invalid/$OWNER/" > "$W/expected.rules"
if diff -Bbq "$W/expected.rules" "$B" >/dev/null; then echo "DRIFT none: live rules equal the last reviewed version"; else echo "DRIFT found:"; diff -Bb "$W/expected.rules" "$B" | head -20; [ "$FORCE" ] || exit 1; fi
cp -r live firebase.json "$W/"
sed "s/owner@example.invalid/$OWNER/" firestore.rules > "$W/firestore.rules"
if grep -q example.invalid "$W/firestore.rules"; then echo "Placeholder left. Stopped."; exit 1; fi
echo "COMMIT $(git rev-parse --short HEAD) $(git status --porcelain -uno | wc -l) local changes"
[ "$1" = go ] || { echo "READY"; exit 0; }
node backup.mjs save
cd "$W" && firebase deploy --only firestore:rules,hosting --project "$P" --non-interactive
