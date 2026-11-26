# OPENING_BALANCE_SPEC.md — Opening Balance Specification
**Project:** WMS by IVS (`wms-byivs`)
**Date:** 2026-11-27
**Status:** SPECIFICATION ONLY — No Opening Balance has been imported or posted.

---

## 1. Purpose

This document defines the data requirements, validation rules, approval workflow and import procedure for the initial Opening Balance that will be posted after P1 implementation is accepted in UAT.

The Opening Balance is the foundational inventory state from which all subsequent ledger movements will be computed. It must reflect physically verified, approved quantities.

---

## 2. Prerequisites

Before any Opening Balance can be posted:

1. P1 `stockLedger` and `inventoryBalances` collections must be implemented and pass UAT.
2. Firebase Security Rules for `stockLedger` and `inventoryBalances` must be deployed and tested.
3. Physical inventory count must be completed and approved by Owner.
4. Count must be reconciled against the initial Reebok reference (34,487 pairs) or the actual verified quantity.
5. Import template must be reviewed and approved by Owner.
6. Production backup must be verified.
7. Opening Balance import script must pass dry-run on emulator with zero errors.

---

## 3. Reebok Reference Quantities (Planning Reference Only)

The following are **planning references, not verified physical counts**:

| Category | Reference Pairs |
|:---|:---|
| Women (NU) | 14,942 |
| Kids (KID) | 9,345 |
| Men (NAM) | 5,300 |
| Teens (THIEU_NIEN) | 4,900 |
| **Total Reference** | **34,487** |

**These quantities MUST be physically verified before posting. Do not post these figures as Opening Balance without physical count verification.**

---

## 4. SKU Identification Schema

| Field | Format | Example | Required |
|:---|:---|:---|:---|
| `sku` | `{CATEGORY}-{MODEL}-{COLOR}-{SIZE}-{GRADE}` | `NU-RB012-WHT-38-A` | ✅ |
| `brand` | String | `Reebok` | ✅ |
| `category` | `NU` / `NAM` / `KID` / `THIEU_NIEN` | `NU` | ✅ |
| `modelCode` | String, uppercase | `RB012` | ✅ |
| `color` | Color code, uppercase | `WHT` | ✅ |
| `size` | Numeric string | `38` | ✅ |
| `grade` | `A` / `B` / `DEFECT` | `A` | ✅ |
| `barcode` | GTIN-13 or internal code | `8901396163826` | Optional |
| `unit` | `PAIR` / `BOX` / `CARTON` | `PAIR` | ✅ |
| `unitsPerBox` | Integer | `12` | If unit = CARTON |

---

## 5. Opening Balance Data Fields

Each Opening Balance record (one row per SKU × Location × Grade) must contain:

### 5.1 Product Identification
- `sku` — Unique SKU identifier (required, see §4)
- `brand` — Brand name (required)
- `category` — Merchandise category (required)
- `modelCode` — Model identifier (required)
- `color` — Color code (required)
- `size` — Size designation (required)
- `grade` — Quality grade: `A` (new, full box), `B` (minor defect, missing box), `DEFECT` (not for sale)

### 5.2 Location
- `locationId` — Target location identifier (required)
- `locationType` — `MAIN` / `WHOLESALE` / `RETAIL_LIVE` / `QC` / `DAMAGED` / `STORE` / `IN_TRANSIT`
- `binCode` — Optional bin location within warehouse (e.g., `A-01-R2-S3-B04`)

### 5.3 Quantity
- `physicalQty` — Physically counted pairs (required, integer ≥ 0)
- `availableQty` — Must equal `physicalQty` at Opening Balance (no reservations exist at start)
- `reservedQty` — Must be `0` at Opening Balance
- `inTransitQty` — Must be `0` at Opening Balance unless specifically in-transit at count date

### 5.4 Ownership
- `ownershipType` — `OWNED` / `CONSIGNED` / `DAMAGED` / `ON_HOLD`
- `consigneeId` — Required if `ownershipType = CONSIGNED` (store or partner ID)

### 5.5 Costing
- `unitCost` — Cost per pair in VND (required for OWNED stock; protected field, `OWNER`/`ADMIN`/`ACCOUNTANT` only)
- `totalCost` — `physicalQty × unitCost` (computed, for verification)

### 5.6 Count Metadata
- `countedBy` — UID or name of person who counted (required)
- `countedAt` — Timestamp of physical count (required)
- `verifiedBy` — UID or name of verifying supervisor (required)
- `verifiedAt` — Timestamp of verification (required)
- `approvedBy` — Owner or authorized approver UID (required before posting)
- `approvedAt` — Timestamp of approval (required)
- `effectiveDate` — Business date for the Opening Balance (required)

### 5.7 Source Evidence
- `sourceDocument` — Reference to physical count sheet, PO, or delivery note
- `sourceDocumentUrl` — Optional URL to scanned document
- `notes` — Free text for exceptions or explanations

