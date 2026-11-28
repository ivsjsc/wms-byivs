# SECURITY REVIEW — WMS by IVS

**Date:** 2026-11-28  
**Target Rules:** `DRAFT_firestore.rules` (active `firestore.rules` remains untouched pending Owner promotion approval)

---

## 1. Security Controls Verified

1. **Least-Privilege Null-Document Reads (`BUG-001`):** `resource == null ||` on `allow get` for `stockLedger`, `inventoryBalances`, `stockReservations`, `inventory` allows `txn.get()` on non-existent docs without exposing any existing doc or relaxing `allow list`. **PASSED**.
2. **Notification `userId` Immutability:** Added `(!('userId' in incoming()) || incoming().userId == resource.data.userId)` on `notifications/{notificationId}` `allow update`. **PASSED**.
3. **Strict `is int` & `-0` Protection:** Preserved strict `is int` rules; `normalizeIntDelta()` verified against `-0` and float coercion. **PASSED**.
4. **9-Role RBAC & Tenant Isolation:** Cross-org reads/writes, `AUDITOR` read-only, `STORE_MANAGER` location scoping, `subAccountSecrets` lockdown, and `LOCKED` immutability verified (`p4.rbac.rules.test.js`, `inventory.rules.test.js`, `firestore.rules.test.js`, `rbac-tenant.qa.test.mjs`). **PASSED**.
5. **Android Release Security:** `allowMixedContent: false`, `androidScheme: 'https'`, no `.env.emulator` bundled, keystore & `keystore.properties` gitignored and unexposed. **VERIFIED**.
