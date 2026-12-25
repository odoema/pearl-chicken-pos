# Pearl Chicken • Firestore emulator results

All 18 branches passed in one fresh in-memory demo-pearl-tests database. The runner uses the Firebase JS SDK, simulated Google identity claims, the repository rules and the sale, stock and period check handlers from cloud.js. It does not load Hosting configuration. A separate script drives pickup and finance writes with test fixtures.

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
