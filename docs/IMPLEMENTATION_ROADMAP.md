# IMPLEMENTATION_ROADMAP.md — Phased Delivery Roadmap (P0 → P4)

**Gating Rule:** Each phase ends with a walkthrough artifact, file change list, rollback note, and **STOPS for Owner approval** before the next phase begins.

---

## Phase P0: Audit & Architecture (CURRENT — Complete, Awaiting Approval)
- **Deliverables:** `SYSTEM_AUDIT.md`, `BUSINESS_GAP_ANALYSIS.md`, `TARGET_ARCHITECTURE.md`, `DATA_MODEL.md`, `DATABASE_MIGRATION_PLAN.md`, `IMPLEMENTATION_ROADMAP.md`.
- **Code Changes:** None.

---

## Phase P1: Core Inventory + Security Foundation (Priority 1)
**Scope & UAT Coverage:** `TC01`, `TC02`, `TC08` (reserve/issue core), `TC10`, `TC11`, `TC12`, `TC13`, `TC14` (base RBAC), `TC15` (audit).
1. **Security & RBAC Foundation:**
   - Fix `createUserProfile` UID validation in `functions/src/index.ts`.
   - Implement 9-role RBAC + Store/Warehouse scoping + `productCosts` isolation + immutable `stockLedger`/`auditLogs` + non-negative `inventoryBalances` in `firestore.rules`.
   - Remove duplicate index in `firestore.indexes.json` and add required composite indexes.
2. **SKU Matrix & Product Management:**
   - Enforce `CATEGORY-MODEL-COLOR-SIZE-GRADE` SKU structure, duplicate guard, unit config, barcode/QR lookup, Excel/CSV import-export.
3. **Atomic Ledger & 4-Bucket Balances:**
   - Build `src/lib/ledgerService.ts` using `runTransaction` + `idempotencyKeys` + `inventoryBalances` (`physical`, `available`, `reserved`, `inTransit`) + `stockLedger` (append-only) + `aggregates` + `auditLogs` (with `before`/`after`/`reason`).
   - Rewire `Inbound.tsx`, `Outbound.tsx`, `Inventory.tsx`, and `Stocktake.tsx` (approval-based `STOCK_ADJUSTMENT`, no direct overwrite).
4. **Emulator Test Suite:**
   - Expand `tests/firestore.rules.test.js` & unit/integration tests on Firebase Emulator for `TC01, TC02, TC10, TC11, TC12, TC13, TC14, TC15`.

---

## Phase P2: Distribution, Consignment & Reconciliation (Priority 1)
**Scope & UAT Coverage:** `TC03`, `TC04`, `TC05`, `TC06`, `TC07`, `TC08`, `TC14` (Store isolation), `TC16`.
1. **Wholesale Pricing & Order State Machine:**
   - Customer tiers (`L1/L2/L3/Retail`), custom price lists, credit limit check.
   - Order lifecycle (`Draft → ... → Reserved → ... → Shipped → Delivered → Completed`) with atomic `reserve` and single-deduction `issue`.
2. **Store & Consignment vs. Outright:**
   - `stores` management (`CONSIGNMENT` vs `OUTRIGHT`), `CONSIGNMENT_OUT` (location-only, 0 revenue/AR), Store sale declaration (reduces IVS ownership, creates AR).
3. **In-Transit Transfers & QC Returns:**
   - `IN_TRANSIT` transfer workflow with destination confirmation & discrepancy report (`TC05`).
   - Store recall & return QC (`GOOD` / `DAMAGED` / `LOST`) with approval (`TC06`).
4. **Weekly Store Reconciliation:**
   - Formula `Opening + Received + OtherInflows - ActualClosing - OtherOutflows = Sold`, discrepancy resolution, AR confirmation, PDF/Excel export, period `LOCKED` (`TC16`).

---

## Phase P3: Commercial, Livestream & Finance (Priority 2)
**Scope & UAT Coverage:** `TC09`, `TC17`.
1. **Livestream / Retail Orders:**
   - Manual TikTok/Facebook order entry, mandatory size + address confirmation before lock, COD vs collected cash, `CUSTOMER_RETURN` → QC.
2. **Finance Separation:**
   - Separate `Revenue`, `Cash Collected`, `AR`, `COGS`, `Gross Profit` (operational view, non-accounting replacement).
   - **COGS Precision Rule (Owner Directive):** COGS MUST be calculated from original raw ledger/order lines (`Σ(qty × unitCost)` per line), **NOT** from `Math.round`-averaged `unitCost` on aggregated movement groups; always reconcile `cogsTotal === Σ(line.qty × line.unitCost)`.
3. **Dashboard KPIs & Reports:**
   - Wire `Dashboard.tsx` & `Reports.tsx` to `aggregates` + paginated queries, add channel/store/category/date filters, configurable slow-moving threshold (14/21 days), zero fake/mock data.

---

## Phase P4: Hardening, Performance & Full UAT (Priority 2)
**Scope & UAT Coverage:** All `TC01`–`TC18` on `UAT-REEBOK-SANDBOX` (Emulator).
1. **Performance Benchmark (`TC18`):** Seed ~15,000 ledger rows in emulator, verify inventory report load `< 3s`, document estimated Firestore reads, verify pagination.
2. **Backup & Restore:** Prepare `scripts/` backup/restore scripts & `DEPLOYMENT_GUIDE.md`, test restore on emulator.
3. **Final Deliverables:** `TEST_PLAN.md`, `TEST_RESULTS.md`, `SECURITY_REVIEW.md`, `DEPLOYMENT_GUIDE.md`, `CHANGELOG.md`.
