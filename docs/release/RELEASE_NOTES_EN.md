# RELEASE NOTES — WMS by IVS v1.0.2 (Internal Testing)

**Version:** `1.0.2` (`versionCode 3`)  
**Release Date:** 2026-11-28

## What's New & Fixed

- **First-Time Stock Balance Access (`BUG-001`):** Fixed Security Rules so `WAREHOUSE_STAFF` and `STORE_MANAGER` can receive or transfer a SKU into an assigned location even when no prior balance exists *(effective upon Production Rules promotion)*.
- **Dual-Control Weekly Reconciliation (`BUG-002`):** Enforced true two-user approval where the signed-in approver locks the period, preserving `createdBy` and blocking self-approval.
- **Duplicate Period & Atomic Order AR (`BUG-004`):** Blocked duplicate active/locked reconciliations for the same store and period; order completion and AR posting now commit atomically.
- **Cash Receipt Overpayment Guard (`BUG-005`):** Rejected receipts exceeding remaining order balance or targeting `CANCELLED` orders.
- **Vietnamese Unicode Support (`BUG-003`):** `createUserProfile` now supports Vietnamese diacritics and spaces in display and organization names.
