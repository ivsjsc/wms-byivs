# TEST EXECUTION REPORT — WMS by IVS Backend QA

**Execution Date:** 2026-11-28  
**Environment:** Isolated Firebase Auth + Firestore Emulators (`wms-qa-emulator`, `firebase.emulator.json`)  
**Production Safety:** Zero writes or deployments to `wms-byivs`.

---

## 1. Summary Metrics

### 1.1 New Backend QA Suites (`tests/backend/**/*.qa.test.mjs`)
- **Total Test Cases:** 40 (across 10 suites)
- **Passed:** 37
- **Failed:** 3 (`QA-AUTH-06`, `QA-REC-01`, `QA-WH-01` — all 3 expose real backend defects `BUG-003`, `BUG-002`, `BUG-001`)
- **Blocked / Skipped:** 0

| Module / Suite | Total | Passed | Failed | Notes |
|:---|:---:|:---:|:---:|:---|
| `authentication/auth.qa.test.mjs` | 6 | 5 | 1 | `QA-AUTH-06` failed (`BUG-003`: `createUserProfile` regex rejects spaces) |
| `authorization/rbac-tenant.qa.test.mjs` | 7 | 7 | 0 | All 9 roles & cross-org isolation verified |
| `firestore-rules/rules-matrix.qa.test.mjs` | 3 | 3 | 0 | Coupled writes, `-0` float rejection, immutability verified |
| `inventory/inventory.qa.test.mjs` | 5 | 5 | 0 | All 13 scenarios + ledger↔balance reconciliation verified |
| `warehouse/warehouse.qa.test.mjs` | 1 | 0 | 1 | `QA-WH-01` failed (`BUG-001`: `Null value error` on L616 for `WAREHOUSE_STAFF`) |
| `orders/orders.qa.test.mjs` | 4 | 4 | 0 | 20×450k=9M, COGS 6M, GP 3M, Cash 5M, AR 4M, cancel, livestream, return |
| `finance/finance.qa.test.mjs` | 4 | 4 | 0 | Partial/paid receipts, duplicate receipt block, credit limit, AR guard |
| `reconciliation/reconciliation.qa.test.mjs` | 3 | 2 | 1 | `QA-REC-01` failed (`BUG-002`: dual-control `createdBy != uid()` -> `CONTENTION_RETRY_EXHAUSTED`) |
| `concurrency/concurrency.qa.test.mjs` | 4 | 4 | 0 | Concurrent issue/reserve/rec lock + ADR-001 chunking verified |
| `data-integrity/integrity-recovery.qa.test.mjs` | 3 | 3 | 0 | Bad SKU/loc rejection, idempotent retry, audit log verified |

### 1.2 Existing Regression Suites
- **`tests/inventory.service.integration.js` + `tests/p2_p3.uat.integration.js`:** **24/24 PASS** (`node --import tsx --test`).
- **Jest Suites (`jest --no-coverage --forceExit`):** **4/5 suites PASS** (**37/46 tests PASS**, **9 FAIL**):
  - `tests/createUserProfile.tc19.test.js`: **PASS** (6/6)
  - `tests/spark.onboarding.rules.test.js`: **PASS**
  - `tests/p4.rbac.rules.test.js`: **PASS**
  - `tests/inventory.rules.test.js`: **PASS**
  - `tests/firestore.rules.test.js`: **FAIL** (0/9 — obsolete `@firebase/rules-unit-testing` v1 API `testEnv.firestoreWithAuth is not a function`).
- **TypeScript Typecheck (`npm run lint`):** **PASS** (exit code 0).

---

## 2. Defect Summary

- **Critical:** 0
- **High:** 2 (`BUG-001`, `BUG-002`)
- **Medium:** 2 (`BUG-003`, `BUG-004`)
- **Low:** 1 (`BUG-005`)

Full reproduction steps, root causes, and recommended fixes are documented in `docs/qa/BUG_REPORT.md`.
