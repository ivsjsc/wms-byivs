# DEPLOYMENT_GUIDE.md — Controlled Rollback-First Deploy Runbook (D0 → D6)

**Project:** WMS by IVS (`wms-byivs`)  
**Policy:** Rollback-first, zero unverified deploys, zero production data mutation without Owner `GO-PROD`.

---

## Pre-Deploy Gates (ALL Must Pass Before D1)
- [x] **P1–P4 Automated Suites PASS** (`lint=0`, `build=0`, Rules=26/26, Service/UAT=24/24, TC18=285ms/101 reads, Backup/Restore=PASS)
- [x] **D0 Baseline Captured:** `rollback/baseline-firestore.rules`, `rollback/baseline-firestore.indexes.json`, and git tag `pre-deploy`
- [ ] **`KEY_ROTATION_STATUS = DONE`** *(Currently `PENDING` — BLOCKS ALL DEPLOY)*
- [ ] **`STAGING_PROJECT_ID` Provided** *(Currently `EMPTY` — BLOCKS D1)*
- [ ] **`DATA_BRANCH` Confirmed by Owner** *(Currently `UNKNOWN` — see `DATA_HEALTH.md`)*
- [ ] **`GO_PROD = GO-PROD`** *(Only after D2 passes 100%)*

---

## D0 — Baseline (COMPLETED)
- Baseline artifacts saved in `rollback/baseline-firestore.rules` and `rollback/baseline-firestore.indexes.json`.
- Git tag `pre-deploy` created on verified commit.

## D1 — Staging Deploy (Run ONLY when `STAGING_PROJECT_ID != EMPTY` and `KEY_ROTATION_STATUS == DONE`)
1. Add `"staging": "<STAGING_PROJECT_ID>"` alias in `.firebaserc`.
2. Deploy in strict order, logging every command:
   ```bash
   firebase use staging
   firebase deploy --only firestore:indexes
   # WAIT until all composite indexes show READY in Firebase Console / CLI
   cp DRAFT_firestore.rules firestore.rules   # Only after Owner approves staging promotion
   firebase deploy --only firestore:rules
   firebase deploy --only functions
   firebase deploy --only hosting
   ```

## D2 — Verify Staging (REAL Firebase Staging Project — NOT Emulator)
Mandatory checks on Staging before requesting `GO-PROD`:
1. Full verification suite against real Staging project (record exit codes).
2. **Worst-case 5-SKU × 2-sided (20-doc) access-call test** on real Staging Firestore to confirm Production `getAfter()` counting against the 20-call batch cap.
3. **ADR-001 Contention Retry Verification:** Measure real `ABORTED` vs `permission-denied` rate under concurrent oversell load on Staging; verify `getContentionRetryStats()`.
4. Full UI walkthrough on `UAT-REEBOK-SANDBOX` with browser recording.
5. Backup & restore drill on Staging sandbox org.
6. **Rules rollback rehearsal (D5)** on Staging: redeploy `rollback/baseline-firestore.rules`, verify rollback succeeds, then restore `DRAFT_firestore.rules`.

## D3 — Production Deploy (ONLY After D2 100% PASS AND Owner types `GO-PROD`)
Same strict order as D1:
1. `firestore:indexes` → wait `READY`
2. `firestore:rules`
3. `functions`
4. Hosting preview channel (`firebase hosting:channel:deploy pre-prod`) → smoke test → promote to live.

## D4 — Smoke Production
- Run sample Inbound / Outbound / Consignment / Reconciliation **strictly on sandbox tenant** (`UAT-REEBOK-SANDBOX`). NEVER touch real tenant data.

## D5 — Rollback Runbook (Prepared & Rehearsed Before D3)
- **Rules Rollback:** `firebase deploy --only firestore:rules` using `rollback/baseline-firestore.rules`.
- **Hosting Rollback:** Firebase Console → Hosting → Release History → Rollback to previous release.
- **Functions Rollback:** `git checkout pre-deploy -- functions/` → `firebase deploy --only functions`.
- **Data Rollback:** Revert by `referenceDocId` / `batchId` using approved `postReversal()` (never delete `stockLedger`).

## D6 — Stop & Go-Live Data Recommendation
- **DO NOT** bulk-load the 34,487-pair opening balance during initial deploy.
- **Recommended Pilot:** 500–1,000 pairs, 1 Store, 2-week parallel run alongside existing ledger reconciliation before full Opening Balance import.
