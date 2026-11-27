# MIGRATION_MANIFEST.md — P1–P3 Clean Cutover Manifest (`wms-byivs`)

**Date:** 2026-11-27  
**Project:** `wms-byivs`  
**Billing Plan:** `SPARK`  
**DATA_BRANCH:** `TEST` (Confirmed by Owner)

---

## 1. Cutover Strategy: Clean P1–P3 Start (Zero Legacy Stock Import)
Because the Owner confirmed `DATA_BRANCH = TEST` for `org-vLGcTxjfQ2` (and the remaining 6 orgs are `DEMO_SEED` or `EMPTY_SHELL`), **no legacy `inventory` or `transactions` records will be migrated into P1 `stockLedger` / `inventoryBalances`**.

### Why Clean Cutover (vs. Legacy Import)
1. `stockLedger` and `inventoryBalances` are currently **`0` documents** across all 7 organizations on `wms-byivs`.
2. Legacy `inventory` and `transactions` exhibit structural drift across all 3 populated test orgs (`org-vLGcTxjfQ2`: 18/19 SKUs mismatched; `org-mdfX4lCsfe`: 17/17 mismatched; `org-fJyMVwzDIO`: 15/15 mismatched) caused by legacy mutable writes.
3. Starting P1 clean ensures 100% mathematical equivalence (`Σ stockLedger == inventoryBalances.physicalQty`) from transaction #1.

---

## 2. Pre-Cutover Backup Requirement (Spark Plan)
- **Method:** Read-only local JSON export via ADC (`scripts/backupFirestoreLocal.mjs`) saved to `.backups/` (gitignored).
- **Forbidden on Spark:** `gcloud firestore export` (requires Blaze/GCS) must NOT be used.
- **Gate:** Backup MUST complete and pass checksum/doc-count verification before P5 Go-Live deploys `DRAFT_firestore.rules` or writes any smoke-test document.

---

## 3. Cutover Execution Steps (Executed in P5 ONLY after `GO-PROD`)
1. Run `node scripts/backupFirestoreLocal.mjs` → verify `.backups/<timestamp>/manifest.json` matches `DATA_HEALTH.md` counts.
2. Promote `DRAFT_firestore.rules` → `firestore.rules` and deploy `firestore:rules,firestore:indexes,hosting` to `wms-byivs` (excluding `functions`).
3. Verify zero-regression on `userIndex` and `organizations/{orgId}/users/{uid}` reads.
4. For any new Production organization onboarded post-Go-Live:
   - Client onboarding creates `organizations/{orgId}`, `users/{uid}` (`role: 'owner'`), and `userIndex/{uid}` directly under `DRAFT_firestore.rules` (Spark-compatible, no Cloud Functions required).
   - Initial stock is entered exclusively via `OPENING_BALANCE` (`stockService.ts`, dual-control approved) into `stockLedger` + `inventoryBalances`.
5. Legacy `inventory` and `aggregates` collections remain readable for historical reference and are write-locked (`if false`) by Rules.
