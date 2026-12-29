# Pearl Chicken • Firestore emulator results

## Version 25 verification

| Check | Recorded result |
| --- | --- |
| Emulator with simulated identities | All 18 branches passed, including shipment handovers, pickup status privacy and 642 expected access denials |
| Recovery | 493 simulated records restored into an isolated database |
| Browser layout | 588 screen cases and 77 operations viewport checks passed |
| Accounting pagination | 21,618 simulated receipts plus 18 arrivals at the timestamp boundary. Refresh read 36 records in the test double. |
| Release verification | All 10 hosted files and deployed rules matched the release. All 18 pre-existing demo documents matched the backup. |

The live mobile walkthrough checked branch selection and prepared request links without sending messages. Identity tests used the emulator. Payment providers, physical hardware and production throughput remain outside this test scope.

Run `node paging-test.mjs` for the synthetic paging check. For the register integration suite set `PEARL_UI` to the installed jsdom package directory before running the emulator. Use the browser commands in [the operations guide](OPERATIONS.md#regression-checks).

## Earlier baseline

The following counts and captured output describe an earlier build. The original run used an isolated database with simulated Google identities.

Every branch received stock, processed a pickup through collection, recorded a paid sale, checked cost and VAT, triggered low and expiring stock, recorded an expense and transferred a unit to the next branch. Checks included staff isolation, duplicate bills and receipts, receipt immutability and rejection of postings after closing. The ledger checkpoint reconciled 73 events and UGX 504,000 of inventory before the extra payment and concurrency cases.

Additional cases covered expired goods, cutoff history and reopening, payment and credit limits, rollback, staff revocation, two tills attempting to sell the same stock, and the maximum 24-batch sale. The emulator rejected all 175 operations expected to fail with permission denied. Java logs include these deliberate errors.

The maximum sale initially exceeded the Firestore expression limit. Quantity and value checks now run together for four batches per proof document. Ship the client and rules together and refresh cached tills. Also tightened branch assignment, pickup size, change, payment guard and lot consistency checks.

Separate local tests passed for controls, accounting, analytics and inventory. The 5,604-event accounting fixture balanced at UGX 498,331,975 per side.

## Reproduce from pilot

Use Node 26, Java 25 and Firestore emulator 1.23.0. Run npm ci, set FIRESTORE_JAR to the local emulator jar path and optionally JAVA_EXE to the Java executable. Run node run-emulator.mjs with port 8093 free. It starts and stops its own loopback emulator. No login or live project is required. Use the unchanged placeholder owner in the repository rules.

This covers application transactions through Firestore. Browser rendering, installation, actual OAuth, payment networks and URA submission were outside the run. No Firebase deployment was made.

## Captured output

    PASS Bugolobi
    PASS Bukoto
    PASS Entebbe
    PASS Gayaza
    PASS Kabalagala
    PASS Kansanga
    PASS Kawempe
    PASS Kireka
    PASS Kisaasi
    PASS Luzira
    PASS Mukono
    PASS Nakulabye
    PASS Nansana
    PASS Ntinda
    PASS Old Kampala
    PASS Wandegeya
    PASS Nateete
    PASS Kyaliwajala
    PASS 18 transfers
    PASS audit and periods
    PASS ledger 73 504000
    PASS payments, credits and rollback
    PASS simultaneous checkout
    PASS 24 batches, revocation and 175 expected denials

## Register update

The expanded emulator run passed on all 18 branches. It included 337 expected denials, shift openings and audited closes, rejected cashier voids, manager cancellations, barcode permissions, cross-branch loyalty stamps and duplicate mobile reference rollback.

A separate jsdom scenario ran against the same isolated Firestore instance. It opened the register, scanned PC001, simulated an offline cash sale, reconnected twice, verified one stock deduction, posted an online sale and linked credit, and checked shift closure. Both mobile reference forms and the two resulting stamps passed. The test substitutes an emulator identity for Google login. It does not exercise payment providers, physical printers, drawers or scanner electronics.

See [the register guide](REGISTER.md) for setup, trade-offs and test configuration.
