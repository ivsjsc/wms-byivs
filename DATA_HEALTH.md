# DATA_HEALTH.md — Detailed Read-Only Firestore Audit (ADC)
- **Project:** `wms-byivs`
- **Audit Timestamp:** 2026-11-27T03:02:23.784Z
- **Auth Mode:** Application Default Credentials (ADC) — legacy `firebase-service-account.json` NOT used
- **Access Mode:** STRICTLY READ-ONLY (`count()`, `get()`)

## 1. Top-Level Collection Counts
| Collection | Document Count |
| :--- | ---: |
| `userIndex` | 8 |
| `subAccountSecrets` | 1 |
| `organizations` | 7 |

## 2. Matrix: Organization × Collection × Document Count (7 orgs)

| Org ID | Name | Data Flag | `users` | `products` | `warehouses` | `locations` | `stores` | `inventory` | `transactions` | `orders` | `transfers` | `stocktakes` | `suppliers` | `customers` | `invoices` | `auditLogs` | `inventoryBalances` | `stockLedger` | `stockReservations` | `reconciliations` | `arLedger` | `cashReceipts` |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `org-6BFR5tSDAt` | Kho của tôi | EMPTY_SHELL | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `org-fJyMVwzDIO` | IVS Logistics Demo | DEMO_SEED | 1 | 0 | 4 | 0 | 0 | 0 | 11 | 8 | 4 | 2 | 0 | 0 | 0 | 26 | 0 | 0 | 0 | 0 | 0 | 0 |
| `org-lxnjYl2k3d` | wokat roder – Kho | EMPTY_SHELL | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `org-mdfX4lCsfe` | IVS Logistics Demo | DEMO_SEED | 1 | 20 | 4 | 0 | 0 | 15 | 11 | 8 | 4 | 2 | 0 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 0 | 0 |
| `org-qv9v60C65t` | Kho của tôi | EMPTY_SHELL | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `org-uo5F8XxyjC` | Kho của tôi | EMPTY_SHELL | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `org-vLGcTxjfQ2` | IVS Logistics | ⚠️ **HAS_ACTIVITY_REVIEW_REQUIRED** | 3 | 29 | 5 | 0 | 0 | 17 | 16 | 9 | 4 | 2 | 1 | 2 | 1 | 267 | 0 | 0 | 0 | 0 | 0 | 0 |

## 3. Organization Classification (Real Data vs Demo / Empty)
| Org ID | Name | Owner UID | Classification | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `org-6BFR5tSDAt` | Kho của tôi | `6BFR5tSDAtYTq6ovlblMaBWtg612` | EMPTY_SHELL | 0 operational docs (only user stub) |
| `org-fJyMVwzDIO` | IVS Logistics Demo | `fJyMVwzDIONMtPupOwB2kLHjten2` | DEMO_SEED | Named "IVS Logistics Demo" with seed-like counts (0 products, 11 txns, 8 orders) |
| `org-lxnjYl2k3d` | wokat roder – Kho | `lxnjYl2k3dTfWaIC1UG5BtfH4mr2` | EMPTY_SHELL | 0 operational docs (only user stub) |
| `org-mdfX4lCsfe` | IVS Logistics Demo | `mdfX4lCsfeTHaDB4gc3esmsqFUs2` | DEMO_SEED | Named "IVS Logistics Demo" with seed-like counts (20 products, 11 txns, 8 orders) |
| `org-qv9v60C65t` | Kho của tôi | `qv9v60C65thEZF7mbR6XT1DZ9N33` | EMPTY_SHELL | 0 operational docs (only user stub) |
| `org-uo5F8XxyjC` | Kho của tôi | `uo5F8XxyjCNAhiuk0JczKmfmRgv1` | EMPTY_SHELL | 0 operational docs (only user stub) |
| `org-vLGcTxjfQ2` | IVS Logistics | `demo-user-001` | ⚠️ **HAS_ACTIVITY_REVIEW_REQUIRED** | High activity (267 auditLogs, 29 products, 16 txns, 9 orders, 1 invoices; ownerUid=demo-user-001) — Owner MUST verify REAL vs TEST |

