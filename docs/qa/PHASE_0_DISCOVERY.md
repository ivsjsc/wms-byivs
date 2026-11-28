# PHASE 0 — Repository Discovery & Architecture Assessment

**Project:** WMS by IVS (`wms-byivs`)  
**Production URL:** `https://wms-byivs.web.app/`  
**Discovery Date:** 2026-11-28  
**Scope:** Read-only repository inspection prior to any test execution or emulator setup.

---

## 1. Tech Stack & Build Configuration

| Layer | Technology | Version / Config | Source |
|:---|:---|:---|:---|
| Frontend | React + TypeScript + Vite | `react ^19.0.1`, `typescript ~5.8.2`, `vite ^6.2.3` | `package.json`, `vite.config.ts`, `tsconfig.json` |
| Styling / UI | Tailwind CSS v4 + Radix / Base UI + Lucide | `@tailwindcss/vite ^4.1.14`, `lucide-react ^0.546.0` | `package.json` |
| Routing | React Router DOM | `^7.14.2` | `package.json` |
| Mobile / Native | Capacitor (Android) | `@capacitor/core ^8.6.3`, `@capacitor-firebase/authentication ^8.6.0` | `package.json`, `capacitor.config.ts` |
| Firebase Web SDK | `firebase` (modular v12) | `^12.12.1` | `package.json`, `src/lib/firebase.ts` |
| Cloud Functions | Firebase Functions v2 (`nodejs22`, `asia-southeast1`) | `firebase-functions ^7.0.1`, `firebase-admin ^13.6.0` | `firebase.json`, `functions/package.json` |
| Testing Stack | Jest + Node `node:test` + `@firebase/rules-unit-testing` | `jest ^29.7.0`, `@firebase/rules-unit-testing ^2.0.4`, `tsx ^4.21.0` | `package.json`, `jest.config.js`, `tests/*` |
| Runtime Environment | Node.js + OpenJDK | Node `v24.14.0`, OpenJDK `21.0.10`, Firebase CLI `15.30.1` | Local environment check |

---

## 2. Firebase Configuration & Production Isolation Analysis

- **`.firebaserc`**: Default project is `"wms-byivs"`.
- **`.env` / `.env.example`**: Points `VITE_FIREBASE_PROJECT_ID="wms-byivs"`, `VITE_FIREBASE_AUTH_DOMAIN="wms-byivs.firebaseapp.com"`, `VITE_FIREBASE_FUNCTIONS_REGION="asia-southeast1"`.
- **`firebase.json`**:
  - `firestore.rules`: `"firestore.rules"` (currently byte-for-byte identical to `DRAFT_firestore.rules` via SHA-256 hash comparison).
  - `firestore.indexes`: `"firestore.indexes.json"`.
  - `functions`: `source: "functions"`, `runtime: "nodejs22"`. (Note: `GO_LIVE_EVIDENCE.md` records that production `wms-byivs` is on the **Spark** plan with Cloud Functions excluded from deployment).
  - `hosting`: `public: "dist"`.
  - **Storage Rules**: Not configured in `firebase.json` (no `storage.rules` present).
  - **Emulators**: No `emulators` block is currently defined in `firebase.json`.
- **`src/lib/firebase.ts`**:
  - Initializes `app` with `VITE_FIREBASE_*` env vars (falling back to `wms-byivs` literals if unset).
  - Enables `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` on Firestore.
  - Connects Auth (`127.0.0.1:9099`) and Firestore (`127.0.0.1:8080`) emulators **only** when `import.meta.env.VITE_USE_EMULATORS === 'true'`. Does not connect Functions or Storage emulators.
- **High-Risk Credential File**: `firebase-service-account.json` exists in the repository root. QA scripts must **never** load this file or target `wms-byivs`.

---

## 3. Authentication & Profile Provisioning

- **Client Auth (`src/lib/auth.ts`, `src/contexts/AuthContext.tsx`, `src/lib/sessionBootstrap.ts`)**:
  - **Google Sign-In (`loginWithGoogle`)**: Uses `signInWithPopup` (Web) or `@capacitor-firebase/authentication` (Native), then calls `ensureOwnerOrganization(u)`.
  - **Email/Password (`loginWithEmail`)**: Uses `signInWithEmailAndPassword`.
  - **Sub-Account Login (`loginWithUsername`)**: Calls `issueSubAccountToken` Cloud Function (Blaze only) and signs in with `signInWithCustomToken`. Synthetic email domain `@sub.wms-byivs.app` is detected via `isSubAccountEmail()`.
  - **Owner Bootstrap (`ensureOwnerOrganization` & `ensureSessionMemberships`)**: Deterministic `orgId = "org-" + uid.slice(0, 10)`. Creates/repairs `organizations/{orgId}`, `organizations/{orgId}/users/{uid}` (`role: 'owner'`), `userIndex/{uid}`, and default `wh-main` location/warehouse. Sub-accounts are blocked from creating owner orgs.
  - **Session Synchronization (`AuthContext.tsx`)**: Uses `authGeneration` ref counter to prevent stale async membership loads from committing after rapid sign-in/sign-out/account switches.
