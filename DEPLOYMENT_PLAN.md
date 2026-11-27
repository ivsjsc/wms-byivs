# DEPLOYMENT_PLAN.md — Spark Plan Controlled Go-Live (`wms-byivs`)

**Target Project:** `wms-byivs` (Project Number: `514946563927`)  
**Billing Plan:** `SPARK` ($0/month — **Cloud Functions EXCLUDED**)  
**Deploy Scope:** `firestore:rules`, `firestore:indexes`, `hosting`

---

## 1. Pre-Conditions (All Must Be Green)
- [x] `KEY_ROTATION_STATUS = DONE`
- [x] `DATA_BRANCH = TEST` (confirmed for `org-vLGcTxjfQ2`; P1 starts clean)
- [x] `firebase-users.json` purged from Git history (`git log --all --full-history -- firebase-users.json` = 0)
- [x] `RELEASE_CANDIDATE_REPORT.md` generated & P4 RC Gate passed (exit 0)
- [ ] Explicit Owner **`GO-PROD`** approval received

---

## 2. Spark Plan Deploy Sequence (P5)

### Step 1 — Local Read-Only ADC Backup (Replaces GCS Export)
```powershell
node scripts/backupFirestoreLocal.mjs
```
- Verify `.backups/<timestamp>/manifest.json` exists, `sha256` is recorded, and `orgCount === 7`.

### Step 2 — Verify Active Firebase Target
```powershell
npx firebase use wms-byivs
```
Confirm active project is `wms-byivs` (`514946563927`).

### Step 3 — Promote Rules & Build Hosting Bundle
```powershell
Copy-Item DRAFT_firestore.rules firestore.rules -Force
npm run lint && npm run build
```

### Step 4 — Deploy Spark-Allowed Targets ONLY (Never `functions`)
```powershell
npx firebase deploy --only firestore:rules,firestore:indexes,hosting --project wms-byivs
```
> **CRITICAL:** Do NOT run `firebase deploy --only functions` or `firebase deploy` (full deploy attempts to deploy `functions/` from `firebase.json` and will fail on Spark Plan).

### Step 5 — Post-Deploy Production Smoke Test & Evidence
1. Open `https://wms-byivs.web.app` → verify Hosting loads cleanly.
2. Verify Spark client-side onboarding (new owner org + `users/{uid}` + `userIndex/{uid}`) works under live `firestore.rules` without Cloud Functions.
3. Verify cross-org isolation & unauthenticated deny.
4. Execute 1 controlled test stock movement (`OPENING_BALANCE`) + `REVERSAL` in a dedicated smoke org (or clean test org), verify `stockLedger ↔ inventoryBalances` match, and record all evidence in `GO_LIVE_EVIDENCE.md`.
