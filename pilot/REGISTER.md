# Branch register • deployment guide

The register works with the same 18 branch IDs as the existing dashboard. No branch or transaction data is seeded by deployment. Reload all tills together before taking payments. Older clients will fail the new open-shift check.

## Start a shift

Sign in with Staff · Google. Selling staff land on the point of sale. The owner and managers start in DEMO. Use the yellow header button to move between Point of sale and Dashboard. On a phone tap Review sale even with an empty basket. Open or resume shift, enter the opening float in whole UGX, then Open shift. Use one device per cashier and branch. Keep each person's credentials separate.

Practice with PC001 twice. The two Griller Plates cost UGX 28,600. Enter UGX 30,000 cash and check UGX 1,400 change. Simulate only in DEMO. View your receipt, the batch numbers and the remaining stock. Check Daily close & receipts before repeating any payment with an uncertain result.

## Cash counter

With a shift open, the side panel is a cash till. Tap or scan the packs, enter the cash handed over (or press a note key), check the change and press Complete cash sale. Enter also completes it. The change stays on screen until the next item is added. MTN MoMo, Airtel Money and Card each have a button under it. Short cash, missing stock and repeat taps are refused.

## Pickups

Staff move a pickup through Received, Preparing and Ready. Only a paid sale can mark it Collected: press Take payment & hand over, take the money, and the sale, stock and pickup save together. A basket worth less than the pickup is refused unless prices changed in between. Pickups need a connection.

## Prices

Owner and managers use Prices on the dashboard or till. A reason is required and every version is kept. Tills read the new list before their next sale, and the server refuses an old one. An offline cash sale settles at the price it was sold at if prices changed only once since. The five estimates stay marked until the first list is published. Enter 0 to keep a pack off sale. Wings 1 kg, Thighs 1 kg, Mixed Portions 2 kg and Gizzards 1 kg start that way because Pearl Chicken lists them without a price. New products still need a code change.

## Stock count

Press Stock count on the till, count each batch on the shelf, then Compare with records. Expected figures stay hidden until then. Every count is saved. Each difference becomes a request, and stock changes only when a different person approves it. Decide the waiting requests before counting again.

## Petty cash

With a shift open, Register → Pay petty cash records money taken from the drawer: up to UGX 50,000 each time and 100,000 a shift. It posts as an expense, and the shift close expects that much less cash.

## Power cuts and reloads

A till with an open shift comes back after a reload, even without internet, with its shift, prices, stock and waiting sales. Cash sales continue and sync later. When the internet returns, the server checks the person still has access before anything syncs. A sign-in lasts 16 hours on that device, so staff must press Sign out at the end of a shift, above all on shared devices.

## Roles and approvals

| Role | Can do | Cannot do |
| --- | --- | --- |
| Cashier | Sell, pickups and shifts at one branch | See other branches, books or approvals |
| Manager | Sell at any branch, stock, prices, deposits, voids, ask for refunds | Post to the ledger, approve refunds, verify deposits |
| Finance | Books, close periods, approve refunds and reopening, verify deposits | Sell, move stock, change prices |
| Owner | Manage staff and all workspaces | Approve their own submission |
| Supervisor | Request and receive shipments | Allocate or dispatch |
| Dispatch | Allocate and dispatch shipments | Confirm delivery |
| Quality and Rider | Read assigned branch shipments | Edit shipments |
| Director | View the latest published network summary | Inspect private receipts |
| Auditor | Inspect saved operations revisions | Edit history |

Refunds, deposit verification and reopening a closed period need two different people. Security rules enforce this, not only the screens. A live refund is impossible until a second person has the finance or owner role. Stock write-offs and count differences also need two people; another manager, finance or the owner can approve them. Expenses, supplier payments, journals and opening entries above UGX 500,000 need a second finance person or the owner. The figure is in `bigOK` in firestore.rules and `bigEntry` in cloud.js. In DEMO, use View as on the dashboard to play each role.

## Public orders

1. In **Review pickup**, choose a preferred Uganda time. Save the basket on this device only if appropriate. Reloading a saved basket uses current prices. Use **Forget saved basket** on shared devices.
2. Send the prepared SMS or use the WhatsApp link where offered. Keep the 32-character code private. Contact the shop to confirm stock, price and time.
3. Staff select the correct branch, build the matching basket and choose **Pickup queue → Save basket as pickup**. Paste the code from the message. Leave it blank for an ordinary counter pickup.
4. Use **Track pickup** and enter the code. The result shows branch, status and last update. If no acknowledgement appears, contact the branch before sending a second request.

The customer message alone creates no database order. The cashier must acknowledge it online. The public Pages sandbox simulates checkout.

## Equipment

- A keyboard scanner should send a final Enter to the barcode input. PC001 through PC023 are internal test codes. The administrator maps actual codes under Register → Barcode directory. Reopen Register on other tills to reload the directory.
- Choose 58 mm, 80 mm or standard paper under Printer & cash drawer. Match the system driver settings. Print a test slip first. Browser printing uses the operating system dialog. Do not configure an automatic drawer kick on a shared or unattended printer.
- A manager with an open live shift can trigger a compatible ESC/POS serial printer drawer manually after confirmation. Check the printer manual, 9600 baud, pin 2, and Web Serial support first. Demo hardware actions are simulated. No hardware certification is implied.

## Payment, loyalty and corrections

MTN MoMo and Airtel Money require external confirmation. Enter a unique payment reference after verifying settlement. Confirm merchant details with management. There is no automated debit, callback, card capture or transfer of money. Do not enter customer PINs. Use fictional references in demo.

Issue an optional anonymous card before online payment or enter an existing card. Give the customer the ID. Each linked receipt can earn one stamp. Ten stamps give Gold status without a cash discount. A pending stamp can be retried in Loyalty balance using both card and receipt IDs. Do not collect phone numbers. Credits do not reverse visit stamps.

Managers can void an unpaid basket with a reason or cancel an uncollected pickup. Refunds are requested under Refund requests & voids and approved by a different person (see Roles and approvals). Draft basket edits are not fiscal voids. For a partial credit, finance starts the request from Accounting → New entry → Credit note. Use a separate payout fund. No goods are automatically restocked. Check accounting documents and actual repayment independently.

## Offline and closing

Open a shift online and keep the authenticated session running. When the browser reports offline, only provisional cash sales can be queued. The register checks the last available stock snapshot. A queued receipt has no guaranteed stock reservation. The device stores pending receipts locally. Never clear site storage or uninstall while receipts are pending. Reconnect on the same browser, account and branch. After a reload, sign in again and reopen that till. The queue retries on reconnect and while the till is active. Confirm there are zero pending sales. On conflict, download the pending records, preserve them and reconcile with an administrator. Never retake cash. Synced receipts post at server acceptance time. A locked original day blocks posting.

Count the physical cash including float. Expected cash equals float plus cash receipts minus recorded petty cash payouts. Review the difference before closing. Check deposits and non-cash settlements separately.

## Testing

Run the tests from pilot with the Java and FIRESTORE_JAR setup in EMULATOR-RESULTS.md. For the optional interface test install jsdom@26 outside the production bundle and point PEARL_UI to the absolute path of its installed package directory. Run node run-emulator.mjs. This uses a local demo project only. Test physical devices and provider onboarding before any operational rollout. Monitor the free-tier read and write ceilings. Each posted sale also updates a register. Loyalty and mobile reference records cost additional writes.
