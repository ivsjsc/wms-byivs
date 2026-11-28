# SYSTEM ARCHITECTURE — WMS by IVS

**Date:** 2026-11-28  
**Firebase Project:** `wms-byivs` (`https://wms-byivs.web.app/`)  
**Status:** VERIFIED (Discovery Phase)

---

## 1. Platform Overview

WMS by IVS is a **single-codebase, multi-platform** Footwear Warehouse & Distribution Management System:

- **Web Application:** React 19 + TypeScript 5.8 + Vite 6.2 + Tailwind CSS v4, hosted on Firebase Hosting (`dist/`).
- **Android Application:** Capacitor 8.6.3 native shell (`android/`) packaging the exact same `dist/` Vite bundle via `androidScheme: 'https'` (`https://localhost`), sharing the same Firebase Auth, Firestore, and Cloud Functions backend.
- **Backend / Serverless:**
  - **Cloud Firestore:** Primary multi-tenant operational database (`organizations/{orgId}/...`), with `persistentLocalCache` + `persistentMultipleTabManager` enabled on client.
  - **Firebase Authentication:** Email/Password, Google Sign-In (`@capacitor-firebase/authentication` / Firebase Auth JS), and Custom Tokens for sub-accounts (`issueSubAccountToken`).
  - **Cloud Functions (`functions/`):** Node.js 22 (`asia-southeast1`) providing `createUserProfile`, `createSubAccount`, `issueSubAccountToken` (note: currently excluded on Spark production plan; active in Blaze/Emulator).
  - **Security:** `firestore.rules` (active production) and `DRAFT_firestore.rules` (P1/QA target) enforcing strict 9-role RBAC, tenant isolation, `is int` integer types, append-only ledgers, and coupled-write validation.

---

## 2. Core Business Modules & Data Flow

| Domain | Primary Services (`src/lib/`) | Key Collections (`organizations/{orgId}/...`) |
|:---|:---|:---|
| **Inventory & Warehouse** | `stockService.ts`, `locationManagement.ts`, `expiryManagement.ts` | `stockLedger`, `inventoryBalances`, `stockReservations`, `locations`, `products`, `productCosts` |
| **Commercial Orders & Finance** | `commercialService.ts` | `orders`, `arLedger`, `cashReceipts`, `invoices` |
| **Distribution & Reconciliation** | `distributionService.ts` | `stores`, `transfers`, `reconciliations` |
| **Auth, RBAC & Org Admin** | `auth.ts`, `permissions.ts`, `pagePermissions.ts`, `sessionBootstrap.ts` | `users`, `memberships`, `subAccountSecrets`, `auditLogs` |
| **Native & Offline Guards** | `platform.ts`, `nativeShell.ts`, `networkGuard.ts`, `fileExport.ts` | Client-side Capacitor Network, Filesystem, Share, StatusBar |

---

## 3. Critical Architectural Invariants

1. **Firestore Integer & `-0` Guard (`AGENTS.md`):** Every `increment()` delta and integer field passes through `normalizeIntDelta()` in `src/lib/stockService.ts` to prevent IEEE-754 `-0` from serializing as `doubleValue: -0.0` and failing strict `is int` Security Rules.
2. **Coupled Ledger + Balance Transactions:** Stock movements use `runTransaction` with ADR-001 chunking (`MAX_MOVEMENTS_PER_TXN = 4`, `MAX_RULES_ACCESS_CALLS = 18`).
3. **Offline Transaction Guard (`networkGuard.ts`):** Firestore `runTransaction` requires a live server round-trip. `assertOnlineForLedgerWrite()` fails fast before starting ledger/financial transactions when offline.
4. **Environment Isolation:** Production (`wms-byivs`) is isolated from local QA (`wms-qa-emulator` via `firebase.emulator.json` and `.env.emulator`).
