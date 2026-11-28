# TEST CASES — WMS by IVS Backend QA Suite

All test cases are implemented in `tests/backend/**` and executed against the isolated Firebase Emulator Suite (`wms-qa-emulator`).

| Test ID | Module | Business Objective | Preconditions | Execution Summary | Expected Result |
|:---|:---|:---|:---|:---|:---|
| `QA-AUTH-01` | Authentication | Valid login, token refresh, session clear on logout | Auth Emulator running | Create user, verify ID token, signOut, re-login | Sign-in & token succeed; `currentUser` null after logout |
| `QA-AUTH-02` | Authentication | Reject invalid password & non-existent email | User seeded in Auth Emulator | Sign in with wrong password and unknown email | `auth/wrong-password` or `auth/invalid-credential` / `auth/user-not-found` |
| `QA-AUTH-03` | Authentication | Block disabled account sign-in | Auth user with `disabled: true` | Attempt `signInWithEmailAndPassword` | Rejected with `auth/user-disabled` |
| `QA-AUTH-04` | Authentication | Revoke refresh tokens for expired/invalidated session | Signed-in Auth user | Call `adminAuth.revokeRefreshTokens(uid)` | `tokensValidAfterTime` updated on user record |
| `QA-AUTH-05` | Authentication | `createUserProfile` blocks spoofing, role injection, sub-account escalation, org hijack | Firestore Emulator + Functions module | Call `createUserProfile.run()` with spoofed `uid`, `role`, `sub_`, existing org | All 5 malicious invocations throw `unauthenticated` or `permission-denied` |
| `QA-AUTH-06` | Authentication | `createUserProfile` + `createSubAccount` + `issueSubAccountToken` E2E | Auth + Firestore Emulator | Create owner profile (`displayName: 'QA Owner'`), create sub-account, mint token | Owner profile created, non-admin blocked, valid sub-account signs in |
| `QA-RBAC-01` | Authorization | Unauthenticated & no-org users denied all org access | Seeded Org A | Read/write Org A as unauth and `uid-no-org` | All reads/writes rejected by Rules |
| `QA-RBAC-02` | Authorization | Cross-organization isolation | Seeded Org A & Org B | Org B owner reads/writes Org A docs | All cross-org operations rejected |
| `QA-RBAC-03` | Authorization | 9-role matrix on sensitive financial collections | All 9 roles seeded in Org A | Read `productCosts`, `arLedger`, `cashReceipts`, `invoices` | Matches `DRAFT_firestore.rules` role matrix exactly |
| `QA-RBAC-04` | Authorization | Privilege escalation & stale custom claim bypass prevention | `WAREHOUSE_STAFF` with spoofed `{role:'owner'}` claim | Read `productCosts`, update own `role` to `OWNER` | Denied; only profile display fields allowed |
| `QA-RBAC-05` | Authorization | `STORE_MANAGER` store-level scoping | `store-a` assigned, `ord-other` in `store-b` | Read `store-a`/`ord-1`, read `ord-other`, list `orders`/`stores` | Assigned store/order allowed; other store & list denied |
| `QA-RBAC-06` | Authorization | `AUDITOR` strictly read-only | `AUDITOR` seeded | Read `products`, write `auditLogs`/`orders`, delete `products` | Read allowed; all writes/deletes denied |
| `QA-RBAC-07` | Authorization | `subAccountSecrets` client isolation | Signed-in `OWNER` | Read/write `subAccountSecrets` | Denied (`allow read, write: if false`) |
| `QA-RULES-01` | Firestore Rules | Coupled-write enforcement on `inventoryBalances` & `stockLedger` | Seeded balance & ledger | Direct `updateDoc` on balance / uncoupled `setDoc` on ledger | Denied by `validLinkedBalanceUpdate` / `validIdempotencyLedgerLink` |
| `QA-RULES-02` | Firestore Rules | Strict `is int` rejects `-0` (`doubleValue: -0.0`) | Seeded balance | Coupled `writeBatch` with `increment(-0)` | Rejected by `DRAFT_firestore.rules` |
| `QA-RULES-03` | Firestore Rules | Append-only & locked state immutability | Seeded `stockLedger`, `LOCKED` rec, `COMPLETED` order | `OWNER` attempts `updateDoc`/`deleteDoc` | All mutations denied |
| `QA-INV-01..09` | Inventory | Receive 100, issue 20, reserve 10, release 10, transfer 30 A→B, confirm, damage 5, adjust +2 | Org A, `wh-a`, `wh-b`, SKU | Execute full sequence via `stockService` & `distributionService` | Final owned = 82 (`wh-a`: 47, `wh-b`: 30, `DAMAGED`: 5); ledger reconciles |
| `QA-INV-10` | Inventory | Negative stock & float/`-0` rejection | 10 units in `wh-a` | Issue 11 units; call `normalizeIntDelta(-0)` and `normalizeIntDelta(1.5)` | `NEGATIVE_STOCK` thrown; `-0 -> +0`; float throws |
| `QA-INV-11` | Inventory | Idempotency & conflict detection | Clean `wh-a` | Post same `idempotencyKey` twice, then with different `qty` | Second returns same `ledgerId`; conflict throws `IDEMPOTENCY_CONFLICT` |
| `QA-INV-12` | Inventory | Unauthorized stock adjustment (self-approval) | `WAREHOUSE_STAFF` | `STOCK_ADJUSTMENT` with `createdBy === approvedBy` | Rejected by service/Rules |
| `QA-INV-13` | Inventory | Cancel transfer via `REVERSAL` | 50 in `wh-a`, 20 `TRANSFER_OUT` | `postReversal` by `OWNER` | `wh-a` restored to 50, `IN_TRANSIT` = 0 |
| `QA-WH-01` | Warehouse | `WAREHOUSE_STAFF` warehouse scoping | `warehouseAccess: ['wh-a']` | Receive into `wh-a`, receive into `wh-b`, list balances | `wh-a` succeeds, `wh-b` and list queries denied |
| `QA-ORD-01` | Orders | Full order lifecycle (20 × 450k = 9M, COGS 6M, GP 3M, Paid 5M, AR 4M) | 100 units in `wh-a` | `createOrder` → `confirmAndReserveOrder` → `shipReservedOrder` → `completeOrderAndPostAr` → `recordCashReceipt` | Exact KPIs: Rev 9M, COGS 6M, GP 3M, Cash 5M, AR 4M |
| `QA-ORD-02` | Orders | Order cancellation releases reserved stock | 100 units in `wh-a` | Reserve 15, then `cancelReservedOrder` | `reservedQty` = 0, `availableQty` = 100 |
| `QA-ORD-03` | Orders | Livestream guard requires `sizeConfirmed` & `addressConfirmed` | `LIVESTREAM` order with `addressConfirmed: false` | Call `confirmAndReserveOrder` | Rejected with `INVALID_REQUEST` |
| `QA-ORD-04` | Orders | Customer return routes to `QC` (`ownershipDelta: +1`) | Seeded org | Call `processCustomerReturnToQc` (qty 3) | `QC` balance = 3; ledger reconciles |
| `QA-FIN-01` | Finance | Partial → Paid cash receipts before completion | Order total 9M | Pay 5M, then 4M | `paidAmount` 5M (`PARTIAL`) → 9M (`PAID`) |
| `QA-FIN-02` | Finance | Duplicate cash receipt (`receiptId`) blocked | Existing `rcpt-dup` | Call `recordCashReceipt` with same `receiptId` | Rejected by append-only Rules |
| `QA-FIN-03` | Finance | Credit limit & multi-line COGS precision | Limit 50M, current AR 45M | Assert 6M order fails; compute 2-line exact COGS | Credit limit throws; COGS = exact sum of `qty * unitCostSnapshot` |
| `QA-FIN-04` | Finance | Unshipped AR rejection & duplicate `COMPLETED` AR prevention | `PENDING_CONFIRMATION` order | Call `completeOrderAndPostAr` before ship & twice after ship | Both rejected |
| `QA-REC-01` | Reconciliation | 30+10-25=15 sold × 450k = 6.75M + dual control + `LOCKED` immutability | 40 units consigned to `store-a` | Create rec, test same-actor rejection, lock with dual control, attempt edit | AR = 6.75M, `status = LOCKED`, post-lock edit denied |
| `QA-REC-02` | Reconciliation | Discrepancy detection & negative sold rejection | Pure calculation | `declaredSoldQty != calculatedSoldQty`; `closing > opening + received` | `hasDiscrepancy = true`; negative sold throws `INVALID_QUANTITY` |
| `QA-REC-03` | Reconciliation | Unauthorized reconciliation edit | `rec-auth` created | `SALES_STAFF` updates `rec-auth` | Denied by Rules |
| `QA-CONC-01` | Concurrency | Two users issue same remaining 10 units concurrently | 10 units in `wh-a` | `Promise.allSettled` two 10-unit `SALES_ISSUE` | Exactly 1 succeeds, 1 fails; final `physicalQty = 0` |
| `QA-CONC-02` | Concurrency | Two users reserve same 10 units concurrently (8 each) | 10 units in `wh-a` | `Promise.allSettled` two 8-unit `reserveStock` | Exactly 1 succeeds; `reservedQty = 8`, `availableQty = 2` |
| `QA-CONC-03` | Concurrency | Concurrent reconciliation approval | Open `rec-conc` | `Promise.allSettled` two `confirmAndLockReconciliation` | Only 1 succeeds; ledger reconciles |
| `QA-CONC-04` | Concurrency | ADR-001 Rules budget headroom (`MAX_MOVEMENTS_PER_TXN=4`, `MAX_RULES_ACCESS_CALLS=18`) | 6 movements across 2 locations | `postChunkedStockMovements` | Automatically splits and commits all 6 movements |
| `QA-INT-01` | Data Integrity | Reject unknown SKU / non-existent location with zero partial writes | Seeded org | Post movement with bad SKU / bad location | Rejected; `stockLedger` count remains 0 |
| `QA-INT-02` | Data Integrity | Retry after failed movement with same `idempotencyKey` | Empty `wh-a` | Fail `SALES_ISSUE` (5), replenish 10, retry same `idempotencyKey` | Retry succeeds; `wh-a` = 5; ledger reconciles |
| `QA-INT-03` | Data Integrity | Audit log creation & org ownership | Seeded org | Create `auditLogs` doc | Exists with matching `orgId` |
