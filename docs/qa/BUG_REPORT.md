# BUG REPORT — WMS by IVS Backend QA Assessment

**Assessment Date:** 2026-11-28  
**Environment:** Isolated Firebase Emulator Suite (`wms-qa-emulator`)

---

## Summary by Severity

| Severity | Count | Defect IDs |
|:---|:---:|:---|
| **Critical** | 0 | — |
| **High** | 2 | `BUG-001`, `BUG-002` |
| **Medium** | 2 | `BUG-003`, `BUG-004` |
| **Low** | 1 | `BUG-005` |

---

## `BUG-001` — `Null value error` in `DRAFT_firestore.rules` blocks `WAREHOUSE_STAFF` & `STORE_MANAGER` from creating first `inventoryBalances`

- **Severity:** High
- **Test ID:** `QA-WH-01` (`tests/backend/warehouse/warehouse.qa.test.mjs`)
- **Affected Modules:** `DRAFT_firestore.rules` (L597, L616, L628, L699), `firestore.rules`, `src/lib/stockService.ts`
- **Reproduction Steps:**
  1. Sign in as `WAREHOUSE_STAFF` with `warehouseAccess: ['wh-a']`.
  2. Call `postStockMovement()` for a SKU that does not yet have an `inventoryBalances/{sku}__wh-a` document.
  3. Inside `runTransaction`, `stockService.ts` calls `txn.get(balRef)` before `txn.set(balRef, ...)`.
- **Expected Behavior:** `WAREHOUSE_STAFF` should be able to receive stock into their assigned warehouse `wh-a`, including when `inventoryBalances/{sku}__wh-a` is being created for the first time.
- **Actual Behavior:** Firestore Rules fail with `7 PERMISSION_DENIED: evaluation error at L616:23 for 'get' @ L616, Null value error`.
- **Root Cause:** `allow get` on `inventoryBalances/{balId}` (L616) evaluates `hasLocationAccess(orgId, existing().locationId)` without checking `resource == null || ...`. When the document does not exist, `existing()` (`resource.data`) is `null`. The same pattern exists on `stockLedger` (L597), `stockReservations` (L628), and `inventory` (L699).
- **Recommended Correction:** Guard `allow get` with `resource == null || ...` (e.g., `allow get: if isMember(orgId) && (resource == null || canListRestrictedStock(orgId) || hasLocationAccess(orgId, existing().locationId));`). Note: `allow create` still strictly validates `validLinkedBalanceCreate()` and `hasLocationAccess` via the linked ledger.
- **Regression Test:** `QA-WH-01` in `tests/backend/warehouse/warehouse.qa.test.mjs`.

---

## `BUG-002` — `confirmAndLockReconciliation()` fails under Firestore Rules when `actorUid !== approvedBy` & `stockService` misclassifies `permission-denied` as `CONTENTION_RETRY_EXHAUSTED`

- **Severity:** High
- **Test ID:** `QA-REC-01` (`tests/backend/reconciliation/reconciliation.qa.test.mjs`)
- **Affected Modules:** `src/lib/distributionService.ts` (L582–L625), `src/lib/stockService.ts` (L963–L980), `DRAFT_firestore.rules` (L186)
- **Reproduction Steps:**
  1. Create a reconciliation (`rec-w1`) as `WAREHOUSE_MANAGER` (`uid-wh-mgr`).
  2. Call `confirmAndLockReconciliation(adminDb, { orgId, recId: 'rec-w1', actorUid: 'uid-wh-mgr', approvedBy: 'uid-admin' })` as `uid-admin`.
