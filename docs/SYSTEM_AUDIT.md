# SYSTEM_AUDIT.md — Technical & Security Audit (P0)

**Project:** WMS by IVS (`wms-byivs`)  
**Audit Date:** 2026-11-27  
**Scope:** Read-only technical audit of repository (`d:\IVS\Apps\wms-byivs`). Zero source code modified.

---

## 1. Verified Tech Stack & Versions

| Layer | Technology | Version / Config | Verification Source |
| :--- | :--- | :--- | :--- |
| Frontend | React + TypeScript + Vite | React `19.0.1`, TS `~5.8.2`, Vite `6.2.3` | [package.json](file:///d:/IVS/Apps/wms-byivs/package.json) |
| Styling / UI | Tailwind CSS v4 + Radix / Base UI / Lucide | `@tailwindcss/vite ^4.1.14`, `lucide-react ^0.546.0` | [package.json](file:///d:/IVS/Apps/wms-byivs/package.json) |
| Routing | React Router DOM | `^7.14.2` | [package.json](file:///d:/IVS/Apps/wms-byivs/package.json), [App.tsx](file:///d:/IVS/Apps/wms-byivs/src/App.tsx) |
| Backend / BaaS | Firebase Web SDK + Cloud Firestore + Auth + Storage + Hosting | `firebase ^12.12.1`, Project `wms-byivs` | [firebase.ts](file:///d:/IVS/Apps/wms-byivs/src/lib/firebase.ts), [.firebaserc](file:///d:/IVS/Apps/wms-byivs/.firebaserc) |
| Cloud Functions | Firebase Functions v2 (`nodejs22`, region `asia-southeast1`) | `firebase-functions ^7.0.1`, `firebase-admin ^13.6.0` | [firebase.json](file:///d:/IVS/Apps/wms-byivs/firebase.json), [functions/package.json](file:///d:/IVS/Apps/wms-byivs/functions/package.json) |
| Testing | Jest + `@firebase/rules-unit-testing` | `jest ^29.7.0`, `@firebase/rules-unit-testing ^2.0.4` | [package.json](file:///d:/IVS/Apps/wms-byivs/package.json), [firestore.rules.test.js](file:///d:/IVS/Apps/wms-byivs/tests/firestore.rules.test.js) |
| Offline / Local Cache | Firestore `persistentLocalCache` + `persistentMultipleTabManager` + SW (`/sw.js`) | Enabled in `src/lib/firebase.ts` | [firebase.ts](file:///d:/IVS/Apps/wms-byivs/src/lib/firebase.ts#L34-L36) |

**TypeScript Health:** `npm run lint` (`tsc --noEmit`) passed with exit code `0` at audit time.

---

## 2. Architecture & Data Flow Findings

### 2.1 Multi-Tenant Model (`VERIFIED` in structure, `DEFECT` in isolation)
- Root collection: `organizations/{orgId}` with subcollections: `users`, `userProfiles`, `subAccounts`, `notifications`, `auditLogs`, `products`, `warehouses`, `inventory`, `transactions`, `orders`, `transfers`, `stocktakes`, `containers`, `suppliers`, `customers`, `carriers`, `invoices`, `batches`.
- Global collections: `userIndex/{userId}`, `subAccountSecrets/{secretId}`.

### 2.2 Critical Security Defects (`DEFECT`)
1. **Service Account & User Dump Tracked in Git:**
   - `git ls-files` confirmed `firebase-service-account.json` and `firebase-users.json` are tracked in the git repository! Even though `.env` is in `.gitignore`, tracked service account credentials are a **P0 Critical Security Risk** (must be rotated and purged from git history by Owner).
2. **Hardcoded Fallback Firebase Config:**
   - [firebase.ts](file:///d:/IVS/Apps/wms-byivs/src/lib/firebase.ts#L23-L30) has fallback `apiKey`, `appId`, `projectId` literals (acceptable for public Web API key, but should rely on env vars in CI/CD).
3. **`createUserProfile` Privilege Escalation / Arbitrary UID Write (`functions/src/index.ts`):**
   - [functions/src/index.ts](file:///d:/IVS/Apps/wms-byivs/functions/src/index.ts#L184) accepts `request.data?.uid` from the caller instead of enforcing `request.auth.uid`. Any signed-in user could pass another user's `uid` and overwrite their `userIndex` and custom claims.
4. **Overly Permissive Read/Write in `firestore.rules`:**
   - [firestore.rules](file:///d:/IVS/Apps/wms-byivs/firestore.rules#L183-L299): Every `isMember(orgId)` can `read` **all** `products` (including `cost`!), `inventory`, `transactions`, `orders`, `transfers`, `invoices`, `customers`, `suppliers`, `auditLogs`. No Store-level isolation (`STORE_MANAGER` A can read Store B), no warehouse-level isolation, no field-level protection of cost/margin.
   - `inventory/{inventoryId}` ([firestore.rules](file:///d:/IVS/Apps/wms-byivs/firestore.rules#L203-L208)): Allows direct `create`/`update` by `canManageStock(orgId)` with NO `quantity >= 0` check and NO requirement for an accompanying ledger entry.
   - `transactions/{txnId}` ([firestore.rules](file:///d:/IVS/Apps/wms-byivs/firestore.rules#L214-L217)): Allows `isAdmin(orgId)` to `update` even `LOCKED` transactions and `delete` any transaction! Violates append-only immutable ledger invariant.
   - `orders/{orderId}`: Allows `delete` by `isAdmin(orgId)`, and [Orders.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Orders.tsx#L132) calls `deleteDoc` directly.
5. **RBAC Role Mismatch:**
   - Codebase has 6 roles (`owner`, `admin`, `ketoankho`, `thukho`, `nhanviensale`, `khach3pl`) in [functions/src/index.ts](file:///d:/IVS/Apps/wms-byivs/functions/src/index.ts#L12) and [pagePermissions.ts](file:///d:/IVS/Apps/wms-byivs/src/lib/pagePermissions.ts), whereas target governance requires 9 roles (`OWNER`, `ADMIN`, `WAREHOUSE_MANAGER`, `WAREHOUSE_STAFF`, `SALES_MANAGER`, `SALES_STAFF`, `STORE_MANAGER`, `ACCOUNTANT`, `AUDITOR`).

### 2.3 Critical Data Integrity Defects (`DEFECT`)
1. **Non-Atomic Read-Modify-Write Race Conditions:**
   - [Inbound.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Inbound.tsx#L159-L180) and [Outbound.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Outbound.tsx#L217-L250) use sequential `getDoc` + `setDoc` in a `for` loop instead of `runTransaction` or atomic `writeBatch` with preconditions. Concurrent outbound requests will overwrite each other and cause lost updates.
2. **Silent Negative Stock Clamping:**
   - [Outbound.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Outbound.tsx#L228) writes `qty: Math.max(0, existing - it.qty)`. Instead of rejecting an outbound that exceeds available stock, it silently clamps inventory to `0` while still creating a full outbound transaction and sales invoice!
3. **No Idempotency Keys:**
   - Double-clicking or retrying `Inbound`, `Outbound`, `Orders`, or `Stocktake` creates duplicate transactions, duplicate inventory mutations, and duplicate invoices.
4. **No True Ledger / Balance Separation:**
   - `transactions` stores `PENDING` docs even after inventory is already mutated ([Inbound.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Inbound.tsx#L151), [Outbound.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Outbound.tsx#L207)).
   - Inventory only tracks a single `qty` field; `available`, `reserved`, `inTransit`, `physical` are NOT separated in Firestore documents (even though [wms.ts](file:///d:/IVS/Apps/wms-byivs/src/types/wms.ts#L45-L47) defines `quantity`, `reservedQuantity`, `availableQuantity` in TypeScript, the pages read/write `qty`).
   - Transfers (`chuyển kho` in [Outbound.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Outbound.tsx#L236-L249)) immediately add stock to the destination warehouse without `IN_TRANSIT` or receiving confirmation.

### 2.4 Performance & TCO Risks (`DEFECT`)
1. **Unbounded Full-Collection Listeners:**
   - [Dashboard.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Dashboard.tsx#L77-L113), [Products.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Products.tsx#L84-L119), [Inventory.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Inventory.tsx#L47-L65), [Reports.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Reports.tsx#L62-L70), and [Debts.tsx](file:///d:/IVS/Apps/wms-byivs/src/pages/Debts.tsx#L54-L62) attach unbounded `onSnapshot` listeners to `transactions`, `inventory`, `products`, `orders`, and `invoices`.
   - At ~170,000 ledger rows / cycle, every page load or dashboard visit will download tens/hundreds of thousands of documents, causing severe latency, browser OOM, and massive Firestore read billing.
2. **Duplicate Index:**
   - [firestore.indexes.json](file:///d:/IVS/Apps/wms-byivs/firestore.indexes.json#L4-L20) has a duplicate composite index on `products` (`orgId`, `active`, `nameLower`).
3. **Emulator Rules Tests Skipped Without Emulator:**
   - [firestore.rules.test.js](file:///d:/IVS/Apps/wms-byivs/tests/firestore.rules.test.js#L15-L17) skips all rules tests unless `FIRESTORE_EMULATOR_HOST` is set. Needs full emulator CI verification in P1/P4.
