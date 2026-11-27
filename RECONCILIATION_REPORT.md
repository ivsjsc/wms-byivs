# RECONCILIATION_REPORT.md — Pre-Cutover Ledger ↔ Balance Reconciliation

**Date:** 2026-11-27  
**Project:** `wms-byivs`  
**Audit Tool:** `scripts/dataHealthReport.mjs` (Read-Only ADC)

---

## 1. P1 Ledger ↔ Balance Reconciliation (`stockLedger` ↔ `inventoryBalances`)

| Org ID | `stockLedger` Docs | `inventoryBalances` Docs | Physical Qty Mismatches | Float / `-0` / Negative | Status |
|:---|---:|---:|---:|---:|:---|
| `org-vLGcTxjfQ2` | 0 | 0 | 0 | 0 | **CLEAN (0/0)** |
| `org-mdfX4lCsfe` | 0 | 0 | 0 | 0 | **CLEAN (0/0)** |
| `org-fJyMVwzDIO` | 0 | 0 | 0 | 0 | **CLEAN (0/0)** |
| `org-6BFR5tSDAt` | 0 | 0 | 0 | 0 | **CLEAN (0/0)** |
| `org-lxnjYl2k3d` | 0 | 0 | 0 | 0 | **CLEAN (0/0)** |
| `org-qv9v60C65t` | 0 | 0 | 0 | 0 | **CLEAN (0/0)** |
| `org-uo5F8XxyjC` | 0 | 0 | 0 | 0 | **CLEAN (0/0)** |

---

## 2. Legacy `transactions` ↔ `inventory` Drift Analysis

| Org ID | `inventory` Docs | `transactions` Docs | Matched SKUs | Mismatched SKUs | Sample Discrepancies |
|:---|---:|---:|---:|---:|:---|
| `org-vLGcTxjfQ2` | 17 | 16 | 1 | **18** | `CPU-INT-001` (`inv=20`, `txnNet=21`); `DT-001` (`inv=123`, `txnNet=41`); `DT-002` (`inv=186`, `txnNet=126`) |
| `org-mdfX4lCsfe` | 15 | 11 | 0 | **17** | `DT-001` (`inv=123`, `txnNet=40`); `DT-002` (`inv=85`, `txnNet=25`); `DT-003` (`inv=300`, `txnNet=180`) |
| `org-fJyMVwzDIO` | 0 | 11 | 0 | **15** | `DT-001` (`inv=0`, `txnNet=40`); `TP-001` (`inv=0`, `txnNet=100`); `MT-002` (`inv=0`, `txnNet=100`) |

**Root Cause:** Legacy mutable inventory updates (`Math.max(0, existing - qty)` clamping and seed scripts writing `inventory` without emitting `transactions`).  
**Disposition:** Under Owner decision `DATA_BRANCH = TEST`, legacy drift is NOT imported into P1; P1 `stockLedger` ↔ `inventoryBalances` starts 100% reconciled at `0/0` and enforces bidirectional `getAfter()` coupling in `DRAFT_firestore.rules`.
