# RECOMMENDED FIX PLAN — WMS by IVS (Awaiting Owner Approval)

**Status:** **PENDING OWNER APPROVAL** — No application code or Security Rules have been modified.

---

## Proposed Remediation Sequence

### 1. Fix `BUG-001` (High) — Null-Document Guard in `DRAFT_firestore.rules`
- **Target:** `DRAFT_firestore.rules` (and promote to `firestore.rules` only after Owner approval).
- **Change:** Add `resource == null ||` before `existing()` property access on `allow get`:
  - `stockLedger/{ledgerId}` (L595–599)
  - `inventoryBalances/{balId}` (L616–618)
  - `stockReservations/{reservationId}` (L627–629)
  - `inventory/{inventoryId}` (L698–700)
- **Verification:** Re-run `QA-WH-01` + `tests/inventory.rules.test.js` + `tests/p4.rbac.rules.test.js`, plus add `STORE_MANAGER` non-existent balance test.

### 2. Fix `BUG-002` (High) — Reconciliation Dual-Control & Contention Error Classification
- **Targets:** `src/lib/distributionService.ts`, `src/lib/stockService.ts`, `src/pages/Reconciliation.tsx`.
- **Change:**
  1. In `confirmAndLockReconciliation()`, set `createdBy: params.approvedBy` on generated `SALES_ISSUE` movements (matching the authenticated approver's `uid()` in Rules), while enforcing `rec.createdBy !== params.approvedBy` for true dual-control.
  2. In `stockService.ts` (`postBatchStockMovements`), avoid swallowing non-contention `permission-denied` errors under `CONTENTION_RETRY_EXHAUSTED` (or only retry when `fromLocationId` balances were read and mutated concurrently).
- **Verification:** Re-run `QA-REC-01`, `tests/p2_p3.uat.integration.js`, and `tests/inventory.service.integration.js`.

### 3. Fix `BUG-003` (Medium) — Display Text Validation in `functions/src/index.ts`
- **Target:** `functions/src/index.ts` (`createUserProfile`).
- **Change:** Add `assertDisplayText(value, field, max = 128)` that validates non-empty trimmed strings (`1..128` chars) without restricting to `/^[a-zA-Z0-9_.@-]+$/`, and use it for `displayName` and `organization`.
- **Verification:** Rebuild `functions`, re-run `QA-AUTH-06` and `tests/createUserProfile.tc19.test.js` with Vietnamese/spaced names.

### 4. Fix `BUG-004` & `BUG-005` (Medium / Low) — Data Integrity Guards
- **Targets:** `src/lib/distributionService.ts`, `src/lib/commercialService.ts`.
- **Change:**
  - `createReconciliation()`: Query/check for existing non-cancelled reconciliation on `(storeId, periodStart, periodEnd)`.
  - `completeOrderAndPostAr()`: Wrap `arLedger` `setDoc` + `orders` `updateDoc` in `writeBatch` (or `runTransaction`).
  - `recordCashReceipt()`: Validate `paidAmount + amount <= order.totalAmount` when `orderId` is provided.
- **Verification:** Add unit/integration tests for duplicate period, atomic AR completion, and overpayment rejection.

### 5. Clean Up Obsolete `tests/firestore.rules.test.js`
- **Target:** `tests/firestore.rules.test.js` / `package.json`.
- **Change:** Migrate or retire the obsolete v1 `firestoreWithAuth` suite so `npm test` passes cleanly.
