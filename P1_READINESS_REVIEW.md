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

**Emulator vs. Production Contention Assumption (INTERIM — Verify at P4 Staging):**
- **Firestore Emulator behavior:** When a concurrent transaction commits a mutation to `inventoryBalances` between `txn.get()` and `commit()`, the local Emulator evaluates Security Rules against current server state before MVCC `ABORTED` conflict resolution, surfacing `permission-denied` to the losing writer instead of triggering the Firebase SDK's built-in `ABORTED` retry loop.
- **Production Firestore assumption:** Production Firestore normally surfaces MVCC `ABORTED` (automatically retried by `runTransaction`), though stale projections evaluated by Rules under tight race conditions may still return `permission-denied`.
- **Interim mitigation in `stockService.ts`:** Bounded outer contention retry (`MAX_CONTENTION_RETRIES = 3`) gated on `callbackCompleted && code === 'permission-denied'`, using a fresh per-attempt local `txnResultByKey` map (zero outer-scope mutable accumulators), structured retry warning logs + exported `getContentionRetryStats()` counters, and throwing typed `StockServiceError('CONTENTION_RETRY_EXHAUSTED', ...)` when retries are exhausted.
- **P4 Staging Gate:** Mandatory verification on a real staging Firebase project under concurrent oversell load to measure real `ABORTED` vs. `permission-denied` ratios and decide whether the outer retry remains or is narrowed/removed before production go-live.

**Status:** ✅ IMPLEMENTED (P1 Core) — Interim contention retry documented; P4 staging verification mandatory before production deploy.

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

## 10. P1 Implementation & Verification Closure (Updated 2026-11-27)

### 10.1 Core P1 Deliverables Implemented
- **`src/types/inventory.ts`** — Canonical 9-role RBAC (`RoleV2` + legacy role normalization), append-only `StockLedgerEntry`, 4-bucket `InventoryBalance` (`{sku}__{locationId}`), `StockReservation`, and `IdempotencyKeyDoc`. Documented `unitCost` integer minor-currency-unit policy.
- **`src/lib/stockService.ts`** — Single transactional write-path (`postStockMovement`, `postBatchStockMovements`, `reserveStock`, `releaseReservation`, `postReversal`, `getInventoryBalance`) with:
  - All reads before writes inside `runTransaction`, pre-generated UUID ledger IDs, idempotency coalescing, safe document-count guard (`MAX_TXN_DOCS = 490`), Rules access-call batch bound (`MAX_MOVEMENTS_PER_TXN = 5` for the 20 access-call Rules budget), no-negative-stock enforcement, ownership separated from physical location, and legacy warehouse code resolution.
  - **`normalizeIntDelta(value, label)` guardrail**: enforces `Number.isSafeInteger(value)` (throwing `StockServiceError('INVALID_QUANTITY', ...)` on `NaN`, `Infinity`, floats, and unsafe integers) and normalizes IEEE-754 `-0` → `+0` at every `increment()` call site and integer field on `stockLedger`, `inventoryBalances`, and `stockReservations`.
  - **`unitCost` integer policy**: `unitCost` must be a non-negative safe integer (minor currency units, e.g. VND); aggregated lines round weighted averages with `Math.round(weightedTotal / group.qty)` and pass through `normalizeIntDelta`.
  - **Uniform `txnType` group invariant**: documented on `MovementGroup` and enforced via runtime guard in `groupMovements`.
  - **Skip zero-delta fields on existing balance updates (`txn.update`)**: omits `physicalQty`, `reservedQty`, `availableQty`, and `inTransitQty` when delta is `0` so `affectedKeys()` stays minimal.
  - **Bounded contention retry (INTERIM, see ADR-001)**: retries up to `MAX_CONTENTION_RETRIES = 3` when `callbackCompleted && code === 'permission-denied'`, uses a fresh per-attempt local `txnResultByKey` map (eliminating outer-scope mutable accumulators), logs & counts retries (`getContentionRetryStats()` / `resetContentionRetryStats()`), and throws typed `StockServiceError('CONTENTION_RETRY_EXHAUSTED', ...)` when retries are exhausted.
