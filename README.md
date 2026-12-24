# Pearl Chicken POS

An installable ordering and branch sales pilot for Uganda. The catalogue contains 19 items priced in UGX and a selector for 18 Pearl Chicken shops. The management figures are synthetic. This is an independent proposal awaiting company approval.

[Firebase pilot](https://pearl-chicken-odoema.web.app/) · [Public sandbox](https://odoema.github.io/pearl-chicken-pos/) · [Branch directory](https://pearlchicken.com/our-shops/)

## Five-minute management walkthrough

1. Open the Firebase pilot, choose **Staff · Google** and sign in using the designated administrator account. The administrator starts with the yellow **DEMO** label. The public sandbox has no cloud sign-in.
2. Choose **Today** or **Last 7 days**, or set a custom date range. Choose two branches for a side-by-side comparison. The deterministic initial data has 863 receipts and UGX 30,680,200 on the final day. The full sample has 5,262 sales plus 111 pickup tickets. Dates roll with the presentation day in Uganda.
3. Select a branch in the ranking. Check payment mix and units sold, then export the filtered branch summary. The ranking stays national for comparison.
4. Open the branch till. Add products, simulate payment, enter cash received and open the printable receipt. Under **Daily close & receipts**, compare counted cash excluding float with expected cash. Open **Pickup queue** to move a sample ticket from received to ready.
5. Return to **Sales dashboard**. Switching to live discards the rehearsal changes. Sign out after presenting. On small screens the basket button opens till tools.

## What each workspace does

| Workspace | Storage | Access |
| --- | --- | --- |
| Repository root on Pages | Device-local sandbox | Public, simulated checkout |
| Firebase shop | Menu cached by service worker | Public, user sends pickup SMS |
| Administrator demo | Read-only Firestore snapshots and temporary in-memory edits | Administrator only |
| Live staff till | Firestore sales and pickup tickets | Assigned Google account or administrator |

Live sales are append-only through the client. Opening the dashboard in live mode reads up to seven days of sales and the current open queue. Refresh for changes. Live receipts and operational writes require connectivity. The staff queue shows the latest 50 tickets. A pickup status change does not create a sale. SMS requests must be entered by staff.

## Accounting

[Accounting walkthrough, posting rules and reconciliation checks](pilot/ACCOUNTING.md) · Administrator only. Demo figures are illustrative. EFRIS is export-only.

## Inventory and analytics
Use the branch stock heatmap, sales columns, payment doughnut and product bars to explore performance. Open **Manage stock** for batch quantities, expiry dates, low-stock thresholds, receipts and completed transfers. Administrators can rehearse all operations in demo mode. Live stock begins empty. See the [inventory walkthrough](pilot/README.md#inventory-walkthrough) for setup and tests.

Use **Receipts & journal** to find receipts or export a balanced sales and cost journal. See the [analysis guide](pilot/README.md#interactive-analysis-and-documents) for filter definitions and accounting limitations.

## Reporting definitions

- Sales are recorded gross UGX. Average basket is gross divided by receipt count. Payment shares reflect amounts, rounded to whole percentages.
- Date ranges include both endpoints in East Africa Time. Use the filter chips to remove individual selections. Queue counts include open tickets regardless of date.
- Top products count units by product and package weight. The CSV summary follows the current branch and period. Daily close exports individual receipts with UTC timestamps.
- Cash variance is counted cash excluding float less recorded cash sales. Open Accounting for supplier bills, expenses, settlements, VAT and financial reports.

## Deployment and source

See [the Firebase setup guide](pilot/README.md) for configuration, data paths, checks, deployment and limitations. The root files serve the original standalone Pages sandbox. Change the cloud application under `pilot/live` and `pilot/cloud.js`. The two builds serve different purposes.

## Before using real transactions

Confirm all prices, weights, branch contacts and merchant codes with management. Spring Bag, Spring Plate, Standard Bag, Muchomo Bag and Soup Pack are estimates. Photos are illustrative. Branding belongs to its respective owners. Validate the reconciliation workflow, independent price checks, staff permissions, privacy, backups and local accounting requirements before commercial rollout. No ERP or payment provider integration is implied.


