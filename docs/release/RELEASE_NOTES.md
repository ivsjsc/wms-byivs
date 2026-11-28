# RELEASE NOTES — WMS by IVS v1.0.2 (Android `versionCode 3` & Web)

**Release Date:** 2026-11-28

---

## Highlights

- **Inventory & Warehouse Access (`BUG-001`):** Fixed Firestore Security Rules so `WAREHOUSE_STAFF` and `STORE_MANAGER` can receive or transfer a SKU into an assigned warehouse or store even when no prior balance record exists for that SKU.
- **Dual-Control Weekly Reconciliation (`BUG-002`):** Enforced true two-user approval on `/doi-soat-tuan` — the signed-in approver executes the lock, creator identity (`createdBy`) is preserved, and self-approval is blocked.
- **Duplicate Reconciliation & Atomic Order AR (`BUG-004`):** Prevented duplicate active/locked reconciliations for the same store and period; order completion and AR ledger posting now commit atomically.
- **Cash Receipt Overpayment Guard (`BUG-005`):** Blocked cash receipts that exceed an order's remaining receivable or target `CANCELLED` orders.
- **Vietnamese Unicode Onboarding (`BUG-003`):** Cloud Function `createUserProfile` now accepts Vietnamese diacritics and spaces in `displayName` and `organization` (plus special-character password support in sub-account functions).
