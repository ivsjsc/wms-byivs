# DATA_CLASSIFICATION.md — Organization & Collection Classification (`wms-byivs`)

**Date:** 2026-11-27  
**Project:** `wms-byivs` (Project Number: `514946563927`)  
**Billing Plan:** `SPARK`  
**Owner Decision (`DATA_BRANCH`):** **`TEST`** (Non-production / legacy test & demo data; P1–P3 starts clean)  
**Source Audit:** `DATA_HEALTH.md` (Read-Only ADC scan at `2026-11-27T03:02:23.784Z`)

---

## 1. Organization Classification Matrix (7 Organizations)

| Org ID | Display Name | Owner UID | Legacy Docs (`products`/`inv`/`txn`/`orders`/`audit`) | P1 Docs (`stockLedger`/`inventoryBalances`) | Classification | Approved Disposition |
|:---|:---|:---|:---|:---|:---|:---|
| `org-vLGcTxjfQ2` | IVS Logistics | `demo-user-001` | 29 / 17 / 16 / 9 / 267 (+1 supplier, 2 customers, 1 invoice) | `0 / 0` | **LEGACY_TEST_DATA** *(Owner confirmed `DATA_BRANCH = TEST`)* | **KEEP READ-ONLY / ARCHIVE** — Do NOT migrate dirty legacy `inventory` into P1 `stockLedger`. New P1–P3 operations start clean. |
| `org-mdfX4lCsfe` | IVS Logistics Demo | `mdfX4lCsfeTHaDB4gc3esmsqFUs2` | 20 / 15 / 11 / 8 / 13 | `0 / 0` | **DEMO_SEED** | **KEEP READ-ONLY / NON-PROD** — Seeded demo org; no P1 migration. |
| `org-fJyMVwzDIO` | IVS Logistics Demo | `fJyMVwzDIONMtPupOwB2kLHjten2` | 0 / 0 / 11 / 8 / 26 | `0 / 0` | **DEMO_SEED** | **KEEP READ-ONLY / NON-PROD** — Seeded demo org; no P1 migration. |
| `org-6BFR5tSDAt` | Kho của tôi | `6BFR5tSDAtYTq6ovlblMaBWtg612` | `0 / 0 / 0 / 0 / 0` | `0 / 0` | **EMPTY_SHELL** | **CLEAN** — Auto-bootstrapped user shell; ready for clean P1 use if owner signs in. |
| `org-lxnjYl2k3d` | wokat roder – Kho | `lxnjYl2k3dTfWaIC1UG5BtfH4mr2` | `0 / 0 / 0 / 0 / 0` | `0 / 0` | **EMPTY_SHELL** | **CLEAN** — Auto-bootstrapped user shell. |
| `org-qv9v60C65t` | Kho của tôi | `qv9v60C65thEZF7mbR6XT1DZ9N33` | `0 / 0 / 0 / 0 / 0` | `0 / 0` | **EMPTY_SHELL** | **CLEAN** — Auto-bootstrapped user shell. |
| `org-uo5F8XxyjC` | Kho của tôi | `uo5F8XxyjCNAhiuk0JczKmfmRgv1` | `0 / 0 / 0 / 0 / 0` | `0 / 0` | **EMPTY_SHELL** | **CLEAN** — Auto-bootstrapped user shell. |

---

## 2. Top-Level Collections

| Collection | Count | Classification | Notes |
|:---|---:|:---|:---|
| `userIndex` | 8 | Auth/Org Routing Index | Maps `uid -> orgs[]`. Preserved. |
| `subAccountSecrets` | 1 | Legacy Server-Side Secret | Locked `allow read, write: if false;` under `DRAFT_firestore.rules`. Unused on Spark Plan. |
| `organizations` | 7 | Tenant Roots | 4 empty shells + 3 legacy test/demo orgs. |

---

## 3. Rules Isolation Under `DRAFT_firestore.rules`
- Legacy `organizations/{orgId}/inventory` is locked to **read-only** (`allow create, update, delete: if false`).
- Legacy `organizations/{orgId}/aggregates` is locked to **read-only** (`allow create, update, delete: if false`).
- Legacy `organizations/{orgId}/transactions` forbids deletes (`allow delete: if false`) and blocks updates on `POSTED`/`LOCKED` documents.
- All P1–P3 inventory mutations flow exclusively through `stockLedger` + `inventoryBalances` + `idempotencyKeys` + `stockReservations`.
