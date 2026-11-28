# TEST COVERAGE GAPS & QUALITY AUDIT

**Audit Date:** 2026-11-28

---

## 1. Test Totals Reconciliation

| Test Suite / Command | Suites | Total | Passed | Failed | Root Cause of Failures |
|:---|:---:|:---:|:---:|:---:|:---|
| New QA Suites (`tests/backend/**/*.qa.test.mjs`) | 10 | 40* | 37* | 3 | **3 Real Backend Defects:** `QA-WH-01` (`BUG-001`), `QA-REC-01` (`BUG-002`), `QA-AUTH-06` (`BUG-003`) |
| Existing Integration (`inventory.service.integration.js` + `p2_p3.uat.integration.js`) | 9 | 24 | 24 | 0 | — |
| Existing Jest (`createUserProfile.tc19`, `spark.onboarding`, `p4.rbac`, `inventory.rules`) | 4 | 37 | 37 | 0 | — |
| Obsolete Jest (`tests/firestore.rules.test.js`) | 1 | 9 | 0 | 9 | **Obsolete Test Harness:** uses removed `@firebase/rules-unit-testing` v1 `testEnv.firestoreWithAuth()` |
| **Combined Totals** | **24** | **110** | **98** | **12** | 3 real defects + 9 obsolete v1 harness errors |

*\*Note: `inventory.qa.test.mjs` (5/5) was re-run individually in `task-159` after fixing two test-input typos (`sentQty`, `receivedItems`), bringing the new QA suites to 37/40 passing.*

---

## 2. Security Rules Verification Quality

- **Actual Rules Evaluation:** All RBAC, tenant-isolation, immutability, and coupled-write tests (`rbac-tenant.qa.test.mjs`, `rules-matrix.qa.test.mjs`, `inventory.rules.test.js`, `p4.rbac.rules.test.js`, `spark.onboarding.rules.test.js`) run against `DRAFT_firestore.rules` in the Firestore Emulator via `@firebase/rules-unit-testing`.
- **Fixture Validity:** QA fixtures use valid schema v1 documents (`NU-RB012-WHT-38-A`, VND integer prices `450000`/`300000`, valid `LocationType`s, and 9 canonical RBAC roles).

---

## 3. Uncovered Business Workflows & Missing Test Cases

1. **Duplicate Reconciliation Period (`BUG-004`):** No test attempts to create two reconciliations for the same `(storeId, periodStart, periodEnd)` with different `recId`s.
2. **Overpayment & Post-Completion Receipt (`BUG-005`):** No test submits a second cash receipt with a new `receiptId` exceeding `order.totalAmount`, or tests `recordCashReceipt` after `COMPLETED` (where `orders.paidAmount` is intentionally skipped).
3. **`STORE_MANAGER` First-Time Consignment Balance (`BUG-001`):** No test verifies `STORE_MANAGER` reading/creating a non-existent `inventoryBalances` doc.
4. **Unicode / Vietnamese Names in `createUserProfile` (`BUG-003`):** No positive test with Vietnamese diacritics.
5. **Live Cloud Functions HTTP/Callable Transport & Staging Project:** Tested only via `.run()` on local emulators; not tested through Functions Emulator HTTP endpoint or a real Staging Firebase project.
6. **Obsolete `tests/firestore.rules.test.js`:** Needs migration to v2 `authenticatedContext()` or archival/removal so `npm test` exits 0.
