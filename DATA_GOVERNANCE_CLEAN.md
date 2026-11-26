# DATA_GOVERNANCE_CLEAN.md — CLEAN Data Migration Policy
**Project:** WMS by IVS (`wms-byivs`)
**Date:** 2026-11-27
**Strategy:** CLEAN — Approved by Owner

---

## 1. CLEAN Strategy Definition

The CLEAN strategy means:

- Existing demo/seed inventory balances are **NOT** trusted as the new Opening Balance.
- Existing production data is **NOT deleted**.
- Existing authentication identities are **preserved** during this phase.
- Existing organization and membership records are **preserved**.
- Future Opening Balance must come from verified physical counts and approved business records.
- Opening Balance must be recorded through an approved ledger initialization process only after P1 has been implemented and accepted.

**CLEAN does not mean wipe. CLEAN means start the new ledger from zero with verified counts.**

---

## 2. Organization Classification — VERIFIED (from DATA_HEALTH.md audit, 2026-11-26)

7 organizations found in production Firestore:

| Org ID | Name | Owner UID | Classification | Status |
|:---|:---|:---|:---|:---|
| `org-6BFR5tSDAt` | Kho của tôi | `6BFR5tSDAtYTq6ovlblMaBWtg612` | Empty org (1 user, no transactions) | PRESERVED |
| `org-fJyMVwzDIO` | IVS Logistics Demo | `fJyMVwzDIONMtPupOwB2kLHjten2` | Demo org with transactions | PRESERVED |
| `org-lxnjYl2k3d` | wokat roder – Kho | `lxnjYl2k3dTfWaIC1UG5BtfH4mr2` | Empty org (1 user, no transactions) | PRESERVED |
| `org-mdfX4lCsfe` | IVS Logistics Demo | `mdfX4lCsfeTHaDB4gc3esmsqFUs2` | Demo/seeded org with 20 products, 15 inventory docs | PRESERVED |
| `org-qv9v60C65t` | Kho của tôi | `qv9v60C65thEZF7mbR6XT1DZ9N33` | Empty org (1 user) | PRESERVED |
| `org-uo5F8XxyjC` | Kho của tôi | `uo5F8XxyjCNAhiuk0JczKmfmRgv1` | Empty org (1 user) | PRESERVED |
| `org-vLGcTxjfQ2` | IVS Logistics | `demo-user-001` | Seeded demo org — most populated | PRESERVED |

**Four empty organizations:** `org-6BFR5tSDAt`, `org-lxnjYl2k3d`, `org-qv9v60C65t`, `org-uo5F8XxyjC`
**Two demo organizations:** `org-fJyMVwzDIO`, `org-mdfX4lCsfe`
**One seeded organization:** `org-vLGcTxjfQ2` (IVS Logistics — most populated, `ownerUid: demo-user-001`)

---

## 3. Data Classification

### 3.1 Identity and Authentication

| Collection | Purpose | Record Count | Reliability | Decision |
|:---|:---|:---|:---|:---|
| Firebase Auth (server) | Authentication identities | ~8 (from userIndex) | VERIFIED | PRESERVED — not modified |
| `userIndex/{uid}` | UID → org mapping | 8 | VERIFIED | PRESERVED |
| `subAccountSecrets/{id}` | Sub-account password hashes | 1 | VERIFIED | PRESERVED |

### 3.2 Organization and Membership

| Collection | Purpose | Record Count | Reliability | Decision |
|:---|:---|:---|:---|:---|
| `organizations/{orgId}` | Org metadata | 7 | VERIFIED | PRESERVED |
| `organizations/{orgId}/users/{uid}` | Org membership + role | 7+ | VERIFIED | PRESERVED |
| `organizations/{orgId}/userProfiles/{uid}` | Extended profile | 3 (org-vLGcTxjfQ2 only) | VERIFIED | PRESERVED |
| `organizations/{orgId}/subAccounts/{username}` | Sub-account credentials | 2 (org-vLGcTxjfQ2) | VERIFIED | PRESERVED |

### 3.3 Product Catalog

| Collection | Purpose | Record Count | Reliability | Decision |
|:---|:---|:---|:---|:---|
| `org-mdfX4lCsfe/products` | Demo products | 20 | DEMO DATA — not verified | PRESERVED but excluded from Opening Balance |
| `org-vLGcTxjfQ2/products` | Seeded products | 29 | DEMO DATA — not verified | PRESERVED but excluded from Opening Balance |

**Migration Decision:** Product catalog will be re-verified and normalized to the new SKU schema (`{CATEGORY}-{MODEL}-{COLOR}-{SIZE}-{GRADE}`) as part of P1. Demo product records are preserved for reference.

### 3.4 Inventory

| Collection | Purpose | Record Count | Reliability | Decision |
|:---|:---|:---|:---|:---|
| `org-mdfX4lCsfe/inventory` | Demo inventory | 15 docs, 2,468 total units | UNRELIABLE — 100% variance vs ledger | EXCLUDED from Opening Balance |
| `org-vLGcTxjfQ2/inventory` | Seeded inventory | 17 docs, 2,639 total units | UNRELIABLE — 18/19 SKUs have variance | EXCLUDED from Opening Balance |
| `org-fJyMVwzDIO/inventory` | Demo inventory | 0 docs | UNRELIABLE — 100% variance vs ledger | EXCLUDED |