- **`DRAFT_firestore.rules`** — Authoritative org membership lookup, legacy role normalization, tenant/store/warehouse scoping, append-only `stockLedger` & `idempotencyKeys`, strict `is int` invariants (including `unitCost is int && unitCost >= 0`), bidirectional coupling (`stockLedger` → `idempotencyKeys` → `inventoryBalances` via `validIdempotencyLedgerLink` + `linkedLedgerIdempotency` + `linkedIdempotencyBalance`; and `inventoryBalances` → `stockLedger` via `linkedNewLedgerBalanceData` + `validNewLedgerBalance` / `validUpdatedLedgerBalance`), and read-only legacy `inventory`/`aggregates`. **Active `firestore.rules` remains completely untouched.**
  - **Access-Call Budget (Firestore Rules 10 single-doc / 20 multi-doc limit):** Fixed per-txn overhead is `1` (`get(users/{uid})`, or `2` with owner fallback `get(organizations/{orgId})`). Per movement group: `3` unique calls for 1-sided existing-balance updates (`getAfter(idem)`, `getAfter(ledger)`, `getAfter(bal)`), `4` for 2-sided existing-balance transfers, `+2..3` for newly created balances (`get(product)` + `get(location)` [+ `get(warehouse)`]), `+3` for reservation release (`get(res)`, `getAfter(res)`, `exists(ledger)`), `+1` for reversal (`get(origLedger)`). Bounding `MAX_MOVEMENTS_PER_TXN = 5` keeps standard existing-balance batches (`1 + 5*3 = 16 <= 20`) safely within the 20-call budget; callers with >5 distinct movements chunk into ≤5-movement batches.
- **Engineering Guardrails & Incident Log**: Added [`AGENTS.md`](AGENTS.md) and [`CHANGELOG.md`](CHANGELOG.md) documenting the negative-zero (`-0`) `increment()` float-coercion incident, bidirectional coupling, retry guardrails, and `unitCost` integer policy.

### 10.2 Recorded Verification Evidence (Exact Commands & Real Exit Codes)

| Check | Exact Command | Result | Exit Code |
|:---|:---|:---|:---:|
| Typecheck (`lint`) | `npm run lint` (`tsc --noEmit`) | 0 errors | `0` |
| Production Build | `npm run build` (`vite build`) | Built cleanly (`2490 modules`) | `0` |
| Focused Draft Rules Suite | `npx firebase emulators:exec --only firestore --project demo-wms-p1 "npx cross-env NODE_OPTIONS=--experimental-vm-modules jest tests/inventory.rules.test.js --runInBand"` | **20/20 passed** (11 baseline + 4 positive coupled-write + 2 float/`-0`/delta-mismatch + 2 bidirectional coupling negative tests + 1 non-integer `unitCost` test) | `0` |
| Full Stock-Service Integration Suite | `npx firebase emulators:exec --only firestore --project demo-wms-p1 "node --import tsx --test tests/inventory.service.integration.js"` | **17/17 passed** (12 core + `normalizeIntDelta` + `-0` `SALES_ISSUE` + `unitCost` integer policy + `MAX_MOVEMENTS_PER_TXN` guard + `CONTENTION_RETRY_EXHAUSTED`/counter test; `afterEach` ledger↔balance & reservation↔balance reconciliation passed on every scenario) | `0` |

### 10.3 Known Remaining Gaps (Non-Blocking for P1 Core Write-Path, Tracked for Next Phase)
1. **`src/lib/useStockLedger.ts`** — `locationId` option is currently unused in query filtering; pagination uses one-shot `onSnapshot` listeners; `useInventorySummary` reads legacy `aggregates/inventory_summary` (read-only under P1 rules until Cloud Functions/aggregates pipeline is wired).
2. **`tests/firestore.rules.test.js`** — Legacy Rules test suite still uses pre-modular API (`testEnv.firestoreWithAuth`) and needs migration to Firebase v12 modular API before re-enabling in CI.
3. **UI Wiring** — `Inbound.tsx`, `Outbound.tsx`, `Stocktake.tsx`, and ledger/balance views still need UI integration onto `stockService.ts` in subsequent tasks.

