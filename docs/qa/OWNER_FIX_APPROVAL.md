# OWNER FIX APPROVAL — WMS by IVS Remediation Specification

**Document Status:** **AWAITING OWNER APPROVAL**  
**Prepared:** 2026-11-28  
**Scope:** Complete root cause analysis, fix specification, test matrix, and governance plan for `BUG-001` through `BUG-005`. No application code, Security Rules, or production configurations have been modified.

---

## 1. Executive Summary

Following the Backend QA assessment (`37/40` new QA tests passing, `24/24` P1–P3 integration tests passing, `4/5` Jest suites passing) and the read-only Post-QA Change Audit, **5 defects** were identified:
- **2 High-severity (`REPRODUCED`):**
  - `BUG-001`: Firestore Security Rules `Null value error` blocks `WAREHOUSE_STAFF` and `STORE_MANAGER` from reading non-existent `inventoryBalances` documents inside `runTransaction` before first balance creation.
  - `BUG-002`: `confirmAndLockReconciliation()` fails under Rules when executed by the approver (`approvedBy !== actorUid`), and `stockService.ts` misclassifies the resulting `permission-denied` as `CONTENTION_RETRY_EXHAUSTED`.
- **1 Medium-severity (`REPRODUCED`):**
  - `BUG-003`: `createUserProfile` Cloud Function rejects spaces and Vietnamese Unicode characters in `displayName` and `organization`.
- **2 Medium/Low-severity (`INFERRED` — static inspection only, not yet reproduced by a failing test):**
  - `BUG-004`: `createReconciliation()` lacks duplicate-period validation, and `completeOrderAndPostAr()` writes `arLedger` and `orders` non-atomically.
  - `BUG-005`: `recordCashReceipt()` lacks an overpayment guard when receipts with distinct `receiptId`s exceed `order.totalAmount`.

Per `AGENTS.md` and project governance, `DRAFT_firestore.rules` is the target for Rules development; active `firestore.rules` will not be edited or deployed without explicit Owner approval.

---

## 2. Root Cause Analysis & Fix Specification

### 2.1 `BUG-001` — Firestore Rules Null-Document Access Failure (`REPRODUCED`)

- **Exact Source Files & Symbols:**
  - `DRAFT_firestore.rules` (and `firestore.rules`): `stockLedger/{ledgerId}` (L595–599), `inventoryBalances/{balId}` (L616–618), `stockReservations/{reservationId}` (L627–629), `inventory/{inventoryId}` (L698–700).
  - `src/lib/stockService.ts`: `postBatchStockMovements` (`txn.get(balRef)` prior to `txn.set(balRef, ...)`).
- **Root Cause:** `allow get` rules for `WAREHOUSE_STAFF` and `STORE_MANAGER` evaluate `existing().locationId` (or `existing().fromLocationId` / `existing().toLocationId` / `existing().warehouseId`) without checking whether the document exists (`resource == null`). When `resource == null`, `existing()` (`resource.data`) is `null`, throwing `Null value error`.
- **Business Impact:** `WAREHOUSE_STAFF` cannot receive or transfer a SKU into an assigned warehouse if that SKU has never been stocked there before; `STORE_MANAGER` hits the same failure on non-existent balance/reservation lookups.
- **Current Behavior:** `txn.get(balRef)` fails with `7 PERMISSION_DENIED: Null value error` at L616.
- **Expected Behavior:** `get()` on a non-existent document returns `exists() === false` for org members, while `get()` on an existing document continues to enforce strict location/store scoping, and `list` remains denied for `WAREHOUSE_STAFF` and `STORE_MANAGER`.
- **Proposed Implementation (Least-Privilege):**
  - Guard `allow get` with `resource == null || ...` on the 4 collections:
    - `inventoryBalances/{balId}`: `allow get: if isMember(orgId) && (resource == null || canListRestrictedStock(orgId) || hasLocationAccess(orgId, existing().locationId));`
    - `stockLedger/{ledgerId}`: `allow get: if isMember(orgId) && (resource == null || canListRestrictedStock(orgId) || hasLocationAccess(orgId, existing().fromLocationId) || hasLocationAccess(orgId, existing().toLocationId));`
    - `stockReservations/{reservationId}`: `allow get: if isMember(orgId) && (resource == null || canListRestrictedStock(orgId) || hasLocationAccess(orgId, existing().locationId));`
    - `inventory/{inventoryId}`: `allow get: if isMember(orgId) && (resource == null || canListRestrictedStock(orgId) || hasLocationAccess(orgId, existing().warehouseId));`