---

## 6. Import Validation Rules

Before posting, the import script must validate:

| Rule | Check |
|:---|:---|
| All required fields present | No null/empty values for required fields |
| SKU format valid | Matches `{CATEGORY}-{MODEL}-{COLOR}-{SIZE}-{GRADE}` pattern |
| `physicalQty ≥ 0` | Reject negative quantities |
| `availableQty == physicalQty` | Required at Opening Balance |
| `reservedQty == 0` | Required at Opening Balance |
| `locationId` exists | Location document exists in Firestore |
| SKU exists in product catalog | Product document exists or is created in same batch |
| No duplicate `(sku, locationId)` rows | Within the import batch |
| `countedBy`, `verifiedBy`, `approvedBy` present | All required signatures |
| `effectiveDate` is a valid date | Cannot be future-dated beyond today |
| Total pairs per category ≤ reference + 10% | Warning if significantly different from planning reference |

---

## 7. Duplicate Detection

Each Opening Balance entry generates a deterministic `idempotencyKey`:
```
idempotencyKey = "OPENING_BALANCE_" + orgId + "_" + sku + "_" + locationId + "_" + effectiveDate
```

Before posting, the import script checks:
- `idempotencyKeys/{key}` does NOT exist in Firestore (using `runTransaction`)
- If it exists: the entry is a duplicate — skip with warning, do not create a second ledger entry

---

## 8. Stockh Ledger Entry Format

Each approved Opening Balance row creates one `stockLedger` document:

```json
{
  "orgId": "{orgId}",
  "ledgerId": "{auto-generated}",
  "idempotencyKey": "OPENING_BALANCE_{orgId}_{sku}_{locationId}_{effectiveDate}",
  "txnType": "OPENING_BALANCE",
  "sku": "{sku}",
  "qty": "{physicalQty}",
  "fromLocationId": null,
  "toLocationId": "{locationId}",
  "ownershipDelta": 1,
  "unitCost": "{unitCost}",
  "referenceDocType": "OPENING_BALANCE_IMPORT",
  "referenceDocId": "{importBatchId}",
  "reason": "Opening Balance — physical count {effectiveDate}",
  "status": "POSTED",
  "countedBy": "{countedBy}",
  "verifiedBy": "{verifiedBy}",
  "approvedBy": "{approvedBy}",
  "effectiveDate": "{effectiveDate}",
  "createdBy": "{importScriptUid}",
  "createdAt": "{serverTimestamp}"
}
```

Simultaneously creates/updates `inventoryBalances/{sku}__{locationId}`:
```json
{
  "orgId": "{orgId}",
  "sku": "{sku}",
  "locationId": "{locationId}",
  "locationType": "{locationType}",
  "physicalQty": "{physicalQty}",
  "reservedQty": 0,
  "availableQty": "{physicalQty}",
  "inTransitQty": 0,
  "lastLedgerId": "{ledgerId}",
  "locationEnteredAt": "{effectiveDate}",
  "lastMovementAt": "{effectiveDate}",
  "updatedAt": "{serverTimestamp}"
}
```

---

## 9. Approval and Posting Workflow

```
Physical Count
    ↓
Count Sheet Review (Verifier)
    ↓
Import Template Populated
    ↓
Dry-Run Validation (zero errors required)
    ↓
Owner Review and Approval
    ↓
Emulator Test (identical data, verify reconciliation)
    ↓
Production Backup Verified
    ↓
Production Import (approved script, Admin SDK)
    ↓
Post-Import Reconciliation Report
    ↓
Owner Sign-Off
```

---

## 10. Reconciliation

After import, run:
```
SUM(inventoryBalances.physicalQty WHERE orgId = X)
== SUM(stockLedger.qty WHERE orgId = X AND txnType = 'OPENING_BALANCE')
```

Variance must be zero. Any variance halts go-live until resolved.

---

## 11. Rollback / Correction Procedure

If errors are discovered after posting:

1. **Do NOT delete `stockLedger` documents** (append-only, immutable).
2. **Do NOT modify `stockLedger` documents**.
3. Create `STOCK_ADJUSTMENT` or `REVERSAL` entries in `stockLedger` referencing the original `ledgerId` via `reversalOfLedgerId`.
4. Update `inventoryBalances` through the standard `runTransaction` write-path.
5. Document the correction with `reason`, `approvedBy`, and `approvedAt`.

---

## 12. Status

| Item | Status |
|:---|:---|
| Specification complete | ✅ |
| Import template | PENDING — to be created in P6 |
| Physical count | PENDING — Owner action required |
| Emulator dry-run | PENDING — requires P1 completion |
| Production import | NOT STARTED — requires UAT pass + Owner approval |

---

*No Opening Balance has been imported or posted. No production data has been modified.*
