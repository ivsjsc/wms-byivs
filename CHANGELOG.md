# Changelog

All notable changes to WMS by IVS are documented in this file.

## [Unreleased] — P1 Core Inventory

### Fixed
- **Incident: Negative-Zero (`-0`) Float Coercion on `increment()` in `stockService.ts`**
  - **Symptom:** 3 of 12 P1 service integration tests (`SALES_ISSUE` concurrent oversell, `TRANSFER_OUT`/consignment, and approved `REVERSAL`) failed with `7 PERMISSION_DENIED` on Firestore Emulator despite valid business logic.
  - **Root Cause:** In `src/lib/stockService.ts`, `reservedDelta` computed `-group.reservedQtyReleased` whenever `request.fromLocationId === locationId`. For outbound/transfer/reversal movements without a reservation (`reservedQtyReleased === 0`), JavaScript evaluated IEEE-754 `-0`. Firebase JS SDK encodes `-0` as `doubleValue: -0.0` in `increment(-0)`, coercing `inventoryBalances.reservedQty` from `int` to `float` (`0.0`) and tripping the strict `d.reservedQty is int` check in `DRAFT_firestore.rules`.
  - **Resolution:**
    - Added exported `normalizeIntDelta(value, label)` in `src/lib/stockService.ts` to guard `Number.isSafeInteger` and normalize `-0` → `+0`, applied to every `increment()` call site and integer field on `stockLedger`, `inventoryBalances`, and `stockReservations`.
    - Fixed `reservedDelta` (`request.fromLocationId === locationId && group.reservedQtyReleased > 0 ? -group.reservedQtyReleased : 0`) and swept all unary minus expressions in the write path.
    - Updated existing-balance `txn.update` payload to omit zero-delta fields while preserving exact `affectedKeys()` compliance and keeping `is int` strict in `DRAFT_firestore.rules`.
    - Added bounded contention retry in `postBatchStockMovements` when a concurrent writer races a balance between `txn.get()` and `commit()` (where Firestore Rules evaluate against current state and return `permission-denied` before MVCC `aborted`), ensuring the losing oversell request retries against fresh stock and fails with `NEGATIVE_STOCK`/`INSUFFICIENT_STOCK`.
    - Removed unused helper functions (`validLedgerBalanceLink`, `linkedLedgerBalance`) from `DRAFT_firestore.rules` (their call site had already been relocated to `linkedLedgerIdempotency` → `linkedIdempotencyBalance` on `idempotencyKeys` in commit `2d93e9e`, keeping bidirectional coupling intact).
- **Owner Review Closure — Coupling, Retry Hardening, Batch Bound, and `unitCost` Policy**
  - **Bidirectional Coupling & Access-Call Budget:** Verified and documented `ledger → idempotencyKeys → inventoryBalances` and `inventoryBalances → stockLedger` bidirectional coupling in `DRAFT_firestore.rules`; added `MAX_MOVEMENTS_PER_TXN = 5` (`MAX_RULES_ACCESS_CALLS = 20`) guard in `src/lib/stockService.ts`.
  - **Interim Contention Retry Hardening (ADR-001):** Renamed `reachedCommit` → `callbackCompleted`, replaced outer-scope `resultByKey` mutation inside `runTransaction` with a per-attempt local `txnResultByKey` return value, added retry warning logs + `getContentionRetryStats()`/`resetContentionRetryStats()`, and added typed `StockServiceError('CONTENTION_RETRY_EXHAUSTED', ...)` when retries are exhausted. Documented Emulator vs. Production contention assumption in `P1_READINESS_REVIEW.md` ADR-001 with mandatory P4 staging verification.
  - **Group Invariant & `unitCost` Integer Policy:** Added runtime guard and JSDoc for uniform `txnType` within `MovementGroup`; enforced non-negative safe integer `unitCost` (minor currency units, `Math.round` weighted averages) in `stockService.ts`, `src/types/inventory.ts`, and `DRAFT_firestore.rules` (`d.unitCost is int && d.unitCost >= 0`).

