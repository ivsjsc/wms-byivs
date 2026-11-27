# GO_LIVE_EVIDENCE.md — WMS by IVS Production Go-Live Record (`wms-byivs`)

**Date:** 2026-11-27  
**Target Firebase Project:** `wms-byivs` (Project Number: `514946563927`)  
**Billing Plan:** `SPARK` ($0/month — Cloud Functions EXCLUDED)  
**Hosting URL:** https://wms-byivs.web.app  
**Project Console:** https://console.firebase.google.com/project/wms-byivs/overview  
**Owner Approval:** `GO-PROD` (after Phase 1 E2E Browser UAT PASS)

---

## 1. Phase 1 — E2E Browser UAT on Local Emulator (PRE-PROD UAT: 12/12 PASS)

Executed against Firebase Auth + Firestore Emulators (`DRAFT_firestore.rules`, Cloud Functions disabled to mirror Spark Plan) with headless Chrome CDP monitoring UI, network, and browser console:

| Step | Flow Verified | Result |
|:---|:---|:---|
| **Step 1A** | Spark SignUp & Org Onboarding (`"IVS E2E Test Org"`, zero Cloud Functions) | **PASS** |
| **Step 1B** | Create Supplier `"NCC Test Auto"` (`NCC01`) | **PASS** |
| **Step 1C** | Create Customer `"Khach Hang Test Auto"` (`KH01`) | **PASS** |
| **Step 1D** | Create Consignment Store `"Store Test 01"` (`ST01`, `CONSIGNMENT`) | **PASS** |
| **Step 1E** | Create SKU `"TEST-SKU-01"` (`cost=100000`, `price=150000`) | **PASS** |
| **Step 2** | Inbound `100` `TEST-SKU-01` via `/nhap-kho` (`stockService` `PURCHASE_RECEIPT`) → Dashboard `Owned=100`, `Available=100` | **PASS** |
| **Step 3** | Transfer `20` `TEST-SKU-01` via `IN_TRANSIT` & confirm receipt → `Owned=100`, `Available=80`, `In-Transit=0`, `Consigned=20` | **PASS** |
| **Step 4A** | Create `WHOLESALE` order (`10` × `150000`) + `Giữ tồn` → `Reserved=10`, `Available=70` | **PASS** |
| **Step 4B** | `Xuất kho` + `Hoàn tất AR` → `Owned=90`, `Revenue=1.500.000₫`, `AR=1.500.000₫`, `Cash=0₫`, `COGS=1.000.000₫`, `GP=500.000₫` | **PASS** |
| **Step 4C** | `Thu tiền` (`1.500.000₫`) → `Cash=1.500.000₫`, `AR=0₫` | **PASS** |
| **Step 5 & 6A** | Weekly Reconciliation (`4` sold @ `150000` → `600.000₫` AR, `LOCKED`) + Recall QC (`1` `DAMAGED`) → Dashboard `Owned=86`, `Consigned=15`, `Damaged=1`, `Revenue=2.100.000₫`, `AR=600.000₫` | **PASS** |
| **Step 6B** | Dashboard Channel Filters (`WHOLESALE`, `RETAIL`, `LIVESTREAM`, `Tất cả kênh`) | **PASS** |

- **Browser Console Errors:** `0`
- **Uncaught Runtime Exceptions:** `0`
- **Defects Caught & Fixed During Phase 1 E2E:**
  1. `src/lib/auth.ts`: Added required `orgId` and `uid` fields when creating `organizations/{orgId}/users/{uid}` under `DRAFT_firestore.rules` (fixed Spark first-login `403` deadlock).
  2. `src/pages/Inbound.tsx`: Migrated stock update from legacy `inventory` (locked `if false` in Rules) to atomic `postChunkedStockMovements` (`PURCHASE_RECEIPT`).
  3. `src/lib/commercialService.ts` + `src/pages/Dashboard.tsx`: Included confirmed `RECONCILIATION` / `CONSIGNMENT_SALE` AR revenue in `computeDashboardKpis` when viewing all channels.
  4. `src/pages/CommercialOrders.tsx`: Enabled `Thu tiền` action on `COMPLETED` unpaid/partial orders.
  5. `src/lib/sessionBootstrap.ts` + `src/components/auth/SignUp.tsx`: Ensured default `wh-main` location/warehouse bootstrap and clean `orgName` sync on new Spark signups.

---

## 2. Phase 2 — Controlled Go-Live Execution (`wms-byivs`)

### 2.1 Pre-Deploy Local ADC Backup
- **Command:** `node scripts/backupFirestoreLocal.mjs`
- **Backup Directory:** `D:\IVS\Apps\wms-byivs\.backups\2026-11-27T03-56-51-084Z` (gitignored via `.backups/`)
- **Scope Verified:** `orgCount: 7`, `totalDocs: 516`
- **SHA-256:** `b29fadc18245608ed95a8556af87c38df8bc13a9a6660a70067af4f35c5fb3c5`

### 2.2 Target & Spark Deploy
- **Active Project Verified:** `firebase use wms-byivs` (`Now using project wms-byivs`)
- **Rules Promoted:** `DRAFT_firestore.rules` → `firestore.rules`
- **Build:** `npx tsc --noEmit && npm run build` (`exit 0`, `94` files in `dist/`)
- **Deploy Command:** `npx firebase deploy --only firestore:rules,firestore:indexes,hosting --project wms-byivs`
- **Deploy Result:**
  - `cloud.firestore`: `firestore.rules` compiled & released
  - `firestore:indexes`: `firestore.indexes.json` deployed for `(default)` database
  - `hosting[wms-byivs]`: `94` files uploaded, finalized, and released to https://wms-byivs.web.app
  - **Cloud Functions:** NOT deployed (Spark Plan compliance)

### 2.3 Data Cutover (`MIGRATION_MANIFEST.md`)
- Executed per approved `DATA_BRANCH = TEST` disposition: existing 7 legacy/demo/shell orgs preserved untouched; P1 collections (`stockLedger`, `inventoryBalances`, `stockReservations`, `reconciliations`, `arLedger`, `cashReceipts`) start clean at `0` docs.

### 2.4 Production Post-Deploy Smoke Check
| Check | Target | Result |
|:---|:---|:---|
| Hosting HTTP Load | `GET https://wms-byivs.web.app` | **HTTP 200** (`hasWmsTitle: true`) |
| Unauthenticated `products` Read | `GET .../organizations/org-vLGcTxjfQ2/products` | **HTTP 403 `PERMISSION_DENIED`** |
| Unauthenticated `stockLedger` Read | `GET .../organizations/org-vLGcTxjfQ2/stockLedger` | **HTTP 403 `PERMISSION_DENIED`** |
| Live Browser Render | `https://wms-byivs.web.app/login` (headless Chrome) | **Rendered cleanly** |

---

## 3. Rollback Readiness
- Baseline rules & indexes preserved in `rollback/baseline-firestore.rules` and `rollback/baseline-firestore.indexes.json`.
- Pre-deploy ADC JSON backup preserved at `D:\IVS\Apps\wms-byivs\.backups\2026-11-27T03-56-51-084Z`.
- Fast rollback procedure documented in [ROLLBACK_PLAN.md](ROLLBACK_PLAN.md).