- **Firestore Rules Implications:** `allow list` remains unchanged (`canListRestrictedStock(orgId)`). `allow create` continues to enforce `validLinkedBalanceCreate` + `validMovementLocationAccessForRole`.
- **Data Integrity & Security Implications:** Zero data exposure — a `get()` on a non-existent document returns no data; existing documents remain strictly scoped to `warehouseAccess` / `storeIds`.
- **Test Cases:**
  - *Positive:* `WAREHOUSE_STAFF` posts first-time `PURCHASE_RECEIPT` into `wh-a` (`QA-WH-01`); `STORE_MANAGER` reads non-existent `inventoryBalances/{sku}__loc-store-a` and posts `CONSIGNMENT_OUT` to `loc-store-a`.
  - *Negative:* `WAREHOUSE_STAFF` still denied `get()` on existing `wh-b` balance, denied `create` at `wh-b`, and denied `list` on `inventoryBalances` / `stockLedger`.
- **Regression Requirements:** `tests/inventory.rules.test.js`, `tests/p4.rbac.rules.test.js`, `tests/backend/warehouse/warehouse.qa.test.mjs`, `tests/backend/authorization/rbac-tenant.qa.test.mjs`.
- **Rollback:** Revert `DRAFT_firestore.rules` (or restore `rollback/baseline-firestore.rules` if promoted).

---

### 2.2 `BUG-002` — Reconciliation Approval Identity Mismatch & Contention Error Masking (`REPRODUCED`)

- **Exact Source Files & Symbols:**
  - `src/lib/distributionService.ts`: `confirmAndLockReconciliation()` (L582–651, specifically L591–593, L618, L636, L645).
  - `src/lib/stockService.ts`: `postBatchStockMovements()` (L963–980).
  - `src/pages/Reconciliation.tsx`: L129–134.
  - `DRAFT_firestore.rules`: `validLedgerActor()` (L186 `d.createdBy == uid()`).
- **Root Cause:**
  1. `confirmAndLockReconciliation` generates `SALES_ISSUE` movements with `createdBy: params.actorUid` (the reconciliation creator), but when the **approver** (`approvedBy`) executes the lock in their authenticated session (`uid() === params.approvedBy`), `DRAFT_firestore.rules` L186 rejects the ledger write because `d.createdBy !== uid()`.
  2. `stockService.ts` L963 retries any `permission-denied` error after `callbackCompleted === true` up to `MAX_CONTENTION_RETRIES` (3) times and throws `CONTENTION_RETRY_EXHAUSTED`, masking the authorization error.
- **Business Impact:** True two-user dual-control reconciliation locking (Creator creates `COUNTED`, Approver signs in and locks `LOCKED`) fails completely.
- **Current Behavior:** Calling `confirmAndLockReconciliation` as `uid-admin` with `actorUid: 'uid-wh-mgr', approvedBy: 'uid-admin'` fails with `CONTENTION_RETRY_EXHAUSTED`.
- **Expected Behavior:**
  - Creator (`rec.createdBy`) and Approver (`approvedBy`) identities remain distinct and preserved on `reconciliations/{recId}` (`rec.createdBy` is never overwritten).
  - Dual-control enforces `rec.createdBy !== params.approvedBy` (in addition to `params.actorUid !== params.approvedBy`).
  - The `SALES_ISSUE` ledger entries created during the lock record `createdBy: params.approvedBy` (the authenticated approver committing the lock transaction), while the reconciliation document preserves both `createdBy` (original creator) and `approvedBy` (approver) + `lockedAt`.
  - Non-contention `permission-denied` errors in `stockService.ts` are not masked as `CONTENTION_RETRY_EXHAUSTED` (or surface the underlying `PERMISSION_DENIED` cause).