### Added
- Permanent regression tests in `tests/inventory.rules.test.js` (20/20 total: positive coupled-write tests, float/`-0`/delta-mismatch tests, 2 explicit bidirectional coupling negative tests for standalone/partial-transfer ledger without balance and balance update/create without new ledger, plus non-integer `unitCost` rejection).
- Permanent unit and integration tests in `tests/inventory.service.integration.js` (17/17 total: `normalizeIntDelta`, `-0` `SALES_ISSUE`, integer `unitCost` policy & rounding, `MAX_MOVEMENTS_PER_TXN` guard, `CONTENTION_RETRY_EXHAUSTED` + retry counter verification, and `afterEach` post-condition ledger↔balance & reservation↔balance reconciliation across all scenarios).
- `AGENTS.md` with mandatory integer delta, `-0` normalization, strict Rules typing, and production-safety guidelines.

## [Unreleased] — P2 Distribution, P3 Commercial & Finance, P4 Hardening, D0 Baseline

### Added
- **P0 Docs in Repo (`docs/`):** Imported 6 P0 architecture artifacts (`SYSTEM_AUDIT.md`, `BUSINESS_GAP_ANALYSIS.md`, `TARGET_ARCHITECTURE.md`, `DATA_MODEL.md`, `DATABASE_MIGRATION_PLAN.md`, `IMPLEMENTATION_ROADMAP.md`) and recorded P3 raw-line COGS precision rule.
- **Worst-Case Access-Call Budget & Chunking:** Added `estimateRulesAccessCalls()` and `postChunkedStockMovements()` in `src/lib/stockService.ts` + worst-case 5-SKU access-call budget test in `tests/inventory.rules.test.js` (flagged for D2 Staging verification).
- **Read-Only ADC Health Audit:** Added `scripts/dataHealthReport.mjs` (ADC only, refuses legacy `firebase-service-account.json`) and generated `DATA_HEALTH.md` (7 orgs, 0 float/`-0` anomalies).
- **P2 Distribution (`src/lib/distributionService.ts`):** Store management (`CONSIGNMENT` vs `OUTRIGHT`), `CONSIGNMENT_OUT` (0 revenue, 0 AR), Store Sale Declaration (ownership `-1` + append-only AR), In-Transit transfers with discrepancy reporting (`TC05`), Store Recall QC (`GOOD`/`DAMAGED`/`LOST` with dual-control approval, `TC06`), and Weekly Store Reconciliation with `LOCKED` immutability and CSV/HTML export (`TC16`).
- **P3 Commercial & Finance (`src/lib/commercialService.ts`):** Wholesale pricing tiers (`L1/L2/L3/RETAIL/CUSTOM`), credit limit guard (`TC07`), Order state machine with atomic reserve & single-deduction ship (`TC08`), Livestream mandatory `sizeConfirmed && addressConfirmed` guard + COD + `CUSTOMER_RETURN` → `QC` (`TC09`), exact line-level COGS `Σ(qty × unitCostSnapshot)` (no `Math.round` distortion), Finance separation (Revenue vs Cash Collected vs AR vs COGS vs GP), and real Dashboard KPI aggregation with configurable slow-moving threshold (`TC17`).
- **P4 Hardening & Benchmarks:** Added `tests/p2_p3.uat.integration.js`, `tests/p4.rbac.rules.test.js` (9-role RBAC + tenant isolation + audit/AR/cash/locked-reconciliation immutability), `scripts/tc18-perf-benchmark.mjs` (15k ledger rows, 285ms load, 101 reads), and `scripts/backup-restore-drill.mjs`.
- **D0 Baseline & Acceptance Docs:** Archived `rollback/baseline-firestore.rules` & `rollback/baseline-firestore.indexes.json`, tagged `pre-deploy`, and added `TEST_RESULTS.md`, `SECURITY_REVIEW.md`, `DEPLOYMENT_GUIDE.md`, and `ACCEPTANCE_REPORT.md`.
