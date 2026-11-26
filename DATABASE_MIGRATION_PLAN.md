# DATABASE_MIGRATION_PLAN.md — Migration & Rollback Plan
**Project:** WMS by IVS (`wms-byivs`)
**Date:** 2026-11-27
**Strategy:** CLEAN — Additive migration, no production data deletion

**Safety Rule:** All development runs exclusively on **Firebase Emulator** and sandbox tenant `UAT-REEBOK-SANDBOX`. Production migrations are scripted, dry-run verified on emulator, and executed ONLY by Owner after backup confirmation.

---

## 1. Pre-Migration Checklist (Owner Actions)

Before any production migration step:

- [ ] Export production Firestore: `gcloud firestore export gs://{backup-bucket}/pre-p1-{date}`
- [ ] Enable Point-in-Time Recovery (PITR) on production Firestore if not already enabled
- [ ] Verify backup restore works on a test project (critical — restore drill required)
- [ ] Confirm `firebase-service-account.json` removed from Git history (or rotated if real key confirmed)
- [ ] GitHub repository made private (until history rewrite decision is made)
- [ ] All P1 features pass Firebase Emulator UAT with zero critical failures
- [ ] Opening Balance physical count completed and approved

---

## 2. Migration Strategy: CLEAN + Additive

**What is preserved (not touched):**
- All existing Firebase Auth identities
- `userIndex` documents
- `subAccountSecrets` documents
- `organizations/{orgId}` documents
- `organizations/{orgId}/users/{uid}` documents
- `organizations/{orgId}/subAccounts/{username}` documents
- `organizations/{orgId}/products` documents (reference data)
- `organizations/{orgId}/warehouses` documents (reference — will be normalized)
- `organizations/{orgId}/inventory` documents (preserved for audit history, excluded from Opening Balance)
- `organizations/{orgId}/transactions` documents (preserved for audit history, not trusted)
- `organizations/{orgId}/auditLogs` documents (immutable audit trail)
- All other existing subcollections

**What is created (new, additive):**
- `organizations/{orgId}/locations/{locationId}` — normalized from `warehouses`
- `organizations/{orgId}/stockLedger/{ledgerId}` — new append-only ledger
- `organizations/{orgId}/inventoryBalances/{balId}` — new 4-bucket balance
- `organizations/{orgId}/idempotencyKeys/{key}` — deduplication
- `organizations/{orgId}/productCosts/{sku}` — separated cost data
- `organizations/{orgId}/stores/{storeId}` — store management
- `organizations/{orgId}/aggregates/{key}` — precomputed counters

**What is not deleted:** Nothing is deleted during migration.

---

## 3. Migration Phases

### Phase M1 — Role Backfill (P1)

Backfill target roles in `organizations/{orgId}/users/{uid}` documents.

**Mapping:**
| Legacy Role | Target Role |
|:---|:---|
| `owner` | `OWNER` |
| `admin` | `ADMIN` |
| `thukho` | `WAREHOUSE_MANAGER` |
| `ketoankho` | `ACCOUNTANT` |
| `nhanviensale` | `SALES_STAFF` |
| `khach3pl` | `STORE_MANAGER` |

**New roles (not backfilled from legacy):** `WAREHOUSE_STAFF`, `SALES_MANAGER`, `AUDITOR` — created by Owner/Admin through the application.

**Script:** `scripts/migrate-roles.mjs` (to be created in P1)
**Mode:** Additive — adds `roleV2` field alongside existing `role` field during transition. After rules transition: `role` field updated in-place.
**Idempotent:** Yes — script skips already-migrated documents.

### Phase M2 — Location Normalization (P1)

Create `locations/{locationId}` from existing `warehouses/{id}`.

**Add virtual system locations:**
- `locations/IN_TRANSIT` — for in-transit movements
- `locations/QC` — for quality inspection hold
- `locations/DAMAGED` — for damaged/write-off stock

**Script:** `scripts/normalize-locations.mjs` (to be created in P1)
**Idempotent:** Yes — checks `locations/{locationId}` before creating.

### Phase M3 — Product Cost Separation (P1)

For each `products/{sku}` document containing a `cost` or `costPrice` field:
- Create `productCosts/{sku}` with the cost data
- Remove cost fields from `products/{sku}` document

