# TEST PLAN — WMS by IVS Backend QA Assessment

**Target Environment:** Isolated Firebase Emulator Suite (`wms-qa-emulator` / per-suite isolated test project IDs)  
**Production Safety:** Strict read-only / zero-touch policy on `wms-byivs`. Enforced by `scripts/qa/assert-emulator-isolation.mjs` and `firebase.emulator.json`.  
**Test Runners:**
- Jest (`--experimental-vm-modules`) for existing Rules & TC19 tests.
- Node.js built-in test runner (`node --import tsx --test`) for TypeScript backend integration & QA suites (`tests/backend/**`).

---

## 1. Scope & Modules Under Test

| Phase | Module / Area | Test Suite Location | Key Objectives |
|:---|:---|:---|:---|
| Regression | Existing TC19, Rules, Service, RBAC, Spark | `tests/*.js` | Re-verify all existing regression tests pass on emulator |
| Phase 2 | Authentication & Provisioning | `tests/backend/authentication/auth.qa.test.mjs` | Valid/invalid/disabled/expired auth, logout, multi-org, no-org, `createUserProfile` & `issueSubAccountToken` security |
| Phase 3 | Authorization & Multi-Tenant Security | `tests/backend/authorization/rbac-tenant.qa.test.mjs` + `tests/backend/firestore-rules/rules-matrix.qa.test.mjs` | 9-role × collection × operation matrix, cross-org isolation, privilege escalation, direct SDK bypass |
| Phase 4 | Inventory & Warehouse Logic | `tests/backend/inventory/inventory.qa.test.mjs` + `tests/backend/warehouse/warehouse.qa.test.mjs` | 12 core scenarios, 4-bucket invariants, ledger↔balance reconciliation, idempotency, `-0`/float guards, warehouse access |
| Phase 5 | Sales, Orders & Finance | `tests/backend/orders/orders.qa.test.mjs` + `tests/backend/finance/finance.qa.test.mjs` | 20 pairs × 450k VND (Rev 9M, COGS 6M, GP 3M, Paid 5M, AR 4M), reservation/fulfillment/cancellation/returns, duplicate payment |
| Phase 6 | Consignment & Reconciliation | `tests/backend/reconciliation/reconciliation.qa.test.mjs` | 30+10-25=15 sold × 450k = 6.75M, dual control, LOCKED immutability, discrepancy, duplicate period check |
| Phase 7 | Concurrency & Transactions | `tests/backend/concurrency/concurrency.qa.test.mjs` | Concurrent issue/reserve/order/payment/reconciliation/adjustment, no overselling, no negative stock, rules budget |
| Phase 8 | Data Integrity & Recovery | `tests/backend/data-integrity/integrity-recovery.qa.test.mjs` | Schema/referential integrity, audit immutability, interrupted txn, retry after failure |

---

## 2. Entry & Exit Criteria

- **Entry:** Emulator isolation verified (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`, non-production `projectId`).
- **Exit:** All planned automated tests executed with verifiable logs, all defects documented in `BUG_REPORT.md`, and all 8 deliverables in `docs/qa/` completed.