- **Proposed Implementation:**
  1. In `confirmAndLockReconciliation()` (`distributionService.ts`):
     - Validate `rec.createdBy !== params.approvedBy` (preserving creator identity; throw `APPROVAL_REQUIRED` if the creator attempts to self-approve).
     - Set `createdBy: params.approvedBy` on the `SALES_ISSUE` movements so `d.createdBy == uid()` holds when the approver executes the lock, and preserve `rec.createdBy` untouched on `reconciliations/{recId}` while setting `approvedBy: params.approvedBy`, `lockedAt: now`, `status: 'LOCKED'`.
  2. In `postBatchStockMovements()` (`stockService.ts`):
     - Track whether any existing `inventoryBalances` or `stockReservations` were read (if none were read, or if `d.createdBy` mismatch / static Rule failure occurs repeatedly, distinguish or rethrow `PERMISSION_DENIED` rather than claiming `CONTENTION_RETRY_EXHAUSTED` when all retries fail with `permission-denied` and no concurrent mutation occurred — or keep contention retry only when at least one existing balance/reservation was read, and surface `PERMISSION_DENIED` if the final error is `permission-denied` with `0` balance conflicts).
  3. In `Reconciliation.tsx`:
     - Pass `actorUid: rec.createdBy` (or current user as `approvedBy` when approving) — requires Owner confirmation on UI workflow (see Section 8).
- **Firestore Rules Implications:** None required if `createdBy: params.approvedBy` is used for `SALES_ISSUE`; Rules continue enforcing `d.createdBy == uid()` and `existing().status != 'LOCKED'`.
- **Data Integrity & Security Implications:** Preserves full dual-control audit trail (`rec.createdBy` = counter/creator, `rec.approvedBy` = locker/approver, `stockLedger.createdBy` = executing approver, `arLedger.createdBy` = executing approver).
- **Test Cases:**
  - *Positive:* `uid-wh-mgr` creates `rec-w1`; `uid-admin` locks `rec-w1` (`actorUid: 'uid-wh-mgr', approvedBy: 'uid-admin'`), verifying `rec-w1.createdBy === 'uid-wh-mgr'`, `rec-w1.approvedBy === 'uid-admin'`, `status === 'LOCKED'`, and ledger↔balance reconciliation (`QA-REC-01`).
  - *Negative:* `uid-wh-mgr` attempting to lock their own `rec-w1` (`approvedBy === rec.createdBy`) throws `APPROVAL_REQUIRED`; mismatched `uid()` throws `PERMISSION_DENIED` instead of `CONTENTION_RETRY_EXHAUSTED`.
- **Regression Requirements:** `tests/p2_p3.uat.integration.js` (`TC16`), `tests/inventory.service.integration.js`, `tests/backend/reconciliation/reconciliation.qa.test.mjs`, `tests/backend/concurrency/concurrency.qa.test.mjs`.
- **Rollback:** Revert `distributionService.ts` and `stockService.ts` changes.

---

### 2.3 `BUG-003` — Vietnamese Unicode & Spaces Rejected in `createUserProfile` (`REPRODUCED`)

- **Exact Source Files & Symbols:** `functions/src/index.ts`: `assertString()` (L15–24), `createUserProfile` (L203–204).
- **Root Cause:** `createUserProfile` validates `displayName` and `organization` using `assertString()`, which enforces `/^[a-zA-Z0-9_.@-]+$/` (identifier regex).
- **Business Impact:** Any user with spaces or Vietnamese diacritics in their name or warehouse name cannot onboard via `createUserProfile` (Blaze environments).
- **Current Behavior:** Calling `createUserProfile` with `displayName: 'QA Owner'` throws `invalid-argument: displayName không hợp lệ.`.
- **Expected Behavior:** `displayName` and `organization` accept valid UTF-8 / Vietnamese names with spaces (`1..128` chars after trim), while `orgId`, `username`, and `warehouseAccess` continue using strict identifier validation `assertString()`.
- **Proposed Implementation:**
  - Add `assertDisplayText(value: unknown, field: string, max = 128): string` in `functions/src/index.ts` that checks `typeof value === 'string'`, trims, rejects empty or `> max`, and rejects control characters (`[\x00-\x1F\x7F]`).
  - Use `assertDisplayText` only for `displayName` and `organization` in `createUserProfile`. Keep `assertString()` unchanged for `orgId`, `username`, `password`, and `warehouseAccess`.
- **Firestore Rules / Data Integrity / Security Implications:** No weakening of identifier regexes (`orgId`, `username`, `sku` remain strictly `[a-zA-Z0-9_.@-]+`). Control characters are still blocked.
- **Test Cases:**
  - *Positive:* `createUserProfile` succeeds with `displayName: 'Nguyễn Văn A'`, `organization: 'Kho Bình Dương 01'`.
  - *Negative:* Empty/whitespace-only (`'   '`), `>128` chars, or control chars (`'\n\x00'`) throw `invalid-argument`.
