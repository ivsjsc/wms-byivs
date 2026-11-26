# P1_READINESS_REVIEW.md — P1 Architecture Readiness Review
**Project:** WMS by IVS (`wms-byivs`)
**Date:** 2026-11-27
**Documents Reviewed:**
- `TARGET_ARCHITECTURE.md` (df21545a brain)
- `DATA_MODEL.md` (df21545a brain)
- `PROPOSED_FIRESTORE_RULES.md` (df21545a brain)
- `DATA_HEALTH.md` (df21545a brain)
- `DATABASE_MIGRATION_PLAN.md` (this session)
- `SYSTEM_AUDIT.md` (df21545a brain)
- `functions/src/index.ts` (current HEAD)

---

## 1. Verified Architecture Decisions

### ADR-001: Single Write-Path via `stockService.ts` — VERIFIED REQUIRED

**Evidence:** `SYSTEM_AUDIT.md §2.3` confirmed that current `Inbound.tsx` and `Outbound.tsx` use sequential `getDoc + setDoc` without `runTransaction`, causing race conditions and negative stock. A single write-path via `stockService.ts` with `runTransaction` is mandatory.

**Status:** ✅ VERIFIED — Architecture decision is correct. Implementation does not exist yet. Must be created in P1.

### ADR-002: 4-Bucket `inventoryBalances` Document Key (`{sku}__{locationId}`) — VERIFIED

**Evidence:** Current `inventory` collection uses a single `qty` field, causing the 100% ledger variance found in all 3 active orgs. The 4-bucket model (`physicalQty`, `reservedQty`, `availableQty`, `inTransitQty`) is the minimum required for business correctness.

**Status:** ✅ VERIFIED — Architecture decision is correct. Implementation does not exist yet.

### ADR-003: 9-Role RBAC with Store Scoping — VERIFIED REQUIRED

**Evidence:** Current code has 6 roles with no warehouse or store-level isolation. `SYSTEM_AUDIT.md §2.2 Defect #4` confirmed `STORE_MANAGER A` can read `Store B` data. Store isolation is a P1 hard requirement.

**Status:** ✅ VERIFIED — Architecture decision is correct. Existing role constants must be updated.

### ADR-004: Precomputed Counters + Daily Aggregates — VERIFIED REQUIRED

**Evidence:** `SYSTEM_AUDIT.md §2.4` confirmed unbounded `onSnapshot` listeners on `transactions`, `inventory`, `products`, `orders`. At 34,487+ pairs and thousands of ledger entries, full-collection scans will cause browser OOM and massive Firestore billing.

**Status:** ✅ VERIFIED — Required. `aggregates/{key}` and `counters/inventorySummary` must be maintained alongside every `stockLedger` write.

---

## 2. Architecture Consistency Review

### 2.1 Product → SKU → Inventory Chain

| Component | Defined In | Consistent | Notes |
|:---|:---|:---|:---|
| Product catalog | `DATA_MODEL.md §1.1` | ✅ | SKU format: `{CATEGORY}-{MODEL}-{COLOR}-{SIZE}-{GRADE}` |
| `productCosts/{sku}` | `DATA_MODEL.md §1.1` | ✅ | Restricted to OWNER/ADMIN/ACCOUNTANT/SALES_MANAGER |
| `inventoryBalances/{sku}__{locationId}` | `DATA_MODEL.md §1.3` | ✅ | 4-bucket; `availableQty = physicalQty - reservedQty` enforced |
| `stockLedger/{ledgerId}` | `DATA_MODEL.md §1.4` | ✅ | Append-only, `POSTED` immutable |
| `idempotencyKeys/{key}` | `DATA_MODEL.md §1.5` | ✅ | Required for all ledger entries |
| `locations/{locationId}` | `DATA_MODEL.md §1.2` | ✅ | Replaces/extends `warehouses` |

### 2.2 Ledger as Authoritative Source — PARTIAL

**VERIFIED:** `stockLedger` is designed as append-only with `allow update, delete: if false` in proposed rules.

**GAP — CRITICAL:** The `inventoryBalances` document key design has a subtle issue: the proposed `getAfter()` rule requires `!exists(stockLedger/{lastLedgerId})` (pre-transaction state). This means the `lastLedgerId` in `inventoryBalances` must reference a ledger entry that does NOT yet exist before the transaction. This is correct for creation but needs careful handling for updates — the new ledger entry's ID must be pre-generated (UUID) before the `runTransaction` starts.

