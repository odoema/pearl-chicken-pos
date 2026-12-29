# Biyinzika Retail Intelligence

Biyinzika Retail Intelligence is an independent retail pilot for Pearl Chicken. Version 25 covers 18 simulated locations. The catalogue has 23 variants, including four packs held off sale until a manager sets a price. Confirm the actual outlet list and prices before rollout.

[Open the Firebase pilot](https://pearl-chicken-odoema.web.app/?pilot=25) · [Public ordering sandbox](https://odoema.github.io/pearl-chicken-pos/) · [Operations guide](pilot/OPERATIONS.md) · [Register guide](pilot/REGISTER.md)

## Version 25

| Goal | Where to start |
| --- | --- |
| Review performance across branches | Refresh Sales overview and publish a dated, read-only [director briefing](pilot/RELEASE-25.md#owner-setup). |
| Investigate cash and inventory exceptions | Open Retail operations for cash less verified deposits, low stock, approaching expiry and quarantine totals. |
| Receive a shipment | Use the [shipment desk](pilot/OPERATIONS.md#live-shipments) to record requests, allocation, dispatch and acceptance. Post inventory separately. |
| Track a pickup | Send a request by SMS or WhatsApp and keep its private code. [Staff acknowledgement](pilot/REGISTER.md#public-orders) enables status tracking. |
| Review controls | Inspect saved operations revisions as Auditor or run a [journal rehearsal](pilot/ACCOUNTING.md#journal-rehearsal) before exporting. |

[Release guide](pilot/RELEASE-25.md) · [Test results](pilot/EMULATOR-RESULTS.md) · [Build and recovery](pilot/README.md)

## Management demonstration

1. Choose **Staff · Google** with an authorised administrator account. Confirm the yellow **DEMO** indicator. Public Pages has no cloud sign-in. Sign out to discard simulated changes.
2. In **Sales overview**, select **Last 7 days**, compare Mukono with Bukoto and review sales, payment mix, stock and expiry. The initial seven-day sample has 5,262 receipts. Dates roll with East Africa Time.
3. In the Mukono till, open a shift with UGX 10,000. Scan PC001 twice, simulate UGX 30,000 cash against UGX 28,600 and check UGX 1,400 change. With no other cash movements, the closing count including float is UGX 38,600.
4. Return to **Sales dashboard** and open **Retail operations**. Follow a deposit from submission to manual verification. In **Demand & dispatch**, request 20 packs, allocate 18 and accept 17. Show the delivery exception before reviewing the stock receipt.
5. In **Accounting**, trace the journal and branch result. In **Data exchange**, review CSV exports with Finance. Never post simulated records to a production system.

## Operations directory

| Area | What to explore |
| --- | --- |
| Performance | Gross contribution, daily targets and deposit differences |
| Supply and quality | Demand forecasts, replenishment, dispatch, temperature logs, weight differences and batch recalls |
| Customers | Rider collections, wholesale credit limits, outstanding invoices and complaints |
| Administration | Location profiles, separate till activation and suspension, and agricultural bookings |
| Data exchange | Power BI sales and stock CSVs, operations history and mapped Business Central journal staging |

## Proposed 30-day evaluation

Use two representative shops and one dispatch contact. In days 1–7, agree controls and baseline close times. In days 8–21, replay approved redacted cases alongside existing records. In days 22–30, Finance reconciles the sample and management decides whether to stop, revise or extend. Keep the existing ledger authoritative. The [operations guide](pilot/OPERATIONS.md) explains demo data, limitations and regression tests.

## What each workspace does

| Workspace | Storage | Access |
| --- | --- | --- |
| Repository root on Pages | Device-local sandbox | Public, simulated checkout |
| Firebase shop | Cached menu and optional device-local basket | Public requests and individual status lookups |
| Management demo | Read-only Firestore snapshots and temporary in-memory edits | Owner, manager and finance |
| Live staff till | Firestore sales and pickup tickets | Cashier at assigned branch, manager or owner |

Live sales are append-only through the client. Opening the dashboard in live mode reads the selected sales period and the current open queue. Refresh for changes. Confirmed receipts and operational writes require connectivity. An already open shift can queue provisional offline cash receipts. Reconnect on the same device and clear all pending sales before closing. The staff queue shows the latest 50 tickets. A pickup status change does not create a sale. SMS requests must be entered by staff.

## Operational limits

Operations use a 480,000-byte limit per shop and month. Each save also stores a protected revision. Monitor reads and storage before expanding. Active holds block online sales and transfers of affected batches. Quarantine stock physically and inform offline tills immediately. Mobile money verification remains manual and Microsoft integrations use files.

## Accounting

[Accounting walkthrough, posting rules and reconciliation checks](pilot/ACCOUNTING.md) · Owner and Finance. Demo figures are illustrative. EFRIS stays in demo and export mode.

## Inventory and analytics
Use the branch stock heatmap, sales columns, payment doughnut and product bars to explore performance. Open **Manage stock** for batch quantities, expiry dates, low-stock thresholds, receipts and completed transfers. Administrators can rehearse all operations in demo mode. Live stock begins empty. See the [inventory walkthrough](pilot/README.md#inventory-walkthrough) for setup and tests.

Use **Receipts & journal** to find receipts or export a balanced sales and cost journal. See the [analysis guide](pilot/README.md#interactive-analysis-and-documents) for filter definitions and accounting limitations.

## Reporting definitions

- Sales are recorded gross UGX. Average basket is gross divided by receipt count. Payment shares reflect amounts, rounded to whole percentages.
- Date ranges include both endpoints in East Africa Time. Use the filter chips to remove individual selections. Queue counts include open tickets regardless of date.
- Top products count units by product and package weight. The CSV summary follows the current branch and period. Daily close exports individual receipts with UTC timestamps.
- Shift variance equals counted cash minus opening float and gross cash receipts, plus recorded petty cash payouts. Investigate deposit timing separately.

## Deployment and source

See [the Firebase setup guide](pilot/README.md) for configuration, data paths, checks, deployment and limitations. The root files serve the original standalone Pages sandbox. Change the cloud application under `pilot/live` and `pilot/cloud.js`. The two builds serve different purposes.

## Before using real transactions

Confirm all prices, weights, branch contacts and merchant codes with management. Spring Bag, Spring Plate, Standard Bag, Muchomo Bag and Soup Pack are estimates. Photos are illustrative. Branding belongs to its respective owners. Validate the reconciliation workflow, independent price checks, staff permissions, privacy, backups and local accounting requirements before commercial rollout. No ERP or payment provider integration is implied.
