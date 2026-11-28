# OWNER APPROVAL MATRIX — WMS by IVS

**Date:** 2026-11-28  
**Target:** Internal Testing Release (`v1.0.2`, `versionCode 3`) + `DRAFT_firestore.rules`

---

## 1. Confirmed & Executed Decisions

| Decision | Business & Technical Interpretation | Files Affected | Security / Data Integrity Impact | Test Requirements | Rollback | Status |
|:---|:---|:---|:---|:---|:---|:---|
| **BUG-001** | Add `resource == null \|\|` on `allow get` for `stockLedger`, `inventoryBalances`, `stockReservations`, `inventory` in `DRAFT_firestore.rules` | `DRAFT_firestore.rules` | Preserves least privilege; `list` and `create` unchanged; zero data exposure | `QA-WH-01`, `inventory.rules.test.js`, `p4.rbac.rules.test.js` | Revert `DRAFT_firestore.rules` | **APPROVED & EXECUTED** |
| **BUG-002** | Authenticated approver executes lock; preserve `createdBy`; set `createdBy: approvedBy` on `SALES_ISSUE`; block self-approval; update `Reconciliation.tsx` | `src/lib/distributionService.ts`, `src/pages/Reconciliation.tsx`, `tests/p2_p3.uat.integration.js` | Enforces true two-user dual control and audit trail | `QA-REC-01`, `TC16` | Revert service + UI commit | **APPROVED & EXECUTED** |
| **BUG-003** | Allow Vietnamese Unicode/spaces in `displayName` & `organization`; allow special chars in sub-account passwords; keep `orgId`/`username` strict | `functions/src/index.ts`, `functions/lib/index.js` | Control chars still blocked; identifier regexes preserved | `QA-AUTH-06`, `createUserProfile.tc19.test.js` | Revert `functions/src/index.ts` & rebuild | **APPROVED & EXECUTED** |
| **BUG-004** | Block exact duplicate `(storeId, periodStart, periodEnd)` active/locked reconciliations; atomic `writeBatch` for `completeOrderAndPostAr()` | `src/lib/distributionService.ts`, `src/lib/commercialService.ts` | Prevents double AR/stock posting and partial order completion | `QA-REC-04`, `QA-FIN-04` | Revert service commit | **APPROVED & EXECUTED** |
| **BUG-005 (Option A)** | Reject overpayments exceeding remaining receivable and payments on `CANCELLED` orders | `src/lib/commercialService.ts` | Preserves exact AR & `paidAmount` invariants | `QA-FIN-05` | Revert `commercialService.ts` | **APPROVED & EXECUTED** |
| **Legacy Rules Tests** | Migrate `tests/firestore.rules.test.js` to `@firebase/rules-unit-testing` v2 API | `tests/firestore.rules.test.js`, `DRAFT_firestore.rules` (notifications `userId` immutability) | Preserves all 9 security assertions + strengthens notification `userId` immutability | `jest` 5/5 suites | Revert test file | **APPROVED & EXECUTED** |

---

## 2. Pending Separate Owner Approvals (Not Executed)

| Action | Scope | Status |
|:---|:---|:---|
| **Promote `DRAFT_firestore.rules` → `firestore.rules` & Deploy** | Production Firebase `wms-byivs` | **AWAITING SEPARATE OWNER APPROVAL** |
| **Deploy Web Hosting (`dist/`)** | `https://wms-byivs.web.app/` | **AWAITING SEPARATE OWNER APPROVAL** |
| **Upload AAB to Google Play Internal Testing / Publish Production** | `vn.ivsjsc.wms` (`versionCode 3`) | **AWAITING SEPARATE OWNER APPROVAL** |