**Status:** PARTIAL — Architecture is sound; implementation must pre-generate `ledgerId` before `runTransaction`.

### 2.3 Transactional Consistency Across Multiple SKUs

**GAP — CRITICAL:** An inbound receipt with 10 SKU lines requires 10 separate `stockLedger` entries and 10 separate `inventoryBalances` updates — all within a single `runTransaction`. Firestore `runTransaction` supports up to 500 document operations. For typical orders (≤100 SKU lines), this is adequate.

**Risk:** Orders with >500 document operations (including idempotencyKeys + aggregates updates) will fail. `stockService.ts` must check batch size and split into multiple commits where necessary, using saga/step pattern for large batches.

**Status:** PARTIAL — Must be documented in `stockService.ts` implementation with explicit limit checks.

### 2.4 Idempotency and Duplicate Prevention — NOT IMPLEMENTED

**Current state:** Zero idempotency keys exist in production. `subAccountSecrets` (1 doc) is the only global secret store.

**Required:** Every `stockLedger` creation must check `idempotencyKeys/{key}` using `!exists()` inside `runTransaction`. See `PROPOSED_FIRESTORE_RULES.md §2`.

**Status:** MISSING — Must be implemented in P1 `stockService.ts`.

### 2.5 Concurrency Protection — NOT IMPLEMENTED

**Current state:** `Inbound.tsx` and `Outbound.tsx` use sequential reads and writes without transactions. Race conditions confirmed.

**Required:** All `inventoryBalances` mutations must be inside `runTransaction` with precondition checks.

**Status:** MISSING — Must be implemented in P1.

### 2.6 No-Negative-Stock Enforcement

**Rules level:** `PROPOSED_FIRESTORE_RULES.md §2` enforces `physicalQty >= 0`, `availableQty >= 0` at the rules level.

**Service level:** `stockService.ts` must check `availableQty >= requestedQty` INSIDE `runTransaction` before writing (Rules alone are insufficient because Rules cannot compare pre- vs post-transaction balances for subtraction — they only validate the resulting document).

**Status:** PARTIAL — Rules enforcement is designed. Service-level check must be implemented.

### 2.7 Reversal and Adjustment (Never Edit Posted Docs)

**Architecture:** `stockLedger` has `reversalOfLedgerId` field and `allow update, delete: if false`.

**Gap:** No `REVERSAL` or `STOCK_ADJUSTMENT` UI or service function exists yet. Must be implemented as part of P1 adjustment workflow.

**Status:** MISSING — Must be implemented in P1.

---

## 3. Firestore Rules Limitations — Honestly Reported

As documented in `PROPOSED_FIRESTORE_RULES.md §2`:

| Limitation | Impact | Mitigation |
|:---|:---|:---|
| Rules cannot iterate `orders.items[]` array | Cannot enforce per-line-item stock checks in Rules | `stockService.ts` must write 1 `stockLedger` doc per SKU line, then Rules validate each doc independently |
| Two lines same `(sku, locationId)` in one transaction | Rules cannot detect collision | `stockService.ts` must aggregate by `(sku, locationId)` before writing |
| Rules cannot call external services | Cannot verify business rules beyond document state | Cloud Functions callable for complex operations (store reconciliation, period locking) |
| `getAfter()` read quota | Each `getAfter()` costs 1 read | Each `inventoryBalances` update costs 2 reads (ledger + balance via getAfter). Budget accordingly. |

---

## 4. Data Integrity Risks

| Risk | Severity | P1 Mitigation |
|:---|:---|:---|
| Race condition on concurrent outbound orders | CRITICAL | `runTransaction` with `availableQty >= requestedQty` check |
| Double-submit creates duplicate ledger entries | CRITICAL | `idempotencyKeys/{key}` checked in `runTransaction` |
| `inventoryBalances` out of sync with `stockLedger` | CRITICAL | Atomic write coupling via `getAfter()` rules |
| Outbound exceeding available stock (silent clamp) | CRITICAL | Service-level rejection with proper error thrown |
| Missing `counters` update on stock write | HIGH | Write `aggregates` in same `runTransaction` |
| Large batch (>500 ops) fails silently | MEDIUM | Explicit size check; split with saga pattern |
| `stockLedger` entry without matching `inventoryBalances` update | CRITICAL | Rules enforce `existsAfter(inventoryBalances)` coupling |