- **Regression Requirements:** `tests/createUserProfile.tc19.test.js`, `tests/backend/authentication/auth.qa.test.mjs`. Note: Functions are excluded on Spark production; if Blaze is enabled later, rebuild and deploy Functions.
- **Rollback:** Revert `functions/src/index.ts` and rebuild `functions/lib/index.js`.

---

### 2.4 `BUG-004` — Duplicate Reconciliation Period & Non-Atomic Order AR Posting (`INFERRED`)

- **Exact Source Files & Symbols:**
  - `src/lib/distributionService.ts`: `createReconciliation()` (L547–580).
  - `src/lib/commercialService.ts`: `completeOrderAndPostAr()` (L330–366).
- **Root Cause (Inferred):**
  1. `createReconciliation` writes `organizations/{orgId}/reconciliations/{recId}` via `setDoc` without checking if another reconciliation already exists for `(storeId, periodStart, periodEnd)`.
  2. `completeOrderAndPostAr` executes `setDoc(arLedger/AR_ORDER_{orderId})` followed by `updateDoc(orders/{orderId}, { status: 'COMPLETED' })` as two separate network calls instead of an atomic `writeBatch` / `runTransaction`.
- **Business Impact (Potential):** Duplicate reconciliations for the same store/period could double-post `SALES_ISSUE` and `arLedger`; a partial failure in `completeOrderAndPostAr` leaves `arLedger` created while `orders.status` stays `SHIPPED`/`DELIVERED` (blocking retry because `arLedger` is append-only).
- **Proposed Implementation:**
  1. In `createReconciliation()`: Query `reconciliations` where `storeId == params.storeId` and `periodStart == params.periodStart` and `periodEnd == params.periodEnd` (limit 1); if a doc exists with a different `recId` (or if `recId` already exists and is `LOCKED`), throw `StockServiceError('DUPLICATE_REQUEST', ...)`.
  2. In `completeOrderAndPostAr()`: Use `writeBatch(db)` (or `runTransaction`) to commit `arLedger/{arEntryId}` and `orders/{orderId}` (`status: 'COMPLETED'`) atomically.
- **Firestore Rules / Data Integrity / Security Implications:** Requires no Rules change (`arLedger` `allow create` and `orders` `allow update` both succeed in a `writeBatch`). Note: `createReconciliation` query on `(storeId, periodStart, periodEnd)` may require checking composite index or filtering in-memory on `where('storeId', '==', params.storeId)` (note `firestore.indexes.json` already has `(orgId, storeId, periodEnd DESC)`).
- **Test Cases:**
  - *Positive:* Creating a reconciliation for a new period succeeds; `completeOrderAndPostAr` atomically creates `arLedger` and sets `COMPLETED`.
  - *Negative:* Creating a second reconciliation for the same `(storeId, periodStart, periodEnd)` with a different `recId` is rejected.
- **Regression Requirements:** `tests/p2_p3.uat.integration.js`, `tests/backend/reconciliation/reconciliation.qa.test.mjs`, `tests/backend/finance/finance.qa.test.mjs`.
- **Rollback:** Revert `distributionService.ts` and `commercialService.ts`.

---

### 2.5 `BUG-005` — Missing Overpayment Guard in `recordCashReceipt()` (`INFERRED`)

- **Exact Source Files & Symbols:** `src/lib/commercialService.ts`: `recordCashReceipt()` (L368–411).
- **Root Cause (Inferred):** `recordCashReceipt` checks `amount > 0` and writes `cashReceipts/{receiptId}` (append-only in Rules), then updates `orders.paidAmount` if status is not `COMPLETED`/`CANCELLED`. It does not check whether `existingPaid + amount > order.totalAmount` (nor does it track `paidAmount` on `COMPLETED` orders).
- **Business Impact (Potential):** A user submitting a second receipt with a new `receiptId` can overpay an order without warning, or pay an already `PAID`/`CANCELLED` order.
- **Proposed Implementation (Pending Owner Business Rule Decision):**
  - Read `order` (and/or sum existing `cashReceipts` for `orderId` if `COMPLETED`) before writing `cashReceipts/{receiptId}`:
    - **Option A (Recommended — Strict Guard):** Reject payments on `CANCELLED` orders and reject payments where `currentPaid + amount > order.totalAmount` with `StockServiceError('INVALID_QUANTITY', 'Payment exceeds order outstanding balance')`.
    - **Option B (Allow with Explicit Overpayment/Credit Flag):** Allow excess payment only when `allowOverpayment: true` and record `overpaymentAmount` / customer credit entry.
  - **Do not silently discard or misclassify excess payments.**
