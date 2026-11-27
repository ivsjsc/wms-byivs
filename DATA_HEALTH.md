# DATA_HEALTH.md — Read-Only Firestore Audit (ADC)
- **Project:** `wms-byivs`
- **Audit Timestamp:** 2026-11-27T02:47:15.408Z
- **Auth Mode:** Application Default Credentials (ADC) — legacy `firebase-service-account.json` NOT used
- **Access Mode:** STRICTLY READ-ONLY (`count()`, `get()`)

## 1. Top-Level Collection Counts
| Collection | Document Count |
| :--- | ---: |
| `userIndex` | 8 |
| `subAccountSecrets` | 1 |
| `organizations` | 7 |

## 2. Organizations (7 total)

### Org: `org-6BFR5tSDAt` (Kho của tôi)
- **ownerUid:** `6BFR5tSDAtYTq6ovlblMaBWtg612`

| Subcollection | Count |
| :--- | ---: |
| `users` | 1 |

### Org: `org-fJyMVwzDIO` (IVS Logistics Demo)
- **ownerUid:** `fJyMVwzDIONMtPupOwB2kLHjten2`

| Subcollection | Count |
| :--- | ---: |
| `users` | 1 |
| `auditLogs` | 26 |
| `warehouses` | 4 |
| `transactions` | 11 |
| `orders` | 8 |
| `transfers` | 4 |
| `stocktakes` | 2 |

### Org: `org-lxnjYl2k3d` (wokat roder – Kho)
- **ownerUid:** `lxnjYl2k3dTfWaIC1UG5BtfH4mr2`

| Subcollection | Count |
| :--- | ---: |
| `users` | 1 |

### Org: `org-mdfX4lCsfe` (IVS Logistics Demo)
- **ownerUid:** `mdfX4lCsfeTHaDB4gc3esmsqFUs2`

| Subcollection | Count |
| :--- | ---: |
| `users` | 1 |
| `auditLogs` | 13 |
| `products` | 20 |
| `warehouses` | 4 |
| `inventory` | 15 |
| `transactions` | 11 |
| `orders` | 8 |
| `transfers` | 4 |
| `stocktakes` | 2 |

- **Legacy `inventory` Scan:** docs=15, negative=0, float/`-0` anomalies=0

### Org: `org-qv9v60C65t` (Kho của tôi)
- **ownerUid:** `qv9v60C65thEZF7mbR6XT1DZ9N33`

| Subcollection | Count |
| :--- | ---: |
| `users` | 1 |

### Org: `org-uo5F8XxyjC` (Kho của tôi)
- **ownerUid:** `uo5F8XxyjCNAhiuk0JczKmfmRgv1`

| Subcollection | Count |
| :--- | ---: |
| `users` | 1 |

### Org: `org-vLGcTxjfQ2` (IVS Logistics)
- **ownerUid:** `demo-user-001`

| Subcollection | Count |
| :--- | ---: |
| `users` | 3 |
| `userProfiles` | 3 |
| `subAccounts` | 2 |
| `auditLogs` | 267 |
| `products` | 29 |
| `warehouses` | 5 |
| `inventory` | 17 |
| `transactions` | 16 |
| `orders` | 9 |
| `transfers` | 4 |
| `stocktakes` | 2 |
| `suppliers` | 1 |
| `customers` | 2 |
| `carriers` | 1 |
| `invoices` | 1 |

- **Legacy `inventory` Scan:** docs=17, negative=0, float/`-0` anomalies=0

## 3. Summary & Owner Decision Required
- **Total float / `-0` anomalies across all orgs:** 0
- **DATA_BRANCH Status:** `UNKNOWN` — awaiting Owner confirmation (`REAL` vs `TEST`) before any migration or production deploy.