**Script:** `scripts/separate-product-costs.mjs` (to be created in P1)
**Idempotent:** Yes — skips if `productCosts/{sku}` already exists.

### Phase M4 — Opening Balance Posting (Post-UAT)

This phase requires explicit Owner approval and physical count verification.

For each physically verified SKU × Location:
1. Create `stockLedger/{ledgerId}` with `txnType: 'OPENING_BALANCE'`
2. Create `inventoryBalances/{sku}__{locationId}` with verified quantities
3. Create `idempotencyKeys/{key}` for duplicate prevention
4. Update `aggregates/inventory_summary`

**Script:** `scripts/post-opening-balance.mjs` (to be created in P6)
**Mode:** Dry-run first (logs what would be written, writes nothing). Actual run only after dry-run validation.
**Idempotent:** Yes — idempotencyKey prevents duplicate entries.

---

## 4. Security Rules Migration

### Rules Transition Strategy

Three stages:
1. **P1 Development** — Firebase Emulator only, no production rule changes
2. **P1 UAT Validation** — Rules tested on emulator with full test suite
3. **Production Deploy** — Rules deploy ONLY after UAT pass + Owner approval

**Rules deployment gate:** `firebase deploy --only firestore:rules` requires Owner approval.

### Production Rules Change Checklist

- [ ] All TC-series tests pass on emulator with new rules
- [ ] `getAfter()` coupling for `stockLedger` ↔ `inventoryBalances` verified
- [ ] No unintended read access widening
- [ ] Cost isolation for `productCosts` verified
- [ ] Store isolation for `STORE_MANAGER` role verified
- [ ] Existing client code compatible with new rules
- [ ] Owner review and sign-off

---

## 5. Rollback Plan

Each additive migration phase can be rolled back independently:

| Phase | Rollback Method | Risk |
|:---|:---|:---|
| M1 (Role backfill) | Delete `roleV2` field from user docs OR restore from backup | LOW |
| M2 (Location normalization) | Delete `locations` collection | LOW |
| M3 (Cost separation) | Re-merge `productCosts` into `products` and delete `productCosts` | MEDIUM |
| M4 (Opening Balance) | Cannot delete posted `stockLedger` entries — post reversal entries | HIGH |
| Rules deploy | `firebase deploy` with previous rules file (keep backup in git) | LOW |

**For M4 (Opening Balance) errors:** Post `STOCK_ADJUSTMENT` reversal entries referencing original `ledgerId`. Never delete posted ledger entries.

**Full rollback:** Restore from `gcloud firestore import` pre-migration backup snapshot. Revert Hosting and rules to previous tag.

---

## 6. Data Integrity Validation Points

| Checkpoint | Method | Pass Criteria |
|:---|:---|:---|
| M1 complete | Query all `users` docs, verify `roleV2` present | 100% of docs have valid `roleV2` |
| M2 complete | Query `locations`, verify count ≥ warehouse count + 3 virtual | All warehouses have corresponding `locations` doc |
| M3 complete | Query `productCosts`, verify count = products with cost | Zero `products` docs with cost field remaining |
| M4 complete | `SUM(inventoryBalances.physicalQty)` == `SUM(stockLedger.qty WHERE txnType=OPENING_BALANCE)` | Variance = 0 |

---

## 7. Expected Downtime

| Phase | Expected Downtime |
|:---|:---|
| M1, M2, M3 | None — additive changes, app functions during migration |
| M4 (Opening Balance) | None — additive; app continues to function (inventory shows 0 until OB posted) |
| Rules deploy | ~1 minute (Firebase propagation) |
| Hosting deploy | ~2-5 minutes |

---

## 8. Status

| Phase | Status |
|:---|:---|
| M1 Role Backfill | PENDING — script to be created in P1 |
| M2 Location Normalization | PENDING — script to be created in P1 |
| M3 Cost Separation | PENDING — script to be created in P1 |
| M4 Opening Balance | PENDING — requires P1 UAT + physical count + Owner approval |
| Rules deploy | PENDING — requires UAT + Owner approval |
| Production backup verified | PENDING — Owner action required |