## 4. Per-Organization Reconciliation (`ledger ↔ balance`)

| Org ID | P1 `stockLedger` ↔ `inventoryBalances` | Legacy `transactions` ↔ `inventory` | Float / `-0` / Neg |
| :--- | :--- | :--- | :--- |
| `org-6BFR5tSDAt` | N/A (0 ledgers, 0 balances — P1 not yet migrated) | N/A (0 legacy docs) | float/`-0`=0, neg=0 |
| `org-fJyMVwzDIO` | N/A (0 ledgers, 0 balances — P1 not yet migrated) | invDocs=0, txnDocs=11, matchedSKUs=0, **mismatchedSKUs=15** | float/`-0`=0, neg=0 |
| `org-lxnjYl2k3d` | N/A (0 ledgers, 0 balances — P1 not yet migrated) | N/A (0 legacy docs) | float/`-0`=0, neg=0 |
| `org-mdfX4lCsfe` | N/A (0 ledgers, 0 balances — P1 not yet migrated) | invDocs=15, txnDocs=11, matchedSKUs=0, **mismatchedSKUs=17** | float/`-0`=0, neg=0 |
| `org-qv9v60C65t` | N/A (0 ledgers, 0 balances — P1 not yet migrated) | N/A (0 legacy docs) | float/`-0`=0, neg=0 |
| `org-uo5F8XxyjC` | N/A (0 ledgers, 0 balances — P1 not yet migrated) | N/A (0 legacy docs) | float/`-0`=0, neg=0 |
| `org-vLGcTxjfQ2` | N/A (0 ledgers, 0 balances — P1 not yet migrated) | invDocs=17, txnDocs=16, matchedSKUs=1, **mismatchedSKUs=18** | float/`-0`=0, neg=0 |

### Legacy Drift Details (Why P1 Ledger Cutover / Opening Balance Is Required)
- **`org-fJyMVwzDIO` (IVS Logistics Demo):** 15 SKUs differ between legacy `inventory` snapshot and net `transactions` sum (expected in legacy mutable-inventory model where opening seed / direct edits did not emit ledger entries). Samples: DT-001 (inv=0, txnNet=40, diff=-40); DT-002 (inv=0, txnNet=25, diff=-25); TP-001 (inv=0, txnNet=100, diff=-100); TP-002 (inv=0, txnNet=50, diff=-50); MT-002 (inv=0, txnNet=100, diff=-100)
- **`org-mdfX4lCsfe` (IVS Logistics Demo):** 17 SKUs differ between legacy `inventory` snapshot and net `transactions` sum (expected in legacy mutable-inventory model where opening seed / direct edits did not emit ledger entries). Samples: DT-001 (inv=123, txnNet=40, diff=83); DT-002 (inv=85, txnNet=25, diff=60); DT-003 (inv=300, txnNet=180, diff=120); GD-001 (inv=30, txnNet=15, diff=15); MT-001 (inv=80, txnNet=0, diff=80)
- **`org-vLGcTxjfQ2` (IVS Logistics):** 18 SKUs differ between legacy `inventory` snapshot and net `transactions` sum (expected in legacy mutable-inventory model where opening seed / direct edits did not emit ledger entries). Samples: CPU-INT-001 (inv=20, txnNet=21, diff=-1); DT-001 (inv=123, txnNet=41, diff=82); DT-002 (inv=186, txnNet=126, diff=60); DT-003 (inv=300, txnNet=180, diff=120); GD-001 (inv=30, txnNet=15, diff=15)

## 5. Summary & Owner Decision Required (`DATA_BRANCH`)
- **Total organizations scanned:** 7
- **Orgs with activity flagged for Owner review:** `org-vLGcTxjfQ2` (IVS Logistics)
- **Total float / `-0` anomalies across all orgs:** 0
- **P1 collections (`stockLedger`, `inventoryBalances`, `stockReservations`, `reconciliations`, `arLedger`, `cashReceipts`):** All `0` docs on production `wms-byivs` (clean slate for P1–P3 cutover).
- **DATA_BRANCH Status:** `UNKNOWN` — awaiting Owner confirmation (`REAL` vs `TEST`) based on the matrix and reconciliation table above.
