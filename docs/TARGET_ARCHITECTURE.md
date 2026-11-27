# TARGET_ARCHITECTURE.md — Target Architecture & ADRs (P0)

## 1. Architectural Principles (Non-Negotiable)
1. **Preserve Existing Stack & Vietnamese UI:** Optimize on React 19 + Vite + TypeScript + Firebase (Firestore, Auth, Functions v2, Hosting). Keep existing Vietnamese sidebar structure, extending cleanly without empty menus.
2. **3-Axis Separation:** Every inventory state separates **OWNERSHIP** (IVS-owned vs sold) × **LOCATION** (`MAIN`, `WHOLESALE`, `RETAIL_LIVE`, `QC`, `DAMAGED`, `STORE:<id>`, `IN_TRANSIT`) × **COMMERCIAL STATE** (`AVAILABLE`, `RESERVED`, `CONSIGNED`, `SOLD_AR`, `RETURNED`).
3. **Append-Only Ledger as Source of Truth:** `stockLedger` is immutable (`POSTED` docs cannot be edited or deleted). Corrections use reversal/adjustment entries referencing the original document. `inventoryBalances` is a transactional projection updated atomically alongside `stockLedger` inside `runTransaction`.
4. **TCO-Safe Reads:** Dashboards and reports read from `aggregates/{periodKey}` and `counters/summary` + paginated queries (`limit` + `startAfter`), NEVER scanning 170,000+ ledger rows on page load.

---

## 2. System Context & Write Flow

```mermaid
flowchart LR
  UI["React Client (Vietnamese UI)"] -->|"runTransaction + idempotencyKey"| FS["Cloud Firestore"]
  UI -->|"Auth / SubAccount / Claims"| CF["Cloud Functions v2 (asia-southeast1)"]
  CF -->|"Admin SDK + Custom Claims"| FS
  FS -->|"Security Rules (9-Role RBAC + Tenant + Store Isolation)"| DB[("Firestore Collections")]
  DB -->|"Atomic Batch/Txn"| LEDGER["stockLedger (Append-Only)"]
  DB -->|"Atomic Batch/Txn"| BAL["inventoryBalances (4-Bucket)"]
  DB -->|"Atomic Batch/Txn"| AGG["aggregates & counters"]
  DB -->|"Immutable"| AUDIT["auditLogs (allow create; deny update/delete)"]
```

---

## 3. Key Architecture Decision Records (ADRs)

### ADR-001: Single Write-Path (`stockService`) + Strict `getAfter()` Rules + Selective Callable Functions
- **Context:** Owner approved `ADR-001` with 4 mandatory conditions to guarantee business correctness without unnecessary TCO.
- **Decision (Conditions a–d):**
  - **(a) Single Write-Path:** Every inventory mutation MUST go through `src/lib/stockService.ts`. UI components are strictly forbidden from writing directly to `inventoryBalances`, `stockLedger`, or `inventory`.
  - **(b) `getAfter()` Rules Enforcement:** `firestore.rules` uses `existsAfter()` / `getAfter()` to couple `inventoryBalances` updates with a newly created `stockLedger` entry (`qty > 0`, `status == 'POSTED'`) and `idempotencyKeys/{key}` in the same `runTransaction`, while enforcing `physicalQty >= 0`, `reservedQty >= 0`, `availableQty == physicalQty - reservedQty`, and `allow update, delete: if false` on `stockLedger` and `auditLogs`.
  - **Honest Rules Limitation (Reported to Owner):** Firestore Rules cannot iterate (`for`) over dynamic `items[]` arrays inside a single order/transfer document to sum per-SKU deltas, nor prevent two items in the same batch from colliding on the same `lastLedgerId` unless `stockService` aggregates by `(sku, locationId)` and writes 1 `stockLedger` doc per `(sku, locationId)` movement.
  - **(c) Complex Multi-Doc Operations:** Weekly store reconciliation, period locking (`LOCKED`), and bulk transfer confirmation use callable Cloud Functions extending existing `functions/src/index.ts` (no new external services).
  - **(d) Pre-Go-Live Re-evaluation:** Before go-live on the real 34,487-pair batch, re-evaluate whether the write-path should move to server-side Cloud Functions triggers/callables.

### ADR-002: 4-Bucket `inventoryBalances` Document Key
- **Decision:** Key `inventoryBalances` by `{sku}__{locationId}` (or `{sku}__{locationId}__{grade}` when needed). Each document holds:
  - `physicalQty` (on-hand at this location)
  - `reservedQty` (allocated to confirmed/picking orders)
  - `availableQty` (`physicalQty - reservedQty`, enforced `>= 0`)
  - `inTransitQty` (for `IN_TRANSIT` virtual location or destination-pending tracking)
- **Consequence:** O(1) document read per SKU × Location during transaction checks; eliminates full-collection scans for stock lookup.

### ADR-003: 9-Role RBAC with Store & Warehouse Scoping
- **Decision:** Standardize roles to: `OWNER`, `ADMIN`, `WAREHOUSE_MANAGER`, `WAREHOUSE_STAFF`, `SALES_MANAGER`, `SALES_STAFF`, `STORE_MANAGER`, `ACCOUNTANT`, `AUDITOR`.
- **Mapping Backward Compatibility:** Map legacy roles (`owner`→`OWNER`, `admin`→`ADMIN`, `thukho`→`WAREHOUSE_MANAGER`, `ketoankho`→`ACCOUNTANT`, `nhanviensale`→`SALES_STAFF`, `khach3pl`→`STORE_MANAGER`) in auth/rules helpers during migration.
- **Scope Enforcement:** User membership doc `organizations/{orgId}/users/{uid}` stores `role`, `warehouseIds: string[]`, `storeIds: string[]`. Firestore Rules enforce `STORE_MANAGER` can only read/write their assigned `storeIds`, and `costPrice` / `cogs` fields are placed in a restricted sub-document or collection (`productCosts/{sku}`) readable only by `OWNER`, `ADMIN`, `ACCOUNTANT`, `SALES_MANAGER`.

### ADR-004: Precomputed Counters & Daily Aggregates
- **Decision:** Update `counters/inventorySummary` and `aggregates/daily_{YYYY-MM-DD}` inside the same `runTransaction` (or via sharded counters if write rate > 1/sec per doc) whenever `stockLedger` or `orders` are posted.
- **Consequence:** Dashboard KPIs load in `< 10` document reads instead of `170,000+` reads.