### 10.4 Roadmap — Phase 4 (P4) Pre-Go-Live Gate
- **Staging Verification Gate (Mandatory before Production Go-Live):** Run the complete verification suite (`lint`, `build`, Rules tests, service integration tests, concurrency/oversell stress tests, and UAT) against a **real staging Firebase project** (not only the local Firestore Emulator) to verify real Firestore MVCC contention timing, Rules read/expression quotas, composite indexes, and production SDK serialization before deploying `DRAFT_firestore.rules` to `firestore.rules`.

### 10.5 Explicit Safety Confirmation
- ✅ Active `firestore.rules` was **NOT** modified (`git diff firestore.rules` is empty).
- ✅ Production data, indexes, Functions, and Hosting were **NOT** modified or deployed.
- ✅ Git history was **NOT** rewritten.
- ✅ Temporary scratch diagnostics (`diag*.mjs`) were removed and `HANDOFF.md` archived/removed after evidence capture.

### 10.6 `P1_CLOSE` — Formal Gate Verification (2026-11-27)
- **A.1 Coupling 2 chiều:** Verified in `DRAFT_firestore.rules` — `stockLedger` create (`validIdempotencyLedgerLink` `getAfter(idempotencyKeys)`) → `idempotencyKeys` create (`linkedLedgerIdempotency` → `linkedIdempotencyBalance` `getAfter(inventoryBalances)` cho cả `fromLocationId` & `toLocationId`); chiều ngược `inventoryBalances` create/update (`validLinkedBalanceCreate`/`validLinkedBalanceUpdate` → `linkedNewLedgerBalanceData` `getAfter(stockLedger)` với `createdAt == request.time`).
- **A.2 History:** Call site `validLedgerBalanceLink` bị gỡ khỏi `stockLedger` create ở commit `2d93e9e` và chuyển sang `linkedIdempotencyBalance` trong `linkedLedgerIdempotency` ở cùng commit `2d93e9e`.
- **A.3 2 Negative Coupling Tests:** Chạy thật trong `tests/inventory.rules.test.js` (không skip/todo) — cả 2 pass (`20/20`, exit `0`).
- **A.4 Access-Call Budget:** Đã bound `MAX_MOVEMENTS_PER_TXN = 5` (`MAX_RULES_ACCESS_CALLS = 20`) trong `src/lib/stockService.ts`; 1-sided existing-balance batch 5 groups = `1 + 5×3 = 16 ≤ 20`.
- **A.5 Retry Hardening:** Typed `CONTENTION_RETRY_EXHAUSTED`, `console.warn` + `getContentionRetryStats()`, local `txnResultByKey` (zero outer-scope mutable accumulator), `reachedCommit` → `callbackCompleted`, ADR-001 emulator-vs-prod + P4 staging gate.
- **A.6 Full Suite:** `lint` = `0`, `build` = `0`, `inventory.rules.test.js` = `20/20` (exit `0`), `inventory.service.integration.js` = `17/17` (exit `0`).
- **A.7 Phạm vi `src/types/inventory.ts` & `firestore.rules`:** `src/types/inventory.ts` chỉ thêm 2 dòng JSDoc cho policy `unitCost` integer (0 thay đổi runtime/schema); `git diff firestore.rules` rỗng.
- **A.8 `unitCost` & `txnType`:** `unitCost` chốt non-negative safe integer (`Math.round` khi gộp, `d.unitCost is int && d.unitCost >= 0` trong `DRAFT_firestore.rules`); `MovementGroup` document + runtime guard `txnType` đồng nhất.
- **Gate Result:** **`P1_CLOSE = PASS`**.

---

*P1 Core Inventory write-path, draft Rules, and permanent regression suite verified (`P1_CLOSE = PASS`: lint=0, build=0, rules=20/20, integration=17/17).*
