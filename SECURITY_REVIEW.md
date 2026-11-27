# SECURITY_REVIEW.md — WMS by IVS Security & Rules Audit (P1–P4)

**Date:** 2026-11-27  
**Reviewed Artifacts:** `DRAFT_firestore.rules`, `src/lib/stockService.ts`, `src/lib/distributionService.ts`, `src/lib/commercialService.ts`, `tests/inventory.rules.test.js`, `tests/p4.rbac.rules.test.js`

---

## 1. Security Invariants Verified (Emulator Tests: 26/26 PASS, exit 0)

| Control | Implementation | Verification |
|:---|:---|:---|
| **Default Deny** | `match /{document=**} { allow read, write: if false; }` | Active across all unmatched paths |
| **Authoritative Membership** | `users/{uid}` lookup (legacy roles normalized to 9-role `RoleV2`); stale custom claims cannot grant access | `tests/inventory.rules.test.js`, `tests/p4.rbac.rules.test.js` |
| **9-Role RBAC + Cost Isolation** | `productCosts/{sku}` readable ONLY by `OWNER`, `ADMIN`, `ACCOUNTANT`, `SALES_MANAGER`; denied for 5 other roles | `tests/p4.rbac.rules.test.js` |
| **Tenant & Store Isolation** | Cross-org reads/writes denied; `STORE_MANAGER` scoped strictly to `storeIds` on balances & reconciliations; `WAREHOUSE_STAFF` scoped to `warehouseAccess` | `tests/inventory.rules.test.js`, `tests/p4.rbac.rules.test.js` |
| **Append-Only Ledgers & Logs** | `stockLedger`, `idempotencyKeys`, `auditLogs`, `arLedger`, `cashReceipts` all enforce `allow update, delete: if false` | `tests/inventory.rules.test.js`, `tests/p4.rbac.rules.test.js` |
| **Locked Period Immutability** | `reconciliations/{recId}` enforces `existing().status != 'LOCKED'` on update; `allow delete: if false` | `tests/p2_p3.uat.integration.js`, `tests/p4.rbac.rules.test.js` |
| **Bidirectional Ledger↔Balance Coupling** | `stockLedger` → `validIdempotencyLedgerLink` (`getAfter(idempotencyKeys)`) → `linkedIdempotencyBalance` (`getAfter(inventoryBalances)`) AND `inventoryBalances` → `linkedNewLedgerBalanceData` (`getAfter(stockLedger)` with `createdAt == request.time`) | 2 dedicated negative tests + 4 positive coupled-write tests PASS |
| **Strict Integer Guard (`is int`)** | All balance/ledger/reservation counters & `unitCost` enforce `is int` in `DRAFT_firestore.rules`; client enforces `normalizeIntDelta()` (`-0` → `+0`, rejects floats/NaN/Infinity) | Negative `increment(-0)`, `increment(5.5)`, and `unitCost: 12.5` tests PASS |
| **Rules Access-Call Budget** | Per-op calls ≤ 3 (well below 10-call per-op limit). Batch bound `MAX_MOVEMENTS_PER_TXN = 5` and `estimateRulesAccessCalls() <= 20` with `postChunkedStockMovements()` | Worst-case 5-SKU test PASS on Emulator; mandatory D2 Staging check |

---

## 2. Active Deploy Blockers (MUST Resolve Before D1/D3)

1. **`KEY_ROTATION_STATUS = PENDING` (BLOCKER):** Legacy `firebase-service-account.json` rotation is still in progress by Owner. **All deployments are blocked** until Owner confirms `KEY_ROTATION_STATUS = DONE`. Note: `scripts/dataHealthReport.mjs` explicitly refuses `firebase-service-account.json` and uses ADC only.
2. **`STAGING_PROJECT_ID = EMPTY` (BLOCKER for D1/D2):** Real staging project not yet provided.
3. **`DATA_BRANCH = UNKNOWN` (BLOCKER for Production Migration/Deploy):** Fresh ADC `DATA_HEALTH.md` exported (7 orgs, 0 float/`-0` anomalies); awaiting Owner confirmation (`REAL` vs `TEST`).
4. **Active `firestore.rules` Untouched:** Production rules have NOT been modified (`git diff firestore.rules` is empty).
