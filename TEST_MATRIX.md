# TEST_MATRIX.md — 16 Critical Business Flows & Security Regression Matrix

**Date:** 2026-11-27  
**Environment:** Firebase Local Emulator Suite (Firestore Emulator, Cloud Functions NOT required for Spark flows)

| # | Business / Security Flow | Test Case(s) | Command | Result |
|:---:|:---|:---|:---|:---|
| 1 | **Product / SKU + Cost Isolation** | `inventory.service.integration.js` + `p4.rbac.rules.test.js` (`productCosts` denied for 5 non-finance roles) | `npx firebase emulators:exec ...` | **PASS** |
| 2 | **Stock Receipt (`PURCHASE_RECEIPT` / `OPENING_BALANCE`)** | `inventory.rules.test.js` (coupled write) + `inventory.service.integration.js` | `npx firebase emulators:exec ...` | **PASS** |
| 3 | **Stock Issue (`SALES_ISSUE`) + Oversell / `-0` Guard** | `inventory.rules.test.js` (`increment(-0)` & float rejected) + `inventory.service.integration.js` (concurrent oversell blocked) | `npx firebase emulators:exec ...` | **PASS** |
| 4 | **Warehouse Transfer (`TRANSFER_OUT` / `TRANSFER_IN`)** | `inventory.rules.test.js` (`IN_TRANSIT` balance) + `p2_p3.uat.integration.js` (TC05) | `npx firebase emulators:exec ...` | **PASS** |
| 5 | **In-Transit Discrepancy Tracking** | `p2_p3.uat.integration.js` (TC05 short receipt keeps unreceived qty in `IN_TRANSIT`) | `npx tsx tests/p2_p3.uat.integration.js` | **PASS** |
| 6 | **Atomic Reservation & Release** | `inventory.service.integration.js` (idempotent reserve, single-deduction issue, full release) | `npx tsx tests/inventory.service.integration.js` | **PASS** |
| 7 | **Consignment Dispatch (0 Revenue / 0 AR)** | `p2_p3.uat.integration.js` (TC03 `ownershipDelta = 0`, no AR created) | `npx tsx tests/p2_p3.uat.integration.js` | **PASS** |
| 8 | **Store Sales Declaration (Ownership `-1` + AR)** | `p2_p3.uat.integration.js` (TC04 `SALES_ISSUE` + append-only `arLedger`) | `npx tsx tests/p2_p3.uat.integration.js` | **PASS** |
| 9 | **Return & Recall QC (`GOOD` / `DAMAGED` / `LOST`)** | `p2_p3.uat.integration.js` (TC06 exact conservation + TC09 `CUSTOMER_RETURN` to `QC`) | `npx tsx tests/p2_p3.uat.integration.js` | **PASS** |
| 10 | **Multi-Channel Orders (Wholesale / Retail / Livestream)** | `p2_p3.uat.integration.js` (TC07 tiers + credit limit, TC08 reserve→ship→cancel, TC09 livestream size+address guard) | `npx tsx tests/p2_p3.uat.integration.js` | **PASS** |
| 11 | **Accounts Receivable (`arLedger` append-only)** | `p4.rbac.rules.test.js` (update/delete denied) + `p2_p3.uat.integration.js` | `jest tests/p4.rbac.rules.test.js` | **PASS** |
| 12 | **Cash Receipts (`cashReceipts` append-only)** | `p4.rbac.rules.test.js` (update/delete denied) + `p2_p3.uat.integration.js` (COD) | `jest tests/p4.rbac.rules.test.js` | **PASS** |
| 13 | **Exact Line-Level COGS & Gross Profit** | `p2_p3.uat.integration.js` (TC17 raw-line `qty * unitCostSnapshot`, no `Math.round` distortion) | `npx tsx tests/p2_p3.uat.integration.js` | **PASS** |
| 14 | **Weekly Store Reconciliation + CSV/HTML Export** | `p2_p3.uat.integration.js` (TC16 formula + CSV BOM + HTML) | `npx tsx tests/p2_p3.uat.integration.js` | **PASS** |
| 15 | **Period Locking (`LOCKED` immutability)** | `p2_p3.uat.integration.js` (TC16) + `p4.rbac.rules.test.js` (update/delete on `LOCKED` denied) | `jest tests/p4.rbac.rules.test.js` | **PASS** |
| 16 | **Audit Trail (`auditLogs` append-only) & Spark Onboarding** | `p4.rbac.rules.test.js` + `spark.onboarding.rules.test.js` (5/5 PASS without Cloud Functions) + `createUserProfile.tc19.test.js` (6/6 PASS) | `jest tests/spark.onboarding.rules.test.js` | **PASS** |
