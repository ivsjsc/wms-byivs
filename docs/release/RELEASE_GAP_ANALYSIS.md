# RELEASE GAP ANALYSIS — WMS by IVS

**Date:** 2026-11-28  
**Current Android Version:** `versionCode 2`, `versionName "1.0.1"` (`vn.ivsjsc.wms`)  
**Target Release:** `versionCode 3`, `versionName "1.0.2"` (Release Candidate)

---

## 1. Blocking Defects Requiring Owner Decision & Fix

| ID | Severity | Status | Summary | Decision Gate |
|:---|:---|:---|:---|:---|
| **BUG-001** | High | REPRODUCED | `DRAFT_firestore.rules` / `firestore.rules` `Null value error` when `WAREHOUSE_STAFF` / `STORE_MANAGER` reads non-existent `inventoryBalances` / `stockLedger` / `stockReservations` / `inventory` doc | **Decision 1** |
| **BUG-002** | High | REPRODUCED | `confirmAndLockReconciliation()` sets `createdBy: params.actorUid` instead of `params.approvedBy`, failing Rules; `stockService.ts` masks `permission-denied` as `CONTENTION_RETRY_EXHAUSTED`; `Reconciliation.tsx` uses manual `approverUid` input | **Decision 2** |
| **BUG-003** | Medium | REPRODUCED | `createUserProfile` Cloud Function rejects spaces & Vietnamese Unicode in `displayName` & `organization` | (Functions fix; Spark excluded) |
| **BUG-004** | Medium | INFERRED | `createReconciliation()` lacks duplicate `(storeId, periodStart, periodEnd)` check; `completeOrderAndPostAr()` is non-atomic | **Decision 3** |
| **BUG-005** | Low/Med | INFERRED | `recordCashReceipt()` lacks overpayment & `CANCELLED` order guard | **Decision 4** |
| **Legacy Tests** | Maintenance | FAILED (0/9) | `tests/firestore.rules.test.js` uses removed `@firebase/rules-unit-testing` v1 `firestoreWithAuth()` | **Decision 5** |

---

## 2. Web & Android Completion Gaps

1. **Web Build & Bundle:** Verify `npm run build` (`vite build`) succeeds cleanly after fixes and check bundle size / chunking.
2. **Android Build & Signing:**
   - Bump `versionCode` `2 -> 3` and `versionName` `"1.0.1" -> "1.0.2"` in `android/app/build.gradle`.
   - Run `npm run android:sync` after Web finalization.
   - Build signed Release APK (`assembleRelease`) and Release AAB (`bundleRelease`), verify signatures with `apksigner` / `jarsigner`, and compute SHA-256 checksums.
3. **Production Config Verification:** Confirm `.env` (not `.env.emulator`) is bundled into `dist/` for the release build so no emulator endpoints are embedded.
4. **Full QA Regression:** Re-run all `tests/backend/**/*.qa.test.mjs`, `inventory.service.integration.js`, `p2_p3.uat.integration.js`, and Jest Rules suites after fixes.
