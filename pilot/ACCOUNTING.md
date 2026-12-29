# Accounting and reporting guide

Sign in to the [Firebase pilot](https://pearl-chicken-odoema.web.app/?pilot=25) as owner or Finance. Open **Accounting** from the dashboard. Confirm **DEMO** before rehearsing.

## Journal rehearsal

Select a branch and period in **Retail operations → Data exchange**. Map each finance code and branch dimension. Run **Run local journal check**. Review unbalanced entries, missing mappings and conflicting document IDs before exporting. Repeating the check identifies previously checked documents in that branch during the current Operations session. Closing the view clears that memory. Exporting twice can still produce duplicate files. No entries are sent to Business Central or URA.

Accounting loads receipts in pages of 400. Refreshes can reuse immutable receipts for the same session, branch and opening balance cutoff. The last timestamp is read again so simultaneous receipts are included. The first load can still read extensive history.

The accounting audit trail covers financial events. The Auditor workspace separately shows operations snapshots. Accepting a shipment records delivery evidence only. Record the inventory receipt and supplier details separately.

## Ten-minute walkthrough

1. Open **Overview** for all 18 shops. Select a branch or change the inclusive dates. The financial reports include all activity for that branch, independent of product and payment filters on the sales dashboard. Opening balances include entries before the start date.
2. Compare **Income statement**, **Balance sheet**, **Changes in equity**, **Cash flow** and **Trial balance**. Open **General ledger**, select an account and trace its opening balance, debit and credit movements and closing balance. Accounts use debit-positive amounts in ledger views. Parentheses indicate negative amounts.
3. Open **Documents**. Search for a receipt number or supplier, then select a row for its source and Dr/Cr lines. Print or save to PDF. CSV exports include all rows for the chosen report. Receipt emails open a draft in the local mail client and require manual sending.
4. Choose **Receive stock**, then **Manage** beside a product. Enter lot, expiry, cost per pack excluding recoverable VAT, supplier and a unique bill/line reference. For a multi-line bill, give each line a different suffix. Record the total recoverable input VAT for that line and select credit, till or bank. A credit purchase needs a due date. Confirm sales VAT treatment with management for each product before live use.
5. Check **Suppliers** for balances and due dates. Select **New entry → Supplier payment** to allocate a part or full payment to a bill. Recording the payment does not transfer funds. Duplicate purchase references and overpayments are checked.
6. Try **New entry → Expense** in DEMO. Select rent, Mukono, cash and UGX 10,000. The pre-tax result and till cash should fall by UGX 10,000. Corrections in live books are separate entries. Opening and Journal entries allow selected account pairs. Operational inventory and payables must use their corresponding workflows.
7. Use **Settlement** for a cash deposit or merchant settlement to bank. Record the gross amount and fee. **Reconciliation** compares statement closing balances to the books. Choose one branch and an account to match pasted statement rows locally by exact receipt ID or memo and signed amount. Each ledger line can match at most once. Export exceptions for review. Record any genuine missing entry separately. Demo statements include intentional discrepancies.
8. A **Credit note** links a price allowance to its original receipt, caps cumulative credits at the original amount and reverses VAT proportionately. These are refunds without a physical return. Do not use this workflow for returned food or inventory restocking.
9. **VAT & EFRIS** provides an internal review CSV of sales and credits. No URA submission, approved fiscal identifier, statutory return or tax invoice is generated. Review [URA registration and integration guidance](https://ura.go.ug/en/how-to-register-for-efris/) and the [URA VAT guide](https://ura.go.ug/storage/2026/11/VALUE-ADDED-TAX-FY-2026-27ENG-2.pdf) before configuration.

## Posting rules

| Event | Debit | Credit |
| --- | --- | --- |
| Sale | Cash or payment clearing | Net sales and applicable output VAT |
| Cost of the sale | Cost of sales | Batch inventory |
| Purchase | Inventory and recoverable input VAT | Payables, bank or cash |
| Supplier settlement | Payables | Bank, cash or selected clearing account |
| Transfer | Dispatch branch clearing and receiving inventory | Dispatch inventory and receiving branch clearing |
| Write-off | Stock losses | Inventory |
| Cash or wallet deposit | Bank net proceeds and payment fees | Cash or clearing gross amount |
| Expense | Expense net of recoverable VAT and input VAT | Selected payment account |
| Credit note | Sales returns and applicable output VAT | Refund account |

The app retains source events. It derives balanced journal lines and reports from those records when opened or refreshed. It does not duplicate each posting in a separate editable table. Pickup requests, status changes, reorder thresholds and statement comparisons have no effect on the ledger. Cash flow includes till cash and bank. Clearing accounts enter cash on settlement. Capital, borrowing and equipment accounts drive financing and investing classification. The income statement ends at the pre-tax result.

## Demo controls

The seven-day sample uses 5,262 sales and 5,604 accounting events including opening balances. It assumes illustrative batch costs, weekly operating costs and exempt sales. No tax determination about the business is implied. The 18 illustrative UGX 1,000 credits explain the difference between gross sales and revenue.

| Check | UGX |
| --- | ---: |
| Gross sales | 183,626,800 |
| Net revenue | 183,608,800 |
| Cost of sales | 127,720,100 |
| Gross profit | 55,888,700 |
| Pre-tax result | 35,233,290 |
| Inventory at cost including blocked batches | 83,851,750 |
| Total assets | 349,488,465 |
| Liabilities | 45,055,925 |
| Equity including the period result | 304,432,540 |
| Closing trial balance per side | 498,331,975 |

## Deployment limits

Run `node accounts-test.mjs` in pilot to verify the controls, including VAT-bearing fixtures. The Firebase pilot reads all accounting history on opening the module. Monitor free reads. Refresh to include changes made elsewhere. Finance documents are administrator-only and client updates and deletes are denied. Finance control documents provide duplicate and balance checks. Costing follows actual batch deductions, with earliest eligible expiry first. The VAT calculator supports tax-inclusive 18% by batch, exempt, zero and outside-scope selections. Recoverable input VAT is user-entered.

This is management software awaiting validation. It has no independent bank feeds, period locking, income tax computation, statutory filing, automated off-site backup or server-side recalculation of client-entered amounts. Validate business rules, account mappings, fiscal obligations and opening values with management and an accountant before live reliance. Earlier pilot data without batch costs needs review before migration.

## Period control and audit

**Accounting → Business Central** builds one balanced journal document per shop per day, for all shops in one CSV. Finance enters the Business Central account numbers once. Export each day once, after closing it. Nothing is sent automatically.

Closing a period also saves each shop's sales totals. Later, Accounting starts from those totals and downloads only newer receipts, so close every month to keep it fast. Choosing dates before the last close downloads the older receipts again.

To check mobile money, open Reconciliation, choose the MTN or Airtel account and paste the statement's references and amounts. A till sale marked Books only was never received by the network.

**Accounting → Period locks** sets a company-wide inclusive cutoff using Kampala dates. A reason is required. Pick an earlier date to reopen subsequent days, or clear it to reopen all. The administrator can change the cutoff. No closing journals or automatic earnings resets are created. Do not perform a rehearsal in LIVE. Staff cannot change the cutoff.

**Audit trail** displays the underlying append-only accounting records, inventory movements, checks and period history. It uses the authenticated UID and server timestamp for new live events, with the posting date as a separate field. Select the dates and export CSV. This is an accounting trail. Sign-in attempts, reads, denied writes and nonfinancial settings changes are outside its scope. Project owners using privileged database tools are outside client security rules.

### Server checks and limits

Firestore rules verify cutoff dates, branch assignment, posting types, permitted debit and credit accounts, amount ranges, VAT bounds and linked payment limits. Sale commits include the batch quantities, protected inventory changes and up to six validation records (four batches each). Rules recompute the aggregate price, cost and tax from the stock and fixed catalogue. Change both catalogue and rule price list in a coordinated release. The browser formats receipt text and reports. Reports and statement matching are not independently produced by an external accounting service.

Each new sale consumes a receipt write, one inventory write and one to six validation writes. Monitor the Spark quotas. Prior live batches without expiry timestamps require migration before selling. The management pilot started without live inventory. Keep live data backups and trial a branch in a test environment before production use.

Run `node controls-test.mjs` for the local purchase-to-ledger scenario and `node rules-test.cjs` for the simulator with the project configuration documented in README. The simulator uses mocked lookups and does not commit a live multi-document transaction.
See [the local emulator results](EMULATOR-RESULTS.md) for the isolated transaction suite. Release the compiled client and corresponding rules together because the validation group size has changed.
