# ACCEPTANCE_REPORT.md — WMS by IVS (P1–P4 + D0 Baseline)

**Date:** 2026-11-27  
**Current Gate Status:** **STOPPED BEFORE D1** (Per Owner Directive Section 0 & Section F)

---

## 1. Completed Phases & Evidence

| Phase | Deliverables | Verification Result | Exit Code |
|:---|:---|:---|:---:|
| **Pre-P2 Follow-ups** | 6 P0 docs imported to `docs/` (`fe10a7a`); P3 COGS raw-line rule added; worst-case 5-SKU access-call test added; `DATA_HEALTH.md` generated via ADC (0 float/`-0` anomalies) | PASS | `0` |
| **P1-CLOSE** | `stockService.ts`, `DRAFT_firestore.rules`, `AGENTS.md`, `P1_READINESS_REVIEW.md` (`P1_CLOSE = PASS`), `estimateRulesAccessCalls` + `postChunkedStockMovements` | 21/21 Rules, 17/17 Service | `0` |
| **P2 Distribution** | `src/lib/distributionService.ts` (Stores, Consignment 0-AR/0-Rev, Store Sale AR, In-Transit + Discrepancy, Recall QC GOOD/DAMAGED/LOST, Weekly Reconciliation + `LOCKED` + CSV/HTML export) | TC03–TC06, TC16 PASS | `0` |
| **P3 Commercial & Finance** | `src/lib/commercialService.ts` (Wholesale tiers/credit limit, Order state machine, Livestream size+address guard, COD + Customer Return to QC, Exact line-level COGS, Revenue/Cash/AR/GP separation, Real Dashboard KPIs) | TC07–TC09, TC17 PASS | `0` |
| **P4 Hardening** | `tests/p4.rbac.rules.test.js` (9 roles, tenant isolation, audit/AR/cash/locked-rec immutability), `scripts/tc18-perf-benchmark.mjs` (15k ledgers, **285 ms**, **101 reads**), `scripts/backup-restore-drill.mjs` | 5/5 RBAC Rules, TC18 PASS, Backup/Restore PASS | `0` |
| **D0 Baseline** | `rollback/baseline-firestore.rules`, `rollback/baseline-firestore.indexes.json`, git tag `pre-deploy`, `TEST_RESULTS.md`, `SECURITY_REVIEW.md`, `DEPLOYMENT_GUIDE.md`, `CHANGELOG.md` | Active `firestore.rules` UNTOUCHED | `0` |

---

## 2. Section C ("100%") Readiness Checklist

1. **18/18 TC UAT mapped to `TEST_RESULTS.md`:** ✅ Automated Emulator PASS (browser UI walkthrough recording pending D2 Staging).
2. **2 negative coupling tests + oversell + `afterEach` reconciliation:** ✅ PASS.
3. **9-role RBAC + tenant isolation + audit immutability:** ✅ PASS (`tests/p4.rbac.rules.test.js`).
4. **TC18 (< 3s with ~15k ledger rows):** ✅ PASS (**285 ms**, **101** estimated Firestore reads).
5. **Lint + Build exit 0:** ✅ PASS (`lint=0`, `build=0`).
6. **Docs complete (`TEST_RESULTS`, `SECURITY_REVIEW`, `DEPLOYMENT_GUIDE`, `CHANGELOG`, `ACCEPTANCE_REPORT`):** ✅ COMPLETE.
7. **`KEY_ROTATION_STATUS = DONE`:** ❌ **PENDING** *(BLOCKS DEPLOY)*.
8. **`DATA_HEALTH.md` exported + `DATA_BRANCH` confirmed:** ⏳ `DATA_HEALTH.md` exported via ADC; **`DATA_BRANCH = UNKNOWN`** *(Awaiting Owner decision)*.

---

## 3. Rollback Notes
- Active production `firestore.rules` and `firestore.indexes.json` were **never modified**; baseline copies are archived in `rollback/` and tagged at `pre-deploy`.
- All new services (`distributionService.ts`, `commercialService.ts`) are strictly additive modules built on top of `stockService.ts`; rolling back is a clean git revert to `pre-deploy`.

---

## 4. Owner Decisions Required to Proceed to D1 → D2
1. Confirm **`KEY_ROTATION_STATUS: DONE`** (after revoking/rotating legacy `firebase-service-account.json`).
2. Provide **`STAGING_PROJECT_ID`** (existing Firebase Staging project ID).
3. Review [`DATA_HEALTH.md`](DATA_HEALTH.md) and confirm **`DATA_BRANCH: REAL | TEST`**.
