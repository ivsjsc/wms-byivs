# ROLLBACK_PLAN.md — Spark Plan Rollback Procedure (`wms-byivs`)

**Target Project:** `wms-byivs`  
**Baseline Artifacts:**
- `rollback/baseline-firestore.rules`
- `rollback/baseline-firestore.indexes.json`
- Git tag `pre-deploy`
- Local ADC JSON backup in `.backups/<timestamp>/backup.json`

---

## 1. Trigger Conditions
Execute immediate rollback if any of the following occur during P5 Go-Live or post-release:
- Legitimate existing users (`userIndex` / `organizations/{orgId}/users/{uid}`) receive unexpected `PERMISSION_DENIED` on login or read.
- Client-side Spark onboarding fails under live Rules.
- Hosting bundle fails to load or throws uncaught runtime errors.
- Any `stockLedger ↔ inventoryBalances` inconsistency is observed.

---

## 2. Fast Rollback Commands (< 2 Minutes, Spark-Compatible)

### A. Rollback Firestore Rules & Indexes
```powershell
Copy-Item rollback/baseline-firestore.rules firestore.rules -Force
Copy-Item rollback/baseline-firestore.indexes.json firestore.indexes.json -Force
npx firebase deploy --only firestore:rules,firestore:indexes --project wms-byivs
```

### B. Rollback Hosting
Option 1 (Instant in Firebase Console / CLI):
```powershell
npx firebase hosting:clone wms-byivs:<PREVIOUS_RELEASE_ID> wms-byivs:live
```
Option 2 (Rebuild from `pre-deploy` tag):
```powershell
git checkout pre-deploy -- src/ index.html public/
npm run build
npx firebase deploy --only hosting --project wms-byivs
```

### C. Data Restoration (If Needed)
- Restore affected documents from `.backups/<timestamp>/backup.json` (verified SHA-256 in `manifest.json`) using ADC script.
- Note: Under `DATA_BRANCH = TEST`, legacy collections are untouched/read-only during P5, so data rollback is zero-risk.