- **Cloud Functions (`functions/src/index.ts`)**:
  - `createSubAccount`: Requires `request.auth` and `requireOrgAdmin(orgId, uid)`. Hashes password with `pbkdf2_sha256` (310,000 iterations) in `subAccountSecrets/{orgId}_{username}` and creates `subAccounts/{username}`, `users/{uid}`, `userIndex/{uid}`.
  - `createUserProfile`: Enforces `uid = request.auth.uid`; rejects mismatched `data.uid`, rejects `sub_` / `subAccount` callers, rejects client-supplied `role` or `permissions`, rejects existing non-owner staff claims, and rejects hijacking an existing `organizations/{orgId}` with a different `ownerUid`.
  - `issueSubAccountToken`: Verifies `organizations/{orgId}` exists, checks `active !== false` and PBKDF2 password hash, and mints custom token with `{ orgId, role, warehouseAccess, accountType: 'subAccount' }`.

---

## 4. Authorization & Multi-Tenant Security Model

- **Tenant Root**: `organizations/{orgId}/...` with `orgId` stored on every document. Global collections: `userIndex/{userId}` (self-read/write only, no delete) and `subAccountSecrets/{secretId}` (`allow read, write: if false`).
- **9-Role Normalized RBAC (`DRAFT_firestore.rules` & `src/types/inventory.ts`)**:
  - Canonical roles: `OWNER`, `ADMIN`, `WAREHOUSE_MANAGER`, `WAREHOUSE_STAFF`, `SALES_MANAGER`, `SALES_STAFF`, `STORE_MANAGER`, `ACCOUNTANT`, `AUDITOR`.
  - Legacy 6-role mapping: `owner -> OWNER`, `admin -> ADMIN`, `thukho -> WAREHOUSE_MANAGER`, `ketoankho -> ACCOUNTANT`, `nhanviensale -> SALES_STAFF`, `khach3pl -> STORE_MANAGER`.
- **Authoritative Lookup (ADR-001)**:
  - Security Rules read `organizations/{orgId}/users/{uid}` (with `organizations/{orgId}.ownerUid` fallback) rather than trusting custom claims, guaranteeing immediate revocation and multi-org per-org roles.
- **Location & Store Scoping**:
  - `WAREHOUSE_STAFF`: Restricted to `warehouseAccess` array (plus virtual locations `IN_TRANSIT`, `QC`, `DAMAGED`); `list` on `stockLedger`, `inventoryBalances`, `stockReservations` is denied (`canListRestrictedStock`).
  - `STORE_MANAGER`: Restricted to `storeIds` array for `stores`, `orders`, `reconciliations`, `stockLedger`, `inventoryBalances`, `stockReservations`.
- **Immutability & Financial Isolation**:
  - `stockLedger`, `idempotencyKeys`, `auditLogs`, `arLedger`, `cashReceipts`: Append-only (`update: if false`, `delete: if false`).
  - `inventory` (legacy): Read-only (`create, update, delete: if false`).
  - `orders`: No `delete`; no `update` once `COMPLETED` or `CANCELLED`.
  - `reconciliations`: No `delete`; no `update` once `LOCKED`.
  - `productCosts`: Read restricted to `OWNER`, `ADMIN`, `ACCOUNTANT`, `SALES_MANAGER`.

---

## 5. Core Business Services & Invariants

### 5.1 Inventory & Stock Ledger (`src/lib/stockService.ts`)
- **4-Bucket Balance Model (`inventoryBalances/{sku}__{locationId}`)**:
  - `physicalQty >= 0`, `reservedQty >= 0`, `reservedQty <= physicalQty`
  - `availableQty == physicalQty - reservedQty`
  - `inTransitQty == (locationType == 'IN_TRANSIT' ? physicalQty : 0)`
