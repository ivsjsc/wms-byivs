# WEB–ANDROID PARITY ANALYSIS — WMS by IVS

**Date:** 2026-11-28  
**Status:** VERIFIED (Discovery Phase)

---

## 1. Architecture Parity Model

Because Android runs the exact compiled Vite bundle (`dist/`) inside Capacitor 8 (`https://localhost`), **business logic, Firestore Security Rules, RBAC, and data models are 100% shared** between Web and Android. Differences are strictly limited to:
- **Platform shell & navigation ergonomics** (mobile drawer / touch targets / status bar / safe areas)
- **File export & printing** (`<a download>` / `window.print()` on Web vs `@capacitor/filesystem` + `@capacitor/share` on Android)
- **Network detection** (`navigator.onLine` on Web vs `@capacitor/network` on Android)
- **Authentication** (Popup on Web vs Capacitor Firebase Auth / WebView on Android)

---

## 2. Workflow Parity Matrix (Discovery Baseline)

| # | Workflow / Module | Route | Web | Android | Notes / Gaps |
|:---|:---|:---|:---:|:---:|:---|
| 1 | Login & Session | `/login` | YES | YES | Shares `AuthContext.tsx` & `firebase.ts` |
| 2 | Dashboard | `/dashboard` | YES | YES | Needs responsive check on small phone screens |
| 3 | Products & SKU Search | `/hang-hoa` | YES | YES | Barcode/OCR scanner available |
| 4 | Inventory & Stocktake | `/ton-kho`, `/kiem-ke` | YES | YES | `BUG-001` blocks first-time SKU balance read for `WAREHOUSE_STAFF` |
| 5 | Inbound / Outbound | `/nhap-kho`, `/xuat-kho`, `/phieu-nhap-xuat` | YES | YES | `BUG-001` affects first-time warehouse inbound |
| 6 | Warehouse Transfers | `/cua-hang`, `/ky-gui` | YES | YES | Uses `distributionService.ts` |
| 7 | Commercial Orders | `/don-hang`, `/don-hang-kenh` | YES | YES | `BUG-004` non-atomic `completeOrderAndPostAr()` |
| 8 | Stores & Consignment | `/cua-hang`, `/ky-gui` | YES | YES | `BUG-001` affects `STORE_MANAGER` non-existent balance |
| 9 | Weekly Reconciliation | `/doi-soat-tuan` | YES | YES | `BUG-002` breaks dual-control lock; `BUG-004` missing duplicate period check |
| 10 | AR & Cash Receipts | `/cong-no` | YES | YES | `BUG-005` missing overpayment guard in `recordCashReceipt()` |
| 11 | Logistics & Reports | `/logistic`, `/bao-cao` | YES | YES | CSV/HTML export uses `fileExport.ts` native share on Android |
| 12 | Admin & User Mgmt | `/quan-tri` | YES | YES | `BUG-003` in `createUserProfile` Cloud Function |
| 13 | Profile, Settings, Help | Header / `/help` | YES | YES | `ProfileModal`, `NotificationBell` |

---

## 3. Mobile UX & Offline Sync Observations

- **Offline Guard:** `assertOnlineForLedgerWrite()` is wired in `Reconciliation.tsx` and ledger-writing pages; must verify all critical write pages (`Inbound`, `Outbound`, `CommercialOrders`, `Debts`, `Consignment`) consistently use it and display clear offline banners.
- **Navigation:** `Layout.tsx` uses a fixed 248px sidebar on `lg:` and a slide-out drawer on mobile. Need to verify touch targets, table horizontal scrolling, and modal usability on phone viewports.
