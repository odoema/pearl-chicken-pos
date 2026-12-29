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

Stop if any command fails. The 85 rules simulations require the Firebase Rules API. The seed and test utilities use the pinned firebase-tools package and its signed-in account. The seed writes all 18 managementDemo documents in a single create-only commit and then compares them with the source. An existing snapshot prevents overwrite. The administrator starts in demo mode so seed before presenting.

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

Google sign-in persists locally. A saved open till can resume for up to 16 hours, subject to authentication and access checks on reconnect. Sign out on shared devices. The owner assigns accounts through **Switch to live → Open till → Manage branch**. Each assignment replaces the previous one.

See the [release guide](RELEASE-25.md) for all roles and [verification results](EMULATOR-RESULTS.md) for the tested scope.

- `staff/{email}` stores one role and branch. Existing assignments without a role default to cashier. Manager, finance, director and auditor have network responsibilities. Cashier, supervisor, dispatch, quality and rider work at their assigned branch.
- `briefings/current` stores the latest published summary. `shipments/{id}` stores branch handovers.
- `retailIntelligence/{key}` stores operations by shop and month. Each save atomically creates a corresponding immutable `operationHistory/{key}_{revision}` snapshot. Reload old clients before saving.
- approvals, deposits, prices and catalogue/current support two-person approvals and published prices. See [roles](REGISTER.md#roles-and-approvals). Only catalogue/current is public.
- control/access is a read-permission check for administrator status. The document need not exist.
- branches/{branch}/sales/{id} holds a receipt, items, method, staff UID and server timestamp. Staff can read and create only in their assigned branch.
- `branches/{branch}/orders/{id}` contains the private pickup. For coded pickups, `pickupStatus/{code}` mirrors only branch, status and update time. A code allows a single lookup. Public listing and writes are denied.
- merchants/{branch} exposes only merchant codes via individual reads. Leave codes blank until confirmed. Wallet links open the operator menu. Never collect PINs or infer settlement from a dial action.
- managementDemo/{branch} stores one synthetic JSON snapshot per branch. The owner, manager and finance roles can read it. Browser writes are denied.

## Verification and recovery

For an existing project, skip seeding. Back up first, verify the owner and compare live rules before publishing the matching rules and Hosting build. See [backup and recovery](OPERATIONS.md#recalls-storage-and-backups). Keep the placeholder in the repository for emulator tests.

Verify that a cashier cannot switch branches, a director cannot read individual receipts and an auditor cannot change saved revisions. Check that unassigned accounts are denied. Reconcile queued payments before handing over a device.

The public demo uses a separate code path at the repository root. Never put service credentials in either build. For production, enforce totals server-side, add audited corrections, monitor quotas and define retention and recovery procedures.

## Inventory walkthrough

The administrator dashboard starts in demo mode. The rolling seven-day receipts determine each product's starting demand. The inventory module builds a repeatable snapshot for all 18 branches with 19 product and weight combinations each, 18 completed transfers and separate batches. Demo edits reset on exit or sign-out. Live inventory starts empty.

1. Click **Low stock**, **Expiring in 0–3 days** or **Expired**. Each count opens a filtered list. Search by product or lot. The threshold counts sellable packs per branch and product. Expired packs are excluded.
2. Choose **Manage** to receive stock, change the threshold, record a write-off or confirm a completed transfer. Check the printed expiry date and product label. For transfers, confirm after physical receipt. Both branches change in one transaction. There is no in-transit state.
3. Open the till and sell a product. Stock is checked before payment and again at commit. A receipt and its deductions are saved together. The earliest eligible expiry is used first, including the labelled expiry date in Kampala time. Operators remain responsible for condition, storage and earlier withdrawal. A basket can touch up to 24 lots. A pickup ticket alone never reduces stock.
4. Return to the dashboard and select a row of the stock heatmap. The available and expiry figures always reflect current stock, regardless of sales period. Select **Movements** for recent receipts, transfers, write-offs and threshold edits. Sale deductions are listed on the sales receipts.

### Technical notes

- Run `node inventory-test.mjs` from the pilot folder. The module tests earliest-expiry allocation, insufficient and expired stock, transfer conservation and demo coverage. Run `node rules-test.cjs` against a configured project for 85 authorization cases.
- `inventory/{branch}` holds batch metadata, counts, reorder thresholds and the latest 60 management movements. `inventoryEvents/{id}` records administrator movements. Staff read their assigned branch and can reduce quantities only with a linked sale. Administrator operations are trusted. Before high-volume rollout, load-test branch document contention and size and move validation of prices, dates and batch allocations to trusted server code.
- Alerts appear in the app. Offline cash receipts are provisional. Reconnect and check daily close before retrying a payment.


## Interactive analysis and documents

The dashboard opens on the last seven days. Dates are inclusive in Africa/Kampala time. Select From and Through then Apply dates. Today and Last 7 days are shortcuts. Demo data covers the rolling seven-day window. Live data is read for the selected dates, so large ranges consume more Firestore reads. Charts filter the loaded data locally. Refresh retrieves current records.

Choose Branch and Compare with for side-by-side totals. Selecting the second branch first uses the current till as the first branch, or the first other branch if necessary. Select either comparison card to focus. Select a day, a payment segment or legend, a product, a stock alert or a branch row. Clear individual chips or Reset filters. Sales focuses the leading branch, Receipts selects multi-unit baskets, Average basket freezes a minimum at the displayed average, and Open pickups limits results to branches with active tickets. The ranking retains national context.

Product and stock selections match whole receipts containing an eligible item. Product bars show all units in those baskets. Stock is current, never reconstructed for old dates. Queue figures refer to current open orders. When date or payment filters narrow the receipt set, current indicators are limited to branches with matching sales.

**Receipts & journal** lists up to 50 most recent matches. Search by ID or branch for older receipts. Export includes all matching receipts. Each sale contributes to the general ledger, including tax and batch cost entries. See [Accounting](ACCOUNTING.md) for details. Balancing does not verify collection, costs, tax, profitability or statutory compliance. There is no automatic tax invoice or fiscal integration. Print or Save PDF through the browser. Use Pickup queue for pickup tickets and Inventory → Recent movements for stock documents.

Run `node roles-test.mjs` and `node cash-counter-test.mjs` for the till, roles, prices and pickups, and `sh cloudtest.sh` in Google Cloud Shell for the security rules.

Run `node analytics-test.mjs` in this directory to check date boundaries, branch comparison, product and inventory filters, empty periods and balanced gross sales entries.

See [Register setup and checkout](REGISTER.md) before using the new till. All tills must reload and open a shift before taking payments.

## Biyinzika Retail Intelligence

[Operations guide, simulation script, data boundaries and test commands](OPERATIONS.md)