---

## 5. Security Risks

| Risk | Severity | P1 Mitigation |
|:---|:---|:---|
| `STORE_MANAGER A` can read `Store B` data | HIGH | Rules check `storeId in userDoc.storeIds` |
| `products.costPrice` readable by all org members | HIGH | Separate into `productCosts/{sku}`, restrict read |
| Direct writes to `inventoryBalances` bypass `stockLedger` | CRITICAL | Rules require `existsAfter(stockLedger)` coupling |
| `transactions` deleteable by Admin | CRITICAL | New `stockLedger` has `allow delete: if false` |
| Sub-account cannot create org | ✅ FIXED | `createUserProfile` verified secure |

---

## 6. Performance and Cost Risks

| Risk | Severity | P1 Mitigation |
|:---|:---|:---|
| Unbounded `onSnapshot` on 170,000+ ledger docs | CRITICAL | Use `aggregates/` for dashboard, paginated queries for lists |
| `getAfter()` doubles read cost per ledger write | MEDIUM | Expected cost — budgeted per ADR-001 (b) |
| Dashboard reads all products/inventory on load | HIGH | Paginate with `limit(50) + startAfter()` |
| `counters` document hot-write contention at >1/sec | MEDIUM | Use sharded counter if write rate exceeds 1/sec per SKU |

---

## 7. Required Owner Decisions

| Decision | Priority |
|:---|:---|
| Make GitHub repository private immediately | HIGH |
| Confirm `org-vLGcTxjfQ2` (ownerUid: `demo-user-001`) is a demo org — archive or preserve? | MEDIUM |
| Authorize Production Rules deployment gate (Checklist in `DATABASE_MIGRATION_PLAN.md §4`) | HIGH (pre-deploy) |
| Approve Opening Balance physical count procedure and effective date | HIGH (pre-OB) |
| Decide on pair-level serial tracking — currently disabled; activate only on Owner instruction | LOW |
| Authorize `git filter-repo` for history cleanup (separate approval required per safety rules) | MEDIUM |

---

## 8. P1 Entry Criteria

P1 implementation may begin when:

- [x] P0.5 Security Closure Report completed
- [x] Git History Inspection completed
- [x] TC19 partial pass documented (3/5) with infrastructure fix identified
- [x] Data Governance CLEAN policy documented
- [x] Opening Balance Specification documented
- [x] DATABASE_MIGRATION_PLAN.md documented
- [x] TARGET_ARCHITECTURE.md, DATA_MODEL.md, PROPOSED_FIRESTORE_RULES.md reviewed
- [x] Architecture gaps identified (§2 above)
- [ ] Owner has reviewed this document and approved P1 start

---

## 9. Recommended P1 Implementation Sequence

1. **`src/lib/stockService.ts`** — Core write-path with `runTransaction`, idempotency, no-negative enforcement
2. **`firestore.rules`** — New rules with `getAfter()` coupling, store isolation, cost protection
3. **`src/types/inventory.ts`** — Updated TypeScript types for `stockLedger`, `inventoryBalances`, `locations`
4. **Stock Ledger UI** — Read-only movement history view (no write capability from UI)
5. **Inventory Balances UI** — 4-bucket balance display per SKU × Location
6. **Inbound (Receipt) flow** — Refactored to use `stockService.ts`
7. **Outbound (Issue) flow** — Refactored to use `stockService.ts`
8. **Stock Adjustment UI** — Reversal and approved adjustment
9. **Inventory Count (Stocktake) flow** — Count → Variance → Adjustment → Post
10. **Firebase Emulator CI** — `firebase emulators:exec` wrapper for full TC19 (5/5) and new inventory tests
11. **Migration scripts** (M1–M3) — Role backfill, location normalization, cost separation
12. **Opening Balance import script** (M4) — After physical count approved

---

## 10. Explicit Confirmation

- ✅ Production was not modified during this review
- ✅ Git history was not rewritten
- ✅ P1 implementation has NOT started (this is a readiness review only)
- ✅ No deployment occurred

---

*P0.5 closure complete. Awaiting Owner approval to proceed to P1.*
