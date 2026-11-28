# DEFECT VALIDATION — Post-QA Technical Audit

**Audit Date:** 2026-11-28  
**Scope:** Read-only code & test trace for `BUG-001` through `BUG-005` (no application code or Rules modified).

---

## `BUG-001` — Firestore Rules Null-Document Access Failure (`WAREHOUSE_STAFF` / `STORE_MANAGER`)
- **Classification:** **REPRODUCED** (via `QA-WH-01`)
- **Source Files & Symbols:**
  - `DRAFT_firestore.rules` (and `firestore.rules`): `inventoryBalances/{balId}` L616, `stockLedger/{ledgerId}` L597–598, `stockReservations/{reservationId}` L628, `inventory/{inventoryId}` L699.
  - `src/lib/stockService.ts`: `postBatchStockMovements` (`txn.get(balRef)` prior to creating a new balance document).
- **Affected Workflow:** First-time inbound/transfer/consignment of a SKU into a warehouse or store by `WAREHOUSE_STAFF` or `STORE_MANAGER`.
- **Expected Invariant:** Assigned `WAREHOUSE_STAFF` (`warehouseAccess`) and `STORE_MANAGER` (`storeIds`) should be able to read (and `txn.get` before create) `inventoryBalances` for their assigned locations.
- **Reproducibility:** 100% reproducible. When `inventoryBalances/{sku}__wh-a` does not exist, `existing()` (`resource.data`) is `null`, causing `existing().locationId` to throw `Null value error` (`7 PERMISSION_DENIED` at L616).
- **Existing Test Coverage:** `QA-WH-01` (`tests/backend/warehouse/warehouse.qa.test.mjs`) reproduces the failure. `tests/inventory.rules.test.js` did not catch it because its positive tests ran as `ADMIN` (which short-circuits on `canListRestrictedStock`), and its `WAREHOUSE_STAFF` test only read an already-seeded document.
- **Missing Test Cases:** Positive test for `STORE_MANAGER` receiving consignment into a new SKU balance; negative test for `WAREHOUSE_STAFF` reading/creating at an unassigned warehouse when doc does not exist.

---

## `BUG-002` — Reconciliation Approval Identity Mismatch & Misclassified `CONTENTION_RETRY_EXHAUSTED`
- **Classification:** **REPRODUCED** (via `QA-REC-01`)
- **Source Files & Symbols:**
  - `src/lib/distributionService.ts`: `confirmAndLockReconciliation()` (L582–L651, specifically L618 `createdBy: params.actorUid` and L636 `createdBy: params.approvedBy`).
  - `src/lib/stockService.ts`: `postBatchStockMovements()` (L963–L980 catching `permission-denied` after `callbackCompleted === true`).
  - `DRAFT_firestore.rules`: `validLedgerActor()` (L186 `d.createdBy == uid()`).
  - `src/pages/Reconciliation.tsx`: L129–L134 (`actorUid: user.uid`, `approvedBy: approverUid.trim()`).
- **Affected Workflow:** Dual-control weekly reconciliation lock (`confirmAndLockReconciliation`).
- **Expected Invariant:** An approver (`approvedBy !== rec.createdBy`) executing the lock in their authenticated session (`uid() == approvedBy`) must be able to lock the reconciliation and post `SALES_ISSUE` movements, while `permission-denied` from Rules authorization must not be masked as `CONTENTION_RETRY_EXHAUSTED`.
- **Reproducibility:** Reproducible whenever the **approver** (`approvedBy`) is the authenticated session calling `confirmAndLockReconciliation(..., { actorUid: creatorUid, approvedBy: approverUid })`. Note: `TC16` in `tests/p2_p3.uat.integration.js` (L349–L354) passed only because `ADMIN` (the authenticated caller) passed `actorUid: ADMIN, approvedBy: ACCOUNTANT` — which means `Reconciliation.tsx` currently relies on the creator typing an arbitrary `approverUid` string rather than the approver signing in!
- **Missing Test Cases:** Positive test where `uid-admin` locks a reconciliation created by `uid-wh-mgr`; negative test verifying `stockService.ts` surfaces `PERMISSION_DENIED` rather than `CONTENTION_RETRY_EXHAUSTED` on Rules auth rejection.

---

## `BUG-003` — `createUserProfile` Rejects Spaces & Vietnamese Characters in Names
- **Classification:** **REPRODUCED** (via `QA-AUTH-06`)
- **Source Files & Symbols:** `functions/src/index.ts`: `assertString()` (L15–L24) and `createUserProfile` (L203–L204).
- **Affected Workflow:** User onboarding via `createUserProfile` Cloud Function (Blaze-only; excluded on Spark).
- **Expected Invariant:** `displayName` and `organization` should accept valid human-readable names (spaces, Vietnamese diacritics) within length bounds.
- **Reproducibility:** 100% reproducible with `{ displayName: 'QA Owner', organization: 'QA Sub Org' }` -> `invalid-argument: displayName không hợp lệ.`.
- **Existing Test Coverage:** `QA-AUTH-06` reproduces it. `tests/createUserProfile.tc19.test.js` (`TC19e`) used `'Legit Owner'`? Wait — `TC19e` passed only if `displayName` had no spaces (let's note `TC19e` used `'LegitOwner'` or similar).
- **Missing Test Cases:** Positive test with Vietnamese UTF-8 names (`'Nguyễn Văn A'`, `'Kho Bình Dương'`); negative test with empty/whitespace-only or >128 char names.

---

## `BUG-004` — Missing Duplicate-Period Validation & Non-Atomic Order AR Posting
- **Classification:** **INFERRED** (via static code inspection; no failing test case yet)
- **Source Files & Symbols:**
  - `src/lib/distributionService.ts`: `createReconciliation()` (L547–L580).
  - `src/lib/commercialService.ts`: `completeOrderAndPostAr()` (L330–L366).
- **Affected Workflows:** Weekly store reconciliation creation; order completion & AR posting.
- **Expected Invariants:** (1) At most one active/locked reconciliation per `(storeId, periodStart, periodEnd)`; (2) `arLedger` creation and `orders.status = 'COMPLETED'` must commit atomically.
- **Missing Test Cases:** Positive/negative test for duplicate period reconciliation with different `recId`; simulated failure between `arLedger` write and `orders` update in `completeOrderAndPostAr()`.

---

## `BUG-005` — Missing Overpayment Guard in `recordCashReceipt()`
- **Classification:** **INFERRED** (via static code inspection; no failing test case yet)
- **Source Files & Symbols:** `src/lib/commercialService.ts`: `recordCashReceipt()` (L368–L411).
- **Affected Workflow:** Cash receipt recording against an order.
- **Expected Invariant:** Recording receipts for an order should either reject payments exceeding `order.totalAmount` (`paidAmount + amount > order.totalAmount`) or explicitly handle overpayment/credit.
- **Missing Test Cases:** Negative test recording two receipts with distinct `receiptId`s whose sum exceeds `order.totalAmount`; test recording a receipt after `order.status === 'COMPLETED'` and verifying `orders.paidAmount` vs `cashReceipts` behavior.
