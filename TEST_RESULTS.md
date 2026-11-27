# TEST_RESULTS.md — WMS by IVS Full Verification Evidence (TC01–TC18)

**Date:** 2026-11-27  
**Environment:** Local Firebase Firestore Emulator (`demo-wms-p4`, `DRAFT_firestore.rules`)  
**Active Production `firestore.rules`:** UNTOUCHED (`git diff firestore.rules` empty)

---

## 1. Exact Command & Real Exit Code Summary

| Suite | Exact Command | Result | Exit Code |
|:---|:---|:---|:---:|
| Typecheck (`lint`) | `npm run lint` (`tsc --noEmit`) | 0 errors | `0` |
| Production Build | `npm run build` (`vite build`) | Built cleanly (`2490 modules`, `23.51s`) | `0` |
| Rules Suites (P1 + P4) | `npx firebase emulators:exec --only firestore --project demo-wms-p4 "npx cross-env NODE_OPTIONS=--experimental-vm-modules jest tests/inventory.rules.test.js tests/p4.rbac.rules.test.js --runInBand"` | **26/26 passed** (21 P1 + coupling + 5-SKU budget; 5 P4 9-role RBAC/tenant/audit) | `0` |
| Service & UAT Integration Suites | `node --import tsx --test tests/inventory.service.integration.js tests/p2_p3.uat.integration.js` (inside emulator) | **24/24 passed** (17 P1 + 7 P2/P3 UAT; `afterEach` ledger↔balance & reservation↔balance reconciliation passed on every test) | `0` |
| TC18 Perf Benchmark | `node scripts/tc18-perf-benchmark.mjs` (inside emulator) | **PASS** — 15,000 ledger rows seeded, report load **285 ms** (< 3,000 ms), **101** estimated Firestore reads | `0` |
| P4 Backup/Restore Drill | `node scripts/backup-restore-drill.mjs` (inside emulator) | **PASS** — 6 collections exported, restored to clean org, 100% count & balance parity | `0` |
| Read-Only Data Health (ADC) | `node scripts/dataHealthReport.mjs` | **PASS** — `DATA_HEALTH.md` generated via ADC (7 orgs, 0 float/`-0` anomalies; legacy SA key NOT used) | `0` |

---

## 2. 18/18 UAT Test Case Mapping (`TC01`–`TC18`)

