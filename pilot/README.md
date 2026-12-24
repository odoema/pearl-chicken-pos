# Firebase pilot setup

Use a separate Firebase Spark project with a registered web app, Google sign-in, Hosting and the default Firestore database in locked mode. Add the hosting domain to Authentication authorized domains. Do not enable billing for this pilot. Quotas can stop requests. Monitor [Firestore usage](https://firebase.google.com/docs/firestore/quotas), especially if many users refresh seven-day reports.

## Build

Run from this directory with Node.js 22 or later, npm and an authorized Firebase CLI login. The commands below use PowerShell.

```powershell
npm ci
npx firebase login
$env:FIREBASE_PROJECT = "your-project-id"
npx esbuild cloud.js --bundle --minify --outfile=live/cloud.js
node --check live/app.js
node seed.cjs
```

The last command checks synthetic totals locally without writing. Before deploying, replace the placeholder owner address in firestore.rules and rules-test.cjs with the verified Google address of your administrator. Adjust the test's owner comparison to match. Keep the configured copies private. A browser cannot set its own role. Do not commit account secrets, environment files or private deployment settings.

```powershell
node rules-test.cjs
npx firebase deploy --only firestore:rules --project $env:FIREBASE_PROJECT
node seed.cjs --publish
npx firebase deploy --only hosting --project $env:FIREBASE_PROJECT
```

Stop if any command fails. The 26 rules simulations require the Firebase Rules API. The seed and test utilities use the pinned firebase-tools package and its signed-in account. The seed writes all 18 managementDemo documents in a single create-only commit and then compares them with the source. An existing snapshot prevents overwrite. The administrator starts in demo mode so seed before presenting.

## Code map

| Path | Responsibility |
| --- | --- |
| live/index.html, live/app.js | Storefront, catalogue, branch selector, basket, pickup and till |
| cloud.js | Google sign-in, role detection, reporting, dashboard, admin settings and demo isolation |
| live/cloud.js | Compiled browser bundle. Rebuild after editing source |
| live/dashboard.css | Responsive management view |
| live/sw.js, live/app.webmanifest | Offline menu and installation. Increment cache version after asset changes |
| firestore.rules, rules-test.cjs | Server authorization policy and Firebase Rules tests |
| api.cjs, seed.cjs | Operator-only CLI utilities. Never place in live |
| firebase.json | Hosting serves only live. Firebase supplies /__/firebase/init.json |

## Access model

Google authentication uses memory-only sessions. A reload signs staff out. The admin opens **Switch to live → Open till → Manage branch** to assign or revoke a Google email and enter confirmed public merchant codes. Each assignment replaces the previous branch. Staff cannot change assignments. Sign out on shared devices.

- staff/{email} holds a branch name. Only administrators can list and manage assignments. A verified staff account can read its own assignment.
- control/access is a read-permission check for administrator status. The document need not exist.
- branches/{branch}/sales/{id} holds a receipt, items, method, staff UID and server timestamp. Staff can read and create only in their assigned branch.
- branches/{branch}/orders/{id} holds a pickup. Staff can create and change only its status after creation.
- merchants/{branch} exposes only merchant codes via individual reads. Leave codes blank until confirmed. Wallet links open the operator menu. Never collect PINs or infer settlement from a dial action.
- managementDemo/{branch} stores one synthetic JSON snapshot per branch. Only the verified admin can read it. Browser writes are denied.

## Verification and recovery

Test an unassigned account, a branch staff account and the administrator before rollout. Check that staff cannot select another branch, that a demo sale disappears after sign-out and that real records are unchanged. Reconcile any uncertain sale against daily close before retrying. Use Firebase Hosting release history for rollback and redeploy the previous reviewed rules separately if needed. Removing demo access from rules hides snapshots without deleting any data.

The public demo uses a separate code path at the repository root. Never put service credentials in either build. For production, enforce totals server-side, add audited corrections, monitor quotas and define retention and recovery procedures.
