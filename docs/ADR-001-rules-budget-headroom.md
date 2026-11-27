# ADR-001: Firestore Rules Access-Call Budget Headroom vs. Custom Claims for Role Checks

- **Date:** 2026-11-27
- **Status:** Accepted
- **Scope:** `DRAFT_firestore.rules`, `src/lib/stockService.ts`

## Context
Firestore Security Rules impose a hard ceiling of **20 document access calls (`get`, `getAfter`, `exists`, `existsAfter`) per multi-document transaction / write batch**. Every coupled stock movement transaction in WMS by IVS writes `stockLedger`, `idempotencyKeys`, `inventoryBalances`, and optionally `stockReservations`, and Rules verify bidirectional coupling plus org membership & RBAC.

Two options were evaluated to ensure safe production headroom below 20 calls:
1. **Option A — Move role checks to Firebase Auth Custom Claims (`request.auth.token.role`):** Saves 1–2 `get()` calls (`users/{uid}` + `organizations/{orgId}` fallback) per transaction.
2. **Option B — Keep authoritative `users/{uid}` lookup in Rules + lower transaction chunk cap to `MAX_MOVEMENTS_PER_TXN = 4` and `MAX_RULES_ACCESS_CALLS = 18`:** Uses `estimateRulesAccessCalls()` (which counts every `get`/`getAfter`/`exists` including role/member lookup, product ref, location/warehouse/store lookup, ledger/idempotency/balance/reversal/reservation calls) and splits larger batches automatically via `postChunkedStockMovements()`.

## Decision
**Choose Option B** (keep authoritative `users/{uid}` membership lookup in Rules; enforce hard client/service budget ceiling at **`MAX_RULES_ACCESS_CALLS = 18`** and **`MAX_MOVEMENTS_PER_TXN = 4`**).

## Rationale
1. **Immediate Revocation & Security Invariant:** Firebase Auth ID tokens (and their custom claims) are cached for up to **60 minutes** on the client. Relying on custom claims for inventory write authorization allows a demoted, reassigned, or revoked staff member to continue mutating stock until token refresh. Querying `organizations/{orgId}/users/{uid}` guarantees immediate revocation on the very next request (verified by `tests/inventory.rules.test.js` and `tests/p4.rbac.rules.test.js`).
2. **Multi-Org Membership Support:** A single user can belong to multiple organizations with different roles (`userIndex/{uid}.orgs`). Per-org membership documents (`organizations/{orgId}/users/{uid}`) naturally represent per-org role, `warehouseAccess`, and `storeIds` without hitting the 1,000-byte custom claim size limit.
3. **Guaranteed Production Headroom (≤ 18 / 20):** With `MAX_RULES_ACCESS_CALLS = 18` and `MAX_MOVEMENTS_PER_TXN = 4`, every atomic transaction preserves at least **2 calls of hard headroom** below Firestore's 20-call ceiling, and `estimateRulesAccessCalls()` conservatively includes base role/member lookups (`+2`), per-SKU `validProductRef` (`+1/SKU`), and per-non-virtual-location `balanceLocationType` (`+2/loc`). Multi-SKU operations (e.g., consignment dispatch, weekly reconciliation lock, multi-line order ship) seamlessly split into idempotent chunks via `postChunkedStockMovements()`.

## Consequences
- Slightly smaller per-transaction movement batch size (≤ 4 groups vs. 5), mitigated transparently by `postChunkedStockMovements()` with deterministic idempotency keys per SKU/reference.
- Must still be validated on real Staging Firestore in D2 (since Emulator and Production Rules evaluation caching can have minor edge-case differences).
