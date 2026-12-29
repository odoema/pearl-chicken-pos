# Retail Intelligence release 25

[Open Version 25](https://pearl-chicken-odoema.web.app/?pilot=25) · [Register](REGISTER.md) · [Operations](OPERATIONS.md) · [Accounting](ACCOUNTING.md) · [Test results](EMULATOR-RESULTS.md)

## Owner setup

Use Manage staff with an individual Google sign-in for each person. No accounts are granted automatically. Existing cashier, manager, finance and owner permissions remain. The six additional roles use dedicated workspaces.

| Role | Access |
| --- | --- |
| Director | Read the latest published network overview. The report covers every branch, product and tender in the selected date range. |
| Auditor | Inspect the latest 100 immutable operations revisions, including saved payloads. This is privileged network access. |
| Supervisor | Request packs at the assigned branch and record accepted quantity and delivery evidence. |
| Dispatch | Allocate and dispatch for the assigned branch, with a batch code and dispatch note. |
| Quality and Rider | Read shipments for the assigned branch. |

On the live Sales overview, refresh the chosen dates and click **Publish director overview**. Directors see the publication time. Publish again to update the snapshot. No raw receipts are published. Managers and the owner can open **Shipment desk**. Use one workflow for each delivery. The shipment desk is separate from the planning log under Demand & dispatch. Receiving a shipment does not book an inventory receipt or supplier liability.

The Operations overview shows cash differences and stock exceptions. The operations audit starts with the first save on this version. Each revision is a full shop-month snapshot, which increases storage. Review Firestore usage before scaling. The journal rehearsal checks per-document mappings, balances and conflicting IDs within the current view. It does not transmit data.

## Pickup

Customers can save a basket locally, choose an EAT time and send the prepared request. Share the private code only with the selected shop. The cashier builds the matching basket and selects **Save basket as pickup** in Pickup queue. Paste the request code when prompted. Track pickup reads the branch, status and update time only. There is no public write or list access. A message alone creates no order. The time is a request, not a reservation. WhatsApp coverage and branch contacts need confirmation.

## Verification

The emulator suite covers 18 branches, 642 expected access denials, pickup privacy, supervisor and dispatch permissions, immutable operations revisions, collections, recalls, pricing and accounting. Backup recovery covered 493 simulated records including receipt proofs. Browser checks covered 588 screen cases and 77 operations layouts. The synthetic pagination test covers 21,618 receipts and 18 simultaneous timestamp arrivals. This is not a production throughput guarantee.

Run node paging-test.mjs and the existing emulator and browser suites before release. Keep the owner identity outside the source template. Never deploy the example owner. Keep backups outside Hosting and source control. Never restore into the live database. Reopen installed clients online after deployment before saving operations.

## External dependencies

Confirm branch locations, operating hours, public stock policy, merchant credentials, delivery procedures, official price list and ERP mapping before enabling automated promises to customers. EFRIS stays in demonstration and export mode. Physical device testing and production-volume validation remain outstanding. No paid jobs or extensions were added.