- **Expected Behavior:** Dual-control reconciliation lock should post `SALES_ISSUE` movements, create the `arLedger` entry, and lock `rec-w1`.
- **Actual Behavior:** Throws `StockServiceError: Transaction contention retry limit (3) exhausted for reference rec-w1` (`code: 'CONTENTION_RETRY_EXHAUSTED'`).
- **Root Cause:**
  1. `confirmAndLockReconciliation` passes `createdBy: params.actorUid` (`uid-wh-mgr`) to `postChunkedStockMovements` (`SALES_ISSUE`), while the authenticated caller is `uid-admin` (`approvedBy`). `DRAFT_firestore.rules` L186 requires `d.createdBy == uid()` for `SALES_ISSUE`, rejecting the commit with `PERMISSION_DENIED`.
  2. `stockService.ts` L963 catches `code === 'permission-denied'` whenever `callbackCompleted === true` and retries it 3 times as MVCC contention, masking the real `permission-denied` authorization error as `CONTENTION_RETRY_EXHAUSTED`.
- **Recommended Correction:**
  1. In `confirmAndLockReconciliation()`, set `createdBy: params.approvedBy` (the authenticated approver executing the lock) on the generated `SALES_ISSUE` movements, while preserving `rec.createdBy` on the reconciliation document for dual-control audit (`rec.createdBy !== params.approvedBy`).
  2. In `stockService.ts`, only retry `permission-denied` when contention is plausible or preserve the underlying error details when retries are exhausted.
- **Regression Test:** `QA-REC-01` in `tests/backend/reconciliation/reconciliation.qa.test.mjs`.

---

## `BUG-003` — `createUserProfile` Cloud Function rejects `displayName` and `organization` containing spaces or Vietnamese characters

- **Severity:** Medium
- **Test ID:** `QA-AUTH-06` (`tests/backend/authentication/auth.qa.test.mjs`)
- **Affected Modules:** `functions/src/index.ts` (L15–L24, L203–L204)
- **Reproduction Steps:**
  1. Call `createUserProfile` with `{ displayName: 'QA Owner', organization: 'QA Sub Org' }`.
- **Expected Behavior:** Human-readable display names and organization names with spaces or Vietnamese diacritics should be accepted.
- **Actual Behavior:** Throws `HttpsError('invalid-argument', 'displayName không hợp lệ.')`.
- **Root Cause:** `createUserProfile` validates `displayName` and `organization` using `assertString()`, which enforces `/^[a-zA-Z0-9_.@-]+$/` (intended for `orgId` and `username`, not free-text names).
- **Recommended Correction:** Use a dedicated `assertDisplayText()` validator for `displayName` and `organization` that checks non-empty trimmed string length (`1..128`) without restricting to identifier characters.
- **Regression Test:** `QA-AUTH-06` in `tests/backend/authentication/auth.qa.test.mjs`.

---

## `BUG-004` — Missing duplicate-period check in `createReconciliation()` & non-atomic AR+Order update in `completeOrderAndPostAr()`

- **Severity:** Medium
- **Test ID:** Code Audit / Data Integrity Review (`src/lib/distributionService.ts`, `src/lib/commercialService.ts`)
- **Affected Modules:** `src/lib/distributionService.ts` (`createReconciliation`), `src/lib/commercialService.ts` (`completeOrderAndPostAr`)
- **Root Cause & Impact:**
  - `createReconciliation` does not check for an existing reconciliation covering `(storeId, periodStart, periodEnd)`, allowing duplicate reconciliations under different `recId`s.
  - `completeOrderAndPostAr` performs `setDoc(arLedger)` and `updateDoc(orders)` in two separate calls instead of `writeBatch`; a failure on `updateDoc` leaves an orphaned `arLedger` entry and blocks retry.
- **Recommended Correction:** Add a deterministic period key/check in `createReconciliation` and wrap `completeOrderAndPostAr` in `writeBatch` / `runTransaction`.

---

## `BUG-005` — Overpayment not guarded in `recordCashReceipt()`

- **Severity:** Low
- **Test ID:** Code Audit (`src/lib/commercialService.ts` L368–L411)
- **Affected Modules:** `src/lib/commercialService.ts`
- **Root Cause & Impact:** `recordCashReceipt` blocks duplicate `receiptId` via append-only Rules, but does not reject a new `receiptId` whose amount causes `paidAmount > order.totalAmount` (or payments on already `PAID` orders).
- **Recommended Correction:** Validate `paidAmount + amount <= order.totalAmount` (or explicitly flag overpayments as customer credit).