| TC | Scope / Scenario | Automated Test File | Status | Notes / Evidence |
|:---|:---|:---|:---:|:---|
| **TC01** | Opening Balance & Purchase Receipt (SKU format, 4-bucket balance, idempotency) | `tests/inventory.service.integration.js`, `tests/p2_p3.uat.integration.js` | ✅ PASS | Legacy warehouse code resolution + retry returns identical `ledgerId` |
| **TC02** | Outbound oversell & concurrency protection | `tests/inventory.service.integration.js` | ✅ PASS | 2 concurrent `SALES_ISSUE` (qty 8 each on stock 10): 1 succeeds, 1 fails with `NEGATIVE_STOCK`/`INSUFFICIENT_STOCK` |
| **TC03** | Store Consignment (`CONSIGNMENT_OUT`: `ownershipDelta = 0`, 0 revenue, 0 AR) | `tests/p2_p3.uat.integration.js` | ✅ PASS | `arLedger` count = 0 after consignment dispatch |
| **TC04** | Store Consignment Sale Declaration (`ownershipDelta = -1`, append-only AR) | `tests/p2_p3.uat.integration.js` | ✅ PASS | Balance reduced, `arLedger` created and update rejected by Rules |
| **TC05** | In-Transit Transfer (`TRANSFER_OUT` → `IN_TRANSIT` → `TRANSFER_IN` + discrepancy) | `tests/p2_p3.uat.integration.js` | ✅ PASS | Short receipt (6/8) marks `DISCREPANCY`, leaves 2 in `IN_TRANSIT` |
| **TC06** | Store Recall QC (`GOOD` / `DAMAGED` / `LOST` + dual-control approval) | `tests/p2_p3.uat.integration.js` | ✅ PASS | Exact conservation (7+2+1=10), `DAMAGED` ownership=0, `LOST` ownership=-1 |
| **TC07** | Wholesale Pricing Tiers (`L1/L2/L3/RETAIL/CUSTOM`) & Credit Limit | `tests/p2_p3.uat.integration.js` | ✅ PASS | Over-limit wholesale order rejected before write |
| **TC08** | Order State Machine (`RESERVED` → single-deduction `SHIPPED` → `COMPLETED` / `CANCELLED`) | `tests/p2_p3.uat.integration.js` | ✅ PASS | Physical stock deducted once (50→45, not 40); cancel releases reservation |
| **TC09** | Livestream manual order (mandatory `sizeConfirmed && addressConfirmed` + COD + `CUSTOMER_RETURN` → `QC`) | `tests/p2_p3.uat.integration.js` | ✅ PASS | Blocks reserve if address unconfirmed; return routes to `QC` |
| **TC10** | Negative-stock & invalid-quantity / `-0` float-coercion rejection | `tests/inventory.service.integration.js`, `tests/inventory.rules.test.js` | ✅ PASS | `normalizeIntDelta(-0)` → `+0`; `increment(-0)` rejected by strict `is int` Rules |
| **TC11** | Approved Reversal & Stock Adjustment (dual-control, append-only ledger) | `tests/inventory.service.integration.js`, `tests/inventory.rules.test.js` | ✅ PASS | `approvedBy != createdBy` enforced; ledger update/delete denied |
| **TC12** | Idempotency replay & conflict rejection + batch alias coalescing | `tests/inventory.service.integration.js` | ✅ PASS | Replay returns same ID; mutated payload throws `IDEMPOTENCY_CONFLICT` |
| **TC13** | Bidirectional coupling negative tests + `MAX_MOVEMENTS_PER_TXN` & `CONTENTION_RETRY_EXHAUSTED` | `tests/inventory.rules.test.js`, `tests/inventory.service.integration.js` | ✅ PASS | Ledger without balance → FAIL; balance without new ledger → FAIL; worst-case 5-SKU tested |
| **TC14** | 9-Role RBAC + Store/Warehouse Scoping + `productCosts` Isolation + Tenant Isolation | `tests/p4.rbac.rules.test.js`, `tests/inventory.rules.test.js` | ✅ PASS | All 9 roles verified; `productCosts` allowed for 4 roles, denied for 5; cross-org denied |
| **TC15** | Audit Log, AR Ledger & Cash Receipts Immutability | `tests/p4.rbac.rules.test.js` | ✅ PASS | Update/delete denied even for `OWNER`; `AUDITOR` denied create on `auditLogs` |
| **TC16** | Weekly Store Reconciliation formula, variance, AR, CSV/HTML export, `LOCKED` immutability | `tests/p2_p3.uat.integration.js` | ✅ PASS | `Opening + Received + OtherIn - Closing - OtherOut = Sold`; `LOCKED` update denied by Rules |
| **TC17** | Finance Separation + Exact Line-Level COGS (`Σ(qty × unitCostSnapshot)`) + Real Dashboard KPIs | `tests/p2_p3.uat.integration.js` | ✅ PASS | COGS = `21` (1×10 + 1×11), NOT rounded `22`; Revenue/Cash/AR/GP separated; slow-moving 14d threshold |
| **TC18** | Performance Benchmark (15,000 ledger rows, report load < 3s) | `scripts/tc18-perf-benchmark.mjs` | ✅ PASS | **285 ms** (< 3,000 ms), **101** estimated Firestore reads |

---

## 3. Honest Disclosure — Remaining D2 Staging Items
- **Browser UI Walkthrough Recording on `UAT-REEBOK-SANDBOX`:** Pending D2 real Staging deployment (`STAGING_PROJECT_ID = EMPTY`, `KEY_ROTATION_STATUS = PENDING`).
- **Worst-Case 5-SKU 2-Sided Access-Call Verification:** Passed on Emulator (20 docs); must be re-verified on real Staging Firestore at D2 to confirm whether Production counts `getAfter()` on written docs toward the 20-call batch cap (`stockService.ts` conservatively enforces `estimateRulesAccessCalls <= 20` + `postChunkedStockMovements`).
