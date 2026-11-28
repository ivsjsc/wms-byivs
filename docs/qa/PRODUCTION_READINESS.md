# PRODUCTION READINESS ASSESSMENT — WMS by IVS

**Assessment Date:** 2026-11-28  
**Target Production Project:** `wms-byivs` (`https://wms-byivs.web.app/`)  
**Verdict:** **CONDITIONAL HOLD — NOT READY FOR UNRESTRICTED PRODUCTION SIGN-OFF**

---

## 1. Blocking & High-Severity Findings

1. **`BUG-001` (High):** `DRAFT_firestore.rules` / `firestore.rules` throws `Null value error` when `WAREHOUSE_STAFF` or `STORE_MANAGER` reads a non-existent `inventoryBalances` document inside `runTransaction`, blocking them from receiving/transferring a SKU into a location for the first time.
2. **`BUG-002` (High):** `confirmAndLockReconciliation()` in `src/lib/distributionService.ts` fails when executed by an approver (`approvedBy !== actorUid`) because generated `SALES_ISSUE` movements set `createdBy: params.actorUid`, violating `d.createdBy == uid()` in Rules, and `stockService.ts` misclassifies the resulting `permission-denied` as `CONTENTION_RETRY_EXHAUSTED`.
3. **`BUG-003` (Medium):** `createUserProfile` in `functions/src/index.ts` rejects spaces/Unicode in `displayName` and `organization` (note: Cloud Functions are currently excluded from Spark production deployment, so sub-account login/creation flows calling `createSubAccount` / `issueSubAccountToken` are unavailable on Spark).

---

## 2. Verification Status Breakdown

### VERIFIED (Executed & Passed on Isolated Emulator)
- **Emulator Isolation:** `wms-qa-emulator` isolated via `firebase.emulator.json`, `.env.emulator`, and `scripts/qa/assert-emulator-isolation.mjs`. Production `wms-byivs` untouched.
- **9-Role RBAC & Multi-Tenant Isolation:** Cross-org isolation, `productCosts`/`arLedger`/`cashReceipts`/`invoices` role restrictions, `AUDITOR` read-only, `STORE_MANAGER` scoping, `subAccountSecrets` lockdown (`QA-RBAC-01..07`, `p4.rbac.rules.test.js`).
- **Firestore Rules Coupled Writes & Integer Guards:** `-0`/float rejection (`is int`), append-only ledgers, `LOCKED` reconciliation & `COMPLETED` order immutability (`QA-RULES-01..03`, `inventory.rules.test.js`).
- **Core Inventory & Concurrency:** Receive/issue/reserve/release/transfer/damage/adjustment/reversal, idempotency, concurrent issue/reserve/lock race protection, ADR-001 chunking (`MAX_MOVEMENTS_PER_TXN=4`, `MAX_RULES_ACCESS_CALLS=18`), and ledger↔balance conservation (`QA-INV-01..13`, `QA-CONC-01..04`, `inventory.service.integration.js`).
- **Commercial Orders, Finance & Reconciliation Math:** 20×450k=9M revenue, 6M COGS, 3M GP, 5M cash, 4M AR, livestream confirmation guard, credit limit, partial payments (`QA-ORD-01..04`, `QA-FIN-01..04`, `p2_p3.uat.integration.js`).
- **TC19 & Spark Onboarding Regression:** `createUserProfile.tc19.test.js` (6/6), `spark.onboarding.rules.test.js`, `npm run lint`.

### FAILED
- `QA-WH-01` (`BUG-001` — `Null value error` on non-existent `inventoryBalances` for `WAREHOUSE_STAFF`).
- `QA-REC-01` (`BUG-002` — `confirmAndLockReconciliation` dual-control `createdBy != uid()` -> `CONTENTION_RETRY_EXHAUSTED`).
- `QA-AUTH-06` (`BUG-003` — `createUserProfile` rejects spaces in `displayName`).
- `tests/firestore.rules.test.js` (0/9 — obsolete `@firebase/rules-unit-testing` v1 test file).

### NOT TESTED
- **Staging / Real Firebase Project Execution:** All tests ran against the local Firebase Emulator Suite only (not a live staging Firebase project).
- **Live Cloud Functions HTTP/Callable Transport:** Functions were tested via `createUserProfile.run()` / `createSubAccount.run()` / `issueSubAccountToken.run()` against Auth + Firestore Emulators, not through the Functions Emulator HTTP gateway (and Cloud Functions are excluded on the Spark production plan).
- **Firebase Storage Rules:** No `storage.rules` is configured in `firebase.json`.
- **Frontend UI / Browser E2E:** Out of scope for this Backend QA phase.

---

## 3. Recommended Pre-Release Actions

1. Fix `BUG-001` in `DRAFT_firestore.rules` (add `resource == null ||` guard on `allow get` for `inventoryBalances`, `stockLedger`, `stockReservations`, `inventory`) and promote after review.
2. Fix `BUG-002` in `distributionService.ts` (`createdBy: params.approvedBy` on reconciliation lock movements) and `stockService.ts` (avoid masking non-contention `permission-denied`).
3. Fix `BUG-003` in `functions/src/index.ts`, `BUG-004` (`createReconciliation` duplicate period check + atomic `completeOrderAndPostAr`), and `BUG-005` (`recordCashReceipt` overpayment guard).
4. Re-run the full `tests/backend/` + regression suites and verify on a real staging Firebase project before production promotion.
