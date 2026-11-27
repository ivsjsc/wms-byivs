# RELEASE_CANDIDATE_REPORT.md — WMS by IVS (Spark Plan RC Gate)

**Date:** 2026-11-27  
**Target Firebase Project:** `wms-byivs` (Project Number: `514946563927`)  
**Billing Plan:** `SPARK` ($0/month — Cloud Functions EXCLUDED)  
**DATA_BRANCH:** `TEST` (`org-vLGcTxjfQ2` and all 6 other orgs classified non-prod/legacy test; P1 starts clean)  
**KEY_ROTATION_STATUS:** `DONE`  
**Gate Status:** **RC GATE PASS (exit 0) — STOPPED AWAITING `GO-PROD`**

---

## 1. Release Notes (P0/P1 Delta → P4)
1. **Spark Plan Client-Side Onboarding & Security Hardening:**
   - [SignUp.tsx](src/components/auth/SignUp.tsx) & [sessionBootstrap.ts](src/lib/sessionBootstrap.ts) now fall back seamlessly to rule-validated client onboarding (`ensureSessionMemberships`) when `createUserProfile` Cloud Function is undeployed on Spark Plan.
   - [DRAFT_firestore.rules](DRAFT_firestore.rules) hardened with `isSubAccountIdentity()` (blocks `@sub.wms-byivs.app` / `sub_*` from creating owner orgs), `normalizeRole(incoming().role) != 'OWNER'` (blocks lowercase `'owner'` escalation by admins), and `isMember(orgId)` guard on `userProfiles/{userId}`.
2. **Rules Access-Call Budget Headroom:**
   - [stockService.ts](src/lib/stockService.ts) enforces `MAX_MOVEMENTS_PER_TXN = 4` and `MAX_RULES_ACCESS_CALLS = 18` via `estimateRulesAccessCalls()` (counting role/member, product, location/warehouse/store, ledger, idempotency, balance, reversal, and reservation lookups). Documented in [ADR-001-rules-budget-headroom.md](docs/ADR-001-rules-budget-headroom.md).
3. **Git History Purge (`firebase-users.json`):**
   - Purged across all 254 local commits, local branches, tags, and stash via `git filter-repo --invert-paths --path firebase-users.json --force`. `git log --branches --tags --full-history --oneline -- firebase-users.json` returns `0` commits (remote `origin/main` still retains old history until coordinated `git push --force --all`).
4. **P2/P3 UI Layer:**
   - [Stores.tsx](src/pages/Stores.tsx), [Consignment.tsx](src/pages/Consignment.tsx), [Reconciliation.tsx](src/pages/Reconciliation.tsx), [CommercialOrders.tsx](src/pages/CommercialOrders.tsx), and [Dashboard.tsx](src/pages/Dashboard.tsx) wired in [App.tsx](src/App.tsx) & [Layout.tsx](src/components/Layout.tsx) with zero empty menus.
5. **Spark Backup & Rollback Readiness:**
   - Added ADC local backup script [scripts/backupFirestoreLocal.mjs](scripts/backupFirestoreLocal.mjs) (writes to `.backups/`, gitignored).
   - Documented [DEPLOYMENT_PLAN.md](DEPLOYMENT_PLAN.md), [ROLLBACK_PLAN.md](ROLLBACK_PLAN.md), [DATA_CLASSIFICATION.md](DATA_CLASSIFICATION.md), [MIGRATION_MANIFEST.md](MIGRATION_MANIFEST.md), [RECONCILIATION_REPORT.md](RECONCILIATION_REPORT.md), and [TEST_MATRIX.md](TEST_MATRIX.md).

---

## 2. Raw Verification Results (P4 RC Gate — Exit Code `0`)

| Check | Scope | Result | Exit Code |
|:---|:---|:---|:---:|
| `npx tsc --noEmit` | Full TypeScript typecheck | PASS (0 errors) | `0` |
| `npm run build` | Production Vite bundle (`dist/index.html`) | PASS (built in 20.8s) | `0` |
| `tests/spark.onboarding.rules.test.js` | Spark client onboarding + escalation guards (no Functions) | **5/5 PASS** | `0` |
| `tests/inventory.rules.test.js` | P1 Rules coupled writes, `-0`/float guards, 20-call ceiling | **21/21 PASS** | `0` |
| `tests/p4.rbac.rules.test.js` | 9-role RBAC, cost isolation, tenant isolation, immutability | **5/5 PASS** | `0` |
| `tests/createUserProfile.tc19.test.js` | Callable escalation guard (`TC19a`–`TC19f`) | **6/6 PASS** | `0` |
| `tests/inventory.service.integration.js` | 17 service, concurrency, idempotency, reservation, reversal tests | **17/17 PASS** | `0` |
| `tests/p2_p3.uat.integration.js` | TC03–TC09, TC16, TC17 (P2/P3 UAT) | **7/7 PASS** | `0` |
| `scripts/tc18-perf-benchmark.mjs` | 15,000 ledger rows report latency (< 3000 ms) | **PASS** (`2577 ms`, `101` reads) | `0` |
| `scripts/backup-restore-drill.mjs` | Backup & restore integrity across 6 collections | **PASS** (6/6 collections) | `0` |
| `git diff --stat firestore.rules` | Production Rules untouched prior to `GO-PROD` | **EMPTY** | `0` |
| `git log --branches --tags --full-history -- firebase-users.json` | Local branches & tags purge verification (`origin/main` awaits force-push) | **0 lines** | `0` |

---

## 3. Final Spark Go-Live Checklist (P5 — Execute ONLY after `GO-PROD`)
1. Run `node scripts/backupFirestoreLocal.mjs` (ADC local JSON backup + SHA-256 verification).
2. Confirm active project `wms-byivs` (`514946563927`).
3. Copy `DRAFT_firestore.rules` → `firestore.rules` and deploy `firestore:rules,firestore:indexes,hosting` (EXCLUDING `functions`).
4. Run controlled Production smoke tests (auth, client onboarding under Rules, org isolation, 1 test movement + reversal) and record `GO_LIVE_EVIDENCE.md`.
5. Coordinate `git push --force --all` with collaborators if remote history purge is to be pushed immediately.
