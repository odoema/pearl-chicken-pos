# Biyinzika Retail Intelligence

Open the [hosted app](https://pearl-chicken-odoema.web.app/), sign in with the assigned administrator account and check the yellow **DEMO** indicator. Select **Retail operations** on Sales overview. Pearl Chicken remains the shopper and counter brand. The dashboard, accounting and operations views use the management name.

## Six-minute management demonstration

1. In **Overview**, select Mukono. Set a realistic daily target and compare sales with the verified deposit. Record a simulated deposit as Manager, then switch View as to Finance and verify it against a fictional bank statement line. The difference is cash sales less verified deposits, before refunds, float movements or banking cutoffs.
2. In **Demand & dispatch**, review three days of forecast demand plus the reorder threshold, less available stock and outstanding deliveries. The forecast uses average units sold per calendar day in the dashboard range. It cannot observe lost demand. Request 20 packs, allocate 18, dispatch a lot and accept 17. Review the short shipment. A stock receipt requires a separate confirmed inventory posting with supplier, cost, VAT and expiry.
3. In **Cold chain**, enter the approved maximum and a warmer observation. Document the corrective action. Compare issued and received kilograms. A weight difference alone does not establish a cause. **Batch trace** searches stock across locations and sales within the selected period. Historical demo batch links are illustrative. Trace displays up to 100 matching receipts. Record a recall, containment evidence and decision. Physically isolate affected stock under the company procedure. Check the online hold and alert offline tills immediately.
4. In **Rider sales**, compare cash due, collected and handed over. In **Trade accounts**, demonstrate the credit ceiling, due date and a partial payment. In **Customer care**, escalate and resolve a case. Use business references instead of personal details.
5. In **Locations**, add a fictional Pearl outlet and activate its till. Reopen Retail operations to view it. Planning status, till activation and staff assignment are separate. Suspension blocks server acceptance of new sales. Clear pending transactions first and reload clients. Public pickup routing stays on the verified static directory. **Agriculture** supports separate chick and feed reservations, batch allocation and collection.
6. Use **Data exchange** to download Power BI sales and stock CSVs. Map each finance account and branch dimension before exporting Business Central sales journal staging rows. Validate against the company's import specification in a test tenant. The files do not connect to Microsoft or post entries. For full branch results, use Overview → Branch profit & loss.

## Live shipments

Open **Shipment desk** from the live Sales overview as owner or manager. Assigned staff enter their role workspace on sign-in. Use a single workflow for a delivery to avoid double counting.

1. Supervisor requests a product and quantity for the branch.
2. Dispatch allocates up to the requested quantity and records the batch and dispatch note.
3. Supervisor records accepted packs and delivery evidence. If 18 packs were dispatched and 17 arrived, record 17 and document the shortage.
4. Check the physical delivery before entering a separate inventory receipt. The shipment desk and Demand & dispatch planning log are separate.

## Management review

Refresh the live Sales overview, check the period and select **Publish director overview**. This replaces the previous briefing. Directors see all branches, products and tenders for the selected dates, even when the publisher has narrowed the dashboard view. Stock indicators describe current inventory.

Use **Overview** to investigate the largest cash differences, low stock, expiry and quarantine. A difference can reflect bank timing or refunds. The Auditor workspace displays the latest 100 saved operations revisions. History begins with Version 25 saves.

## Boundaries and administration

- Demo changes reset on sign-out or leaving demo. All 18 initial locations receive fictional operations. Dashboard sales dates apply to sales analysis, forecasts and sales exports. Operational logs span all dates. Daily target and banking summaries use East Africa time. Detailed analytics ignore chart cross-filters.
- The owner, manager and finance roles can access operations. Revision checks prevent stale saves. Each update includes a protected snapshot. Limit access because snapshots contain business records.
- Till configuration uses separate retailSites documents. Use the existing live Manage branch flow for staff permissions. No test data is deployed to Firestore. Do not post simulated events in live mode.
- Rider, bank, wholesale, complaint, agriculture and dispatch records track operational evidence separately from financial posting. They neither charge customers nor issue fiscal documents. Payment collection, automatic bank verification, ERP sync, EFRIS filing and temperature sensors are not connected.
- No paid extensions, server jobs, SMS gateways or new hosting services are required. Monitor Firestore reads, writes, storage and Hosting bandwidth. The status check adds a rules lookup at sale time. Pilot usage must remain inside the project's quota.

## Regression checks

From pilot with dependencies installed, run node operations-test.mjs, node screens-test.mjs and node layout-test.mjs. Set BROWSER_CHANNEL to msedge for Edge. The browser tests use local synthetic data and intercept network requests. Run node run-emulator.mjs with FIRESTORE_JAR and JAVA_EXE configured. Set PEARL_UI to the installed jsdom package directory for register and shared operations integration tests. Never deploy the public rules template without substituting the project's approved administrator in a private release directory.

## Recalls, storage and backups

Opening a recall in Batch trace blocks that batch code at every shop. The server refuses to sell or transfer it. The person who opened the recall cannot release it.

Operations records are stored per shop and month, up to 480 KB each. The older shared `operations` record is still read. Sold-out batches leave a shop's stock record 60 days after expiry; receipts and stock history keep them.

Run `node backup.mjs save` with an authorised Google Cloud CLI account. Protect the resulting file outside the repository and Hosting directory. The backup includes receipt proofs and operations history. Use `node backup.mjs check FILE` to inspect counts. Rehearse `node backup.mjs restore FILE PROJECT` only against an empty recovery project or an isolated emulator. Compare restored fields and totals before relying on the backup. The tool refuses existing data and does not overwrite documents. No paid backup schedule is configured.
