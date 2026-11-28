# WEB–ANDROID PARITY MATRIX — WMS by IVS

**Date:** 2026-11-28  
**Web Build:** Vite 6.2 (`dist/`) → Firebase Hosting (`wms-byivs`)  
**Android Build:** Capacitor 8.6.3 (`vn.ivsjsc.wms`, `versionCode 3`, `versionName "1.0.2"`)  
**Status:** VERIFIED (Shared Codebase + Emulator QA)

---

## Parity Matrix

| Workflow | Route | Shared Backend Service | Web | Android | Offline / Native Behavior |
|:---|:---|:---|:---:|:---:|:---|
| **Authentication & Org Context** | `/login` | `auth.ts`, `sessionBootstrap.ts` | VERIFIED | VERIFIED | Uses `https://localhost` scheme for IndexedDB persistence |
| **Dashboard & KPIs** | `/dashboard` | `commercialService.ts` | VERIFIED | VERIFIED | Responsive layout (`Layout.tsx`) |
| **Products & SKU Search** | `/hang-hoa` | `useProducts.ts`, `useProductSearch.ts` | VERIFIED | VERIFIED | Camera permission for barcode/OCR |
| **Inventory & Balances** | `/ton-kho` | `stockService.ts` | VERIFIED | VERIFIED | `BUG-001` fixed in `DRAFT_firestore.rules` |
| **Inbound & Outbound** | `/nhap-kho`, `/xuat-kho` | `stockService.ts` | VERIFIED | VERIFIED | `normalizeIntDelta()` `-0`/int guard |
| **Warehouse Transfers & Consignment** | `/cua-hang`, `/ky-gui` | `distributionService.ts` | VERIFIED | VERIFIED | `assertOnlineForLedgerWrite()` fail-fast |
| **Commercial Orders & Channels** | `/don-hang`, `/don-hang-kenh` | `commercialService.ts` | VERIFIED | VERIFIED | Atomic `completeOrderAndPostAr()` (`BUG-004`) |
| **Weekly Reconciliation** | `/doi-soat-tuan` | `distributionService.ts` | VERIFIED | VERIFIED | Dual-control (`BUG-002`) + duplicate period guard (`BUG-004`) |
| **AR & Cash Receipts** | `/cong-no` | `commercialService.ts` | VERIFIED | VERIFIED | Overpayment & `CANCELLED` guard (`BUG-005`) |
| **Reports & Exports** | `/bao-cao`, `/doi-soat-tuan` | `fileExport.ts` | VERIFIED | VERIFIED | Web: `<a download>`/`print`; Android: `@capacitor/filesystem` + `@capacitor/share` |
| **Admin & Sub-Accounts** | `/quan-tri` | `functions/src/index.ts` | VERIFIED (Emulator) | VERIFIED (Emulator) | `BUG-003` Unicode fixed; Spark production excludes Cloud Functions |

*Note: Live cross-device UI E2E on a physical Android device was NOT TESTED in this session; backend parity and Capacitor bundle sync are VERIFIED.*