- **Test Cases:**
  - *Positive:* Partial payments summing to `<= order.totalAmount` succeed.
  - *Negative:* Payment exceeding `order.totalAmount` (via new `receiptId`) or targeting a `CANCELLED` order is rejected per approved rule.
- **Regression Requirements:** `tests/backend/finance/finance.qa.test.mjs`, `tests/p2_p3.uat.integration.js`.
- **Rollback:** Revert `commercialService.ts`.

---

## 3. Implementation Sequence & Logical Change Groups

1. **Commit Group 1 — Critical Security & Dual-Control Fixes (`BUG-001`, `BUG-002`):**
   - `DRAFT_firestore.rules`: Add `resource == null ||` guards on `allow get` (L595, L616, L627, L698).
   - `src/lib/distributionService.ts`: Enforce `rec.createdBy !== params.approvedBy`, set `createdBy: params.approvedBy` on `SALES_ISSUE` movements in `confirmAndLockReconciliation()`.
   - `src/lib/stockService.ts`: Preserve `PERMISSION_DENIED` instead of misclassifying non-contention auth failures as `CONTENTION_RETRY_EXHAUSTED`.
   - `tests/backend/warehouse/warehouse.qa.test.mjs` & `tests/backend/reconciliation/reconciliation.qa.test.mjs`: Add `STORE_MANAGER` & `PERMISSION_DENIED` assertions.
2. **Commit Group 2 — Cloud Function Unicode Support (`BUG-003`):**
   - `functions/src/index.ts` (+ rebuild `functions/lib/index.js`): Add `assertDisplayText()` for `displayName` and `organization`.
   - `tests/backend/authentication/auth.qa.test.mjs` & `tests/createUserProfile.tc19.test.js`: Add Vietnamese UTF-8 positive & invalid-text negative tests.
3. **Commit Group 3 — Data Integrity & Finance Guards (`BUG-004`, `BUG-005` — after Owner decision):**
   - `src/lib/distributionService.ts`: Duplicate-period check in `createReconciliation()`.
   - `src/lib/commercialService.ts`: Atomic `writeBatch` in `completeOrderAndPostAr()`; approved overpayment guard in `recordCashReceipt()`.
   - `tests/backend/reconciliation/reconciliation.qa.test.mjs` & `tests/backend/finance/finance.qa.test.mjs`: Add positive/negative tests.
4. **Commit Group 4 — Full Regression & Obsolete Harness Cleanup:**
   - Migrate or retire obsolete v1 `tests/firestore.rules.test.js` (per Owner preference).
   - Run `npm run lint`, `npm run build`, all `tests/backend/**/*.qa.test.mjs`, `tests/inventory.service.integration.js`, `tests/p2_p3.uat.integration.js`, and all Jest suites on Emulator (and Staging before production promote).

---

## 4. File-Level Change List

| File | Defect / Task | Change Type |
|:---|:---|:---|
| `DRAFT_firestore.rules` | `BUG-001` | Modify `allow get` on 4 collections (`resource == null \|\|`) |
| `src/lib/distributionService.ts` | `BUG-002`, `BUG-004` | Fix `confirmAndLockReconciliation` actor/approver; add duplicate-period check |
| `src/lib/stockService.ts` | `BUG-002` | Fix `permission-denied` vs `CONTENTION_RETRY_EXHAUSTED` classification |
| `src/pages/Reconciliation.tsx` | `BUG-002` | Align UI lock call with approved dual-control flow (if Owner approves) |
| `functions/src/index.ts` (+ `lib/index.js`) | `BUG-003` | Add `assertDisplayText` for `displayName` & `organization` |
| `src/lib/commercialService.ts` | `BUG-004`, `BUG-005` | Atomic `completeOrderAndPostAr` + `recordCashReceipt` overpayment guard |
| `tests/backend/**`, `tests/firestore.rules.test.js` | Regression | Add new test cases; migrate/retire obsolete v1 test |

---

## 5. Test Matrix

