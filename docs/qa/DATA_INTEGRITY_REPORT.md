# DATA INTEGRITY REPORT — WMS by IVS

**Scope:** `stockLedger`, `inventoryBalances`, `stockReservations`, `idempotencyKeys`, `reconciliations`, `arLedger`, `cashReceipts`, `auditLogs`.

---

## 1. Verified Invariants & Relationships

1. **Balance Conservation & 4-Bucket Formula (`inventoryBalances`):**
   - Verified across all passing inventory, order, concurrency, and recovery tests via `assertLedgerReconcilesWithBalances()`:
     - `physicalQty == Σ(inbound qty) - Σ(outbound qty)` from `stockLedger`
     - `reservedQty == Σ(qty - releasedQty)` from `stockReservations`
     - `availableQty == physicalQty - reservedQty`
     - `inTransitQty == (locationType == 'IN_TRANSIT' ? physicalQty : 0)`
     - All quantities are non-negative safe integers (`>= 0`).
2. **Bidirectional Coupled Writes & Idempotency:**
   - Security Rules enforce `getAfter()` linkage between `stockLedger`, `idempotencyKeys`, `inventoryBalances`, and `stockReservations`.
   - Duplicate movement requests with identical `idempotencyKey` and fingerprint return the original `ledgerId` without double-posting; conflicting payloads with the same `idempotencyKey` throw `IDEMPOTENCY_CONFLICT`.
3. **Integer & `-0` Serialization Guardrail:**
   - `normalizeIntDelta()` normalizes `-0` to `+0` and rejects floats/`NaN`/`Infinity`.
   - `DRAFT_firestore.rules` rejects `doubleValue: -0.0` with `PERMISSION_DENIED` (`is int`).
4. **Append-Only Audit & Financial Ledgers:**
   - `stockLedger`, `idempotencyKeys`, `arLedger`, `cashReceipts`, and `auditLogs` reject all `update` and `delete` operations even by `OWNER`.

---

## 2. Data Integrity & Recovery Gaps Identified

1. **Duplicate Period Prevention Missing in `createReconciliation()` (`distributionService.ts`):**
   - `createReconciliation` writes directly to `organizations/{orgId}/reconciliations/{recId}` via `setDoc` without querying whether an active or `LOCKED` reconciliation already exists for the same `(storeId, periodStart, periodEnd)`. A caller passing a new `recId` can create overlapping/duplicate period reconciliations.
2. **Non-Atomic `completeOrderAndPostAr()` (`commercialService.ts`):**
   - `setDoc(arLedger/AR_ORDER_{orderId})` and `updateDoc(orders/{orderId}, { status: 'COMPLETED' })` are executed as two separate writes rather than a single `writeBatch`/`runTransaction`. If the second write fails, `arLedger` has an entry while `orders.status` remains `SHIPPED`/`DELIVERED`, and retrying `completeOrderAndPostAr` will fail on `arLedger` `allow update: if false`.
3. **Overpayment Guard Missing in `recordCashReceipt()` (`commercialService.ts`):**
   - `recordCashReceipt` prevents duplicate `receiptId` via append-only `cashReceipts` Rules, but does not prevent recording a second receipt with a new `receiptId` that exceeds `order.totalAmount`.