**All existing `inventory` documents are excluded from the new Opening Balance.**

### 3.5 Stock Ledger

| Collection | Purpose | Record Count | Reliability | Decision |
|:---|:---|:---|:---|:---|
| `org-fJyMVwzDIO/transactions` | Demo ledger | 11 (IN:6, OUT:5) | DEMO DATA | PRESERVED for audit history, not trusted |
| `org-mdfX4lCsfe/transactions` | Demo ledger | 11 (IN:6, OUT:5) | DEMO DATA | PRESERVED for audit history, not trusted |
| `org-vLGcTxjfQ2/transactions` | Seeded ledger | 16 (IN:10, OUT:6) | DEMO DATA | PRESERVED for audit history, not trusted |

**Migration Decision:** Existing `transactions` are preserved as historical audit records. The new `stockLedger` collection will be created fresh for P1. Opening Balance entries will be posted as `OPENING_BALANCE` txnType after physical verification.

### 3.6 Transactions / Orders / Transfers

| Collection | Count | Decision |
|:---|:---|:---|
| `orders` (all orgs) | 8+8+9 = 25 | PRESERVED — demo/historical, not migrated to new schema |
| `transfers` (all orgs) | 4+4+4 = 12 | PRESERVED — demo/historical |
| `stocktakes` (all orgs) | 2+2+2 = 6 | PRESERVED — demo/historical |

### 3.7 Other Operational Data

| Collection | Org | Count | Decision |
|:---|:---|:---|:---|
| `auditLogs` | org-fJyMVwzDIO | 26 | PRESERVED |
| `auditLogs` | org-mdfX4lCsfe | 13 | PRESERVED |
| `auditLogs` | org-vLGcTxjfQ2 | 267 | PRESERVED |
| `warehouses` | org-fJyMVwzDIO | 4 | PRESERVED — to be normalized to `locations` |
| `warehouses` | org-mdfX4lCsfe | 4 | PRESERVED |
| `warehouses` | org-vLGcTxjfQ2 | 5 | PRESERVED |
| `suppliers` | org-vLGcTxjfQ2 | 1 | PRESERVED |
| `customers` | org-vLGcTxjfQ2 | 2 | PRESERVED |
| `carriers` | org-vLGcTxjfQ2 | 1 | PRESERVED |
| `invoices` | org-vLGcTxjfQ2 | 1 | PRESERVED |

---

## 4. Ledger ↔ Inventory Reconciliation Status

All 3 active organizations show 100% variance between `inventory.qty` and ledger net `(IN - OUT)`:

| Org | SKUs with Variance | Total Inventory Units | Ledger Net |
|:---|:---|:---|:---|
| `org-fJyMVwzDIO` | 15/15 (100%) | 0 | Varies per SKU |
| `org-mdfX4lCsfe` | 17/17 (100%) | 2,468 | Does not match |
| `org-vLGcTxjfQ2` | 18/19 (95%) | 2,639 | Does not match |

**Conclusion:** Existing inventory and transaction data are fundamentally inconsistent. This confirms that the CLEAN strategy (excluding all existing inventory as Opening Balance) is correct.

---

## 5. CLEAN Migration Decision Table

| Data Category | Action | Rationale |
|:---|:---|:---|
| Firebase Auth identities | PRESERVE | Required for existing user access |
| `userIndex` | PRESERVE | Required for sub-account login |
| `subAccountSecrets` | PRESERVE | Required for sub-account authentication |
| `organizations` | PRESERVE | Required for tenant access |
| `organizations/users` | PRESERVE | Required for RBAC |
| `organizations/subAccounts` | PRESERVE | Required for sub-account access |
| `organizations/products` | PRESERVE (with normalization in P1) | Reference data |
| `organizations/warehouses` | PRESERVE (normalize to `locations` in P1) | Physical infrastructure reference |
| `organizations/inventory` | PRESERVE for history; **excluded from Opening Balance** | Unreliable data |
| `organizations/transactions` | PRESERVE for history; **not trusted** | Demo/seed data |
| `organizations/orders` | PRESERVE for history | Demo records |
| `organizations/auditLogs` | PRESERVE — immutable audit trail | Audit requirement |
| New `stockLedger` | CREATE FRESH in P1 | Append-only authoritative ledger |
| New `inventoryBalances` | CREATE FRESH at Opening Balance | 4-bucket verified balances |
| New `aggregates` | CREATE FRESH | Computed counters |

---

## 6. Outstanding Risks

| Risk | Severity | Status |
|:---|:---|:---|
| `org-vLGcTxjfQ2` has `ownerUid: demo-user-001` — a synthetic non-Firebase UID | MEDIUM | OWNER_DECISION_REQUIRED: Is this a real org? Should it be preserved or archived? |
| Inventory/ledger inconsistency means no reliable count baseline exists | HIGH | Mitigated by CLEAN strategy — physical count required |
| Sub-account password hashes in `subAccountSecrets` — rotated if service account compromised | MEDIUM | Monitor — no action if SA key was placeholder |
| Demo organizations will clutter the production environment | LOW | OWNER_DECISION_REQUIRED: Archive or leave as-is? |

---

*No production data was modified. No production writes occurred.*