| Bug ID | Automated Suite | Positive Cases | Negative Cases |
|:---|:---|:---|:---|
| `BUG-001` | `warehouse.qa.test.mjs`, `inventory.rules.test.js` | `WAREHOUSE_STAFF` creates first balance at `wh-a`; `STORE_MANAGER` at `loc-store-a` | `WAREHOUSE_STAFF` denied `wh-b` & `list`; `STORE_MANAGER` denied `store-b` |
| `BUG-002` | `reconciliation.qa.test.mjs`, `p2_p3.uat.integration.js` | `uid-admin` locks rec created by `uid-wh-mgr`; `createdBy` preserved | Self-approval throws `APPROVAL_REQUIRED`; auth failure throws `PERMISSION_DENIED` |
| `BUG-003` | `auth.qa.test.mjs`, `createUserProfile.tc19.test.js` | `'Nguyễn Văn A'`, `'Kho Bình Dương'` accepted | Empty/whitespace, `>128` chars, control chars rejected; `orgId` still strict |
| `BUG-004` | `reconciliation.qa.test.mjs`, `finance.qa.test.mjs` | Distinct periods succeed; atomic order AR completion | Duplicate `(storeId, periodStart, periodEnd)` rejected |
| `BUG-005` | `finance.qa.test.mjs` | Partial + final receipts `<= totalAmount` succeed | Excess payment / `CANCELLED` order payment handled per Owner rule |

---

## 6. Risks & Mitigations

- **Risk:** `BUG-002` UI (`Reconciliation.tsx`) currently lets a single logged-in user type any `approverUid` string. **Mitigation:** Enforce `rec.createdBy !== approvedBy` in `distributionService.ts` and align `Reconciliation.tsx` so the approver signs in to lock.
- **Risk:** `BUG-004` query on `reconciliations` could hit missing composite index if filtering on 3 fields (`storeId`, `periodStart`, `periodEnd`). **Mitigation:** Query by `where('storeId', '==', params.storeId)` (or `rec.periodEnd` using existing `(orgId, storeId, periodEnd DESC)` index) and check `periodStart`/`periodEnd` overlap in-memory.
- **Risk:** `DRAFT_firestore.rules` vs `firestore.rules` drift. **Mitigation:** Keep `firestore.rules` untouched until Owner explicitly approves promotion after all emulator and staging checks pass.

---

## 7. Acceptance Criteria

1. `npm run lint` (`tsc --noEmit`) and `npm run build` (`vite build`) pass with exit code `0`.
2. `tests/backend/**/*.qa.test.mjs` passes **100%** (including `QA-WH-01`, `QA-REC-01`, `QA-AUTH-06`, and new `BUG-004`/`BUG-005` tests).
3. `tests/inventory.service.integration.js`, `tests/p2_p3.uat.integration.js`, and all Jest suites pass **100%**.
4. `git diff firestore.rules` remains empty until Owner explicitly authorizes promotion.

---

## 8. Explicit Owner Decisions Required

Before implementation begins, please confirm:
1. **`BUG-001` Rules Promotion:** Approve editing `DRAFT_firestore.rules` now, and confirm whether `firestore.rules` should be updated in a separate Owner-approved step after emulator verification.
2. **`BUG-002` Dual-Control Workflow:** Confirm that `confirmAndLockReconciliation` should be executed by the **approver** (`uid() === approvedBy`, with `rec.createdBy !== approvedBy` enforced), and whether `Reconciliation.tsx` should be updated accordingly (removing the manual `approverUid` text input in favor of the signed-in approver locking a `COUNTED`/`DISCREPANCY` reconciliation).
3. **`BUG-004` Duplicate Period Rule:** Confirm whether duplicate `(storeId, periodStart, periodEnd)` should be blocked only when an existing reconciliation is `COUNTED`/`DISCREPANCY`/`CONFIRMED`/`LOCKED` (or also `DRAFT`), and whether overlapping date ranges should also be rejected.
4. **`BUG-005` Overpayment Business Rule:** Choose **Option A** (reject any receipt where `paidAmount + amount > order.totalAmount`, and reject receipts on `CANCELLED` orders) or **Option B** (allow excess payment only as an explicit customer credit/advance).
5. **Legacy `tests/firestore.rules.test.js`:** Confirm whether to migrate `tests/firestore.rules.test.js` to `@firebase/rules-unit-testing` v2 or remove/archive it.
