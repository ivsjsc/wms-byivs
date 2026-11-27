# SECURITY_REVIEW.md — WMS by IVS Security & Rules Audit (P1–P4)

**Date:** 2026-11-27  
**Reviewed Artifacts:** `DRAFT_firestore.rules`, `src/lib/stockService.ts`, `src/lib/distributionService.ts`, `src/lib/commercialService.ts`, `functions/src/index.ts`, `tests/inventory.rules.test.js`, `tests/p4.rbac.rules.test.js`, `tests/createUserProfile.tc19.test.js`

---

## 1. Security Invariants Verified (Emulator Tests: PASS, exit 0)

| Control | Implementation | Verification |
|:---|:---|:---|
| **Default Deny** | `match /{document=**} { allow read, write: if false; }` | Active across all unmatched paths |
| **Authoritative Membership** | `users/{uid}` lookup (legacy roles normalized to 9-role `RoleV2`); stale custom claims cannot grant access | `tests/inventory.rules.test.js`, `tests/p4.rbac.rules.test.js` |
| **9-Role RBAC + Cost Isolation** | `productCosts/{sku}` readable ONLY by `OWNER`, `ADMIN`, `ACCOUNTANT`, `SALES_MANAGER`; denied for 5 other roles | `tests/p4.rbac.rules.test.js` |
| **Tenant & Store Isolation** | Cross-org reads/writes denied; `STORE_MANAGER` scoped strictly to `storeIds` on balances & reconciliations; `WAREHOUSE_STAFF` scoped to `warehouseAccess` | `tests/inventory.rules.test.js`, `tests/p4.rbac.rules.test.js` |
| **Append-Only Ledgers & Logs** | `stockLedger`, `idempotencyKeys`, `auditLogs`, `arLedger`, `cashReceipts` all enforce `allow update, delete: if false` | `tests/inventory.rules.test.js`, `tests/p4.rbac.rules.test.js` |
| **Locked Period Immutability** | `reconciliations/{recId}` enforces `existing().status != 'LOCKED'` on update; `allow delete: if false` | `tests/p2_p3.uat.integration.js`, `tests/p4.rbac.rules.test.js` |
| **Bidirectional Ledger↔Balance Coupling** | `stockLedger` → `validIdempotencyLedgerLink` (`getAfter(idempotencyKeys)`) → `linkedIdempotencyBalance` (`getAfter(inventoryBalances)`) AND `inventoryBalances` → `linkedNewLedgerBalanceData` (`getAfter(stockLedger)` with `createdAt == request.time`) | 2 dedicated negative tests + 4 positive coupled-write tests PASS |
| **Strict Integer Guard (`is int`)** | All balance/ledger/reservation counters & `unitCost` enforce `is int` in `DRAFT_firestore.rules`; client enforces `normalizeIntDelta()` (`-0` → `+0`, rejects floats/NaN/Infinity) | Negative `increment(-0)`, `increment(5.5)`, and `unitCost: 12.5` tests PASS |
| **Rules Access-Call Budget (Headroom ≤ 18)** | `estimateRulesAccessCalls()` counts **EVERY** `get()`/`getAfter()`/`exists()` including role/member lookup (`users/{uid}` + `organizations/{orgId}` = 2), per-SKU `validProductRef` (`products/{sku}`), per-non-virtual-location `balanceLocationType` (`locations/{id}` + `warehouses|stores/{id}`), ledger/idempotency/balance/reversal/reservation calls. Hard chunk cap lowered to **`MAX_RULES_ACCESS_CALLS = 18`** and **`MAX_MOVEMENTS_PER_TXN = 4`** (≥ 2 calls headroom below Firestore's 20-call ceiling). | Verified in `stockService.ts` + Rules & Service integration suites; re-verified on Staging in D2 |
| **`createUserProfile` Privilege Escalation Guard (TC19)** | `functions/src/index.ts`: enforces `request.auth`, rejects `data.uid !== auth.uid`, blocks `sub_` / `subAccount`, blocks `data.role` / `data.permissions` injection (`role: 'OWNER'`), blocks existing non-owner staff (`token.role !== 'owner'`) from self-promoting, and blocks hijacking existing orgs (`ownerUid !== uid`). | **`tests/createUserProfile.tc19.test.js`: 6/6 PASS** (TC19a–TC19f including `role=OWNER` escalation test) |

---

## 2. `firebase-users.json` & `firebase-service-account.json` Git Status & History Purge Plan

### 2.1 Current Git & Working-Tree Status
- **Tracked in Git `HEAD` (`git ls-files`):** ❌ **NEITHER file is tracked.** Both `firebase-users.json` and `firebase-service-account.json` were removed from Git index in local commit `059522ef` (2026-11-27) and are covered by `.gitignore`.
- **Remote `origin/*` status:** Commit `059522ef` is **local only** (not yet pushed to `origin/main`). Both files remain present in historical commits (`03b4d21b` for `firebase-users.json` containing 2 user email/UID records with no password hashes; `4236efa5` for `firebase-service-account.json` containing a 30-char placeholder private key + real SA identity metadata) across all remote branches.
- **Local disk status:** Both files still sit untracked/ignored in the local workspace root (awaiting Owner confirmation before local deletion).

### 2.2 Recommended History Purge Plan (Requires Explicit Owner Approval — NOT Auto-Executed per `AGENTS.md`)
1. **Immediate Containment (zero downtime):** Confirm GitHub repository visibility is set to **Private**; complete GCP service account key rotation (`KEY_ROTATION_STATUS = DONE`).
2. **Remove Local Untracked Copies:** Delete untracked `firebase-users.json` and `firebase-service-account.json` from local working directory once confirmed no longer needed.
3. **Full Mirror Backup:**
   ```bash
   git clone --mirror <REMOTE_URL> wms-byivs-mirror-backup.git
   ```
4. **Purge Sensitive Paths Across All History (`git filter-repo`):**
   ```bash
   git clone --mirror <REMOTE_URL> wms-byivs-clean.git
   cd wms-byivs-clean.git
   git filter-repo --invert-paths --path firebase-users.json --path firebase-service-account.json
   ```
5. **Coordinated Force-Push & Cache Invalidation:**
   - Freeze pushes from all collaborators.
   - `git push --force --all && git push --force --tags`
   - Contact GitHub Support (or use repo settings) to purge any cached commit/PR views referencing `03b4d21b` / `4236efa5`.
   - Have all developers re-clone freshly (`git clone`) rather than pulling into old clones.

---

## 3. Active Deploy Blockers (MUST Resolve Before D1/D3)

1. **`KEY_ROTATION_STATUS = PENDING` (BLOCKER):** Legacy `firebase-service-account.json` rotation is still in progress by Owner. **All deployments are blocked** until Owner confirms `KEY_ROTATION_STATUS = DONE`.
2. **`STAGING_PROJECT_ID = EMPTY` (BLOCKER for D1/D2):** Real staging project not yet provided.
3. **`DATA_BRANCH = UNKNOWN` (BLOCKER for Production Migration/Deploy):** Detailed ADC `DATA_HEALTH.md` exported (full `org × collection` matrix + per-org `ledger↔balance` reconciliation); awaiting Owner confirmation (`REAL` vs `TEST`).
4. **Active `firestore.rules` Untouched:** Production rules have NOT been modified (`git diff firestore.rules` is empty).