- **Negative-Zero & Integer Guardrail (`normalizeIntDelta`)**: Rejects non-safe-integers (`NaN`, `Infinity`, floats) and normalizes `-0` to `+0` so Firestore SDK serializes `integerValue` instead of `doubleValue: -0.0` (which would fail strict `is int` Rules).
- **Transaction & Rules Budget Limits (ADR-001)**:
  - `MAX_TXN_DOCS = 490`
  - `MAX_MOVEMENTS_PER_TXN = 4`
  - `MAX_RULES_ACCESS_CALLS = 18` (headroom below Firestore's hard 20-call limit for `get`/`getAfter`/`exists`)
  - `MAX_CONTENTION_RETRIES = 3`
  - `postChunkedStockMovements()` splits larger batches into atomic chunks with deterministic idempotency keys.
- **Coupled Writes**: Security Rules (`validLinkedBalanceCreate`, `validLinkedBalanceUpdate`, `validIdempotencyCreate`, `validReservationRelease`) enforce bidirectional `getAfter()` verification between `stockLedger`, `idempotencyKeys`, `inventoryBalances`, and `stockReservations`.
- **Dual-Control Approval**: `OPENING_BALANCE`, `STOCK_ADJUSTMENT`, `INVENTORY_COUNT`, and `REVERSAL` require `approvedBy == uid()` with `createdBy != uid()` and disallow `WAREHOUSE_STAFF`.

### 5.2 Distribution, Transfers & Reconciliation (`src/lib/distributionService.ts`)
- **Consignment (`dispatchConsignment`, `recordConsignmentSale`)**: `CONSIGNMENT_OUT` moves stock to `STORE` with `ownershipDelta = 0` (0 revenue, 0 AR). `recordConsignmentSale` posts `SALES_ISSUE` (`ownershipDelta = -1`) and creates `arLedger` entry.
- **In-Transit Transfers (`dispatchInTransitTransfer`, `confirmInTransitReceipt`)**: Moves via virtual `IN_TRANSIT` location (`TRANSFER_OUT` -> `TRANSFER_IN`), tracking discrepancies.
- **Store Recall QC (`processStoreRecallQC`)**: Classifies returned items into `GOOD` (`CONSIGNMENT_RETURN` to `MAIN`), `DAMAGED` (`DAMAGE` to `DAMAGED`), and `LOST` (`DAMAGE` with `ownershipDelta = -1`).
- **Weekly Reconciliation (`calculateReconciliationLines`, `createReconciliation`, `confirmAndLockReconciliation`)**:
  - Formula: `calculatedSoldQty = openingQty + receivedQty + otherInflowQty - actualClosingQty - otherOutflowQty`
  - `varianceQty = declaredSoldQty - calculatedSoldQty`
  - `arAmount = calculatedSoldQty * unitPrice`
  - Locking enforces dual control (`actorUid !== approvedBy`), posts `SALES_ISSUE` movements, creates `arLedger` entry, and sets `status: 'LOCKED'` (irreversible in Rules).

### 5.3 Commercial Orders & Finance (`src/lib/commercialService.ts`)
- **Order Lifecycle**: `DRAFT -> PENDING_CONFIRMATION -> CONFIRMED -> RESERVED -> PICKING -> PACKED -> SHIPPED -> DELIVERED -> COMPLETED` (plus `CANCELLED`, `RETURNED`).
- **Livestream Guard**: `LIVESTREAM` channel requires both `sizeConfirmed === true` and `addressConfirmed === true` before `confirmAndReserveOrder`.
- **COGS Precision Rule**: `computeExactOrderFinancials` computes `cogsTotal = Σ(qty * unitCostSnapshot)` from original order lines.
- **Finance Separation**: `completeOrderAndPostAr` posts `arLedger` (`AR_ORDER_{orderId}`) and marks order `COMPLETED`; `recordCashReceipt` writes append-only `cashReceipts` and updates `paidAmount`/`paymentStatus` on non-completed/non-cancelled orders.

---

## 6. Existing Tests & Seed Data

- `tests/createUserProfile.tc19.test.js`: 6 tests (TC19a–TC19f) for `createUserProfile` privilege escalation & identity spoofing (uses `functions/lib/index.js`, Firestore emulator + local HTTP auth stub).
- `tests/inventory.rules.test.js`: Security Rules tests for coupled stock writes, `-0`/float rejection, reversals, reservations.
- `tests/inventory.service.integration.js`: Service integration tests for `stockService.ts` with ledger↔balance reconciliation.
- `tests/p2_p3.uat.integration.js`: Integration tests for `distributionService.ts` and `commercialService.ts`.
- `tests/p4.rbac.rules.test.js`: 9-role RBAC, tenant isolation, and audit immutability tests.
- `tests/spark.onboarding.rules.test.js`: Spark plan owner onboarding Rules tests.
- `tests/firestore.rules.test.js`: Legacy/general Firestore Rules tests.
- Seed & backup artifacts: `src/lib/seedData.ts`, `sample-backup.json`, `sample-products.csv`.
