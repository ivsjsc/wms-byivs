# FINAL SYSTEM AUDIT — WMS by IVS

**Date:** 2026-11-28  
**Firebase Project:** `wms-byivs` (Production untouched; QA executed on `wms-qa-emulator`)

---

## 1. Completed Work & Fixed Defects

| ID | Description | Resolution | Status |
|:---|:---|:---|:---|
| **BUG-001** | Null-document `allow get` failure for `WAREHOUSE_STAFF` / `STORE_MANAGER` | Added `resource == null \|\|` guard on `stockLedger`, `inventoryBalances`, `stockReservations`, `inventory` in `DRAFT_firestore.rules` | VERIFIED |
| **BUG-002** | Reconciliation dual-control identity mismatch | Enforced `rec.createdBy === params.approvedBy` rejection, set `createdBy: params.approvedBy` on `SALES_ISSUE` in `distributionService.ts`, updated `Reconciliation.tsx` to use authenticated `user.uid` | VERIFIED |
| **BUG-003** | Vietnamese Unicode/spaces rejected in `createUserProfile` & special chars in `createSubAccount`/`issueSubAccountToken` passwords | Added `assertDisplayText()` for `displayName` & `organization`, and raw string password check in `functions/src/index.ts` + rebuilt `functions/lib/index.js` | VERIFIED |
| **BUG-004** | Duplicate reconciliation period & non-atomic order AR posting | Added `(storeId, periodStart, periodEnd)` duplicate check in `createReconciliation()`; converted `completeOrderAndPostAr()` to atomic `writeBatch(db)` | VERIFIED |
| **BUG-005** | Missing overpayment & `CANCELLED` order guard (Option A) | Added `CANCELLED` rejection and `currentPaid + amount > order.totalAmount` rejection with atomic `writeBatch` in `recordCashReceipt()` | VERIFIED |
| **Legacy Tests** | `tests/firestore.rules.test.js` v1 API failure | Migrated all 9 tests to `@firebase/rules-unit-testing` v2 API | VERIFIED |
| **Hardening** | `notifications` `allow update` `userId` immutability | Added `(!('userId' in incoming()) \|\| incoming().userId == resource.data.userId)` in `DRAFT_firestore.rules` | VERIFIED |

---

## 2. Modified Files

- `DRAFT_firestore.rules` (active `firestore.rules` untouched per governance)
- `src/lib/distributionService.ts`
- `src/lib/commercialService.ts`
- `src/pages/Reconciliation.tsx`
- `functions/src/index.ts` (+ `functions/lib/index.js`)
- `tests/firestore.rules.test.js`
- `tests/p2_p3.uat.integration.js`
- `tests/backend/warehouse/warehouse.qa.test.mjs`
- `tests/backend/reconciliation/reconciliation.qa.test.mjs`
- `tests/backend/finance/finance.qa.test.mjs`
- `android/app/build.gradle` (`versionCode 3`, `versionName "1.0.2"`)
- `docs/release/*.md`
