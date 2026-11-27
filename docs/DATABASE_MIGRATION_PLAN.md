# DATABASE_MIGRATION_PLAN.md — Migration & Rollback Plan (P0)

**Safety Rule:** All development and UAT run exclusively on **Firebase Emulator** and sandbox tenant `UAT-REEBOK-SANDBOX`. Production migrations are scripted, dry-run verified on emulator, and executed ONLY by Owner after backup.

---

## 1. Pre-Migration Backup (Owner Action)
1. Export production Firestore using `gcloud firestore export gs://<backup-bucket>/pre-v2-<date>` (or `scripts/backup-firestore.ps1` to be provided in P4).
2. Enable Point-in-Time Recovery (PITR) on production Firestore if not already enabled.
3. Verify `firebase-service-account.json` and `firebase-users.json` are removed from git tracking and rotated by Owner.

---

## 2. Migration Steps (Idempotent, Non-Destructive)
1. **Phase M1 — Role & User Claim Backfill:**
   - Map legacy roles in `organizations/{orgId}/users/{uid}` and `subAccounts`:
     - `owner` → `OWNER`, `admin` → `ADMIN`, `thukho` → `WAREHOUSE_MANAGER`, `ketoankho` → `ACCOUNTANT`, `nhanviensale` → `SALES_STAFF`, `khach3pl` → `STORE_MANAGER`.
   - Keep legacy role alias support in `firestore.rules` during transition window.
2. **Phase M2 — Location & Product Normalization:**
   - Create `locations/{whCode}` from existing `warehouses/{id}`, plus system virtual locations (`IN_TRANSIT`, `QC`, `DAMAGED`).
   - Split `products/{sku}.cost` into `productCosts/{sku}` so cost data is isolated from non-privileged roles.
3. **Phase M3 — Opening Ledger & 4-Bucket Balance Initialization:**
   - For each existing `inventory` doc (`qty > 0`), generate an `OPENING_BALANCE` entry in `stockLedger` (with deterministic `idempotencyKey = "MIGRATE_OPEN_" + docId`) and write `inventoryBalances/{sku}__{locationId}` with `physicalQty = qty`, `availableQty = qty`, `reservedQty = 0`, `inTransitQty = 0`.
   - Compute initial `aggregates/inventory_summary`.
4. **Phase M4 — Verification:**
   - Run reconciliation script comparing `SUM(old inventory.qty)` vs `SUM(inventoryBalances.physicalQty)` vs `SUM(stockLedger net)`. Must match `0` variance.

---

## 3. Rollback Plan
- Existing `inventory` and `transactions` collections are **NOT deleted** during M1–M4; new collections (`inventoryBalances`, `stockLedger`, `productCosts`, `aggregates`) are additive.
- **If rollback is required:**
  1. Revert `firestore.rules` and Hosting deploy to previous release tag.
  2. Delete additive collections (`stockLedger`, `inventoryBalances`, `aggregates`, `idempotencyKeys`) on the target tenant or restore from pre-migration `gcloud firestore import` snapshot.
