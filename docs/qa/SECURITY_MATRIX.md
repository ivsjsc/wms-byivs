# SECURITY MATRIX — Role × Collection × Operation (`DRAFT_firestore.rules`)

Derived directly from `DRAFT_firestore.rules` (which is byte-for-byte identical to `firestore.rules`) and verified via `tests/backend/authorization/rbac-tenant.qa.test.mjs`, `tests/backend/firestore-rules/rules-matrix.qa.test.mjs`, and `tests/p4.rbac.rules.test.js`.

**Legend:** `R` = Read (`get`), `L` = List, `C` = Create, `U` = Update, `D` = Delete, `Sc` = Scoped (`warehouseAccess` or `storeIds`), `Coupled` = Requires atomic coupled transaction (`stockLedger` + `idempotencyKeys` + `inventoryBalances`), `Immut` = Immutable (`update/delete: false`).

| Collection | OWNER | ADMIN | WAREHOUSE_MANAGER | WAREHOUSE_STAFF | SALES_MANAGER | SALES_STAFF | STORE_MANAGER | ACCOUNTANT | AUDITOR |
|:---|:---|:---|:---|:---|:---|:---|:---|:---|:---|
| `organizations/{orgId}` | R,C,U,D | R | R | R | R | R | R | R | R |
| `users/{uid}` | R,L,C,U,D | R,L,C,U*,D* | Self R,U* | Self R,U* | Self R,U* | Self R,U* | Self R,U* | Self R,U* | Self R,U* |
| `products/{sku}` | R,L,C,U,D | R,L,C,U,D | R,L,C,U | R,L,C,U | R,L | R,L | R,L | R,L | R,L |
| `productCosts/{sku}` | R,L,C,U,D | R,L,C,U,D | — | — | R,L | — | — | R,L,C,U | — |
| `stockLedger/{id}` | R,L,Coupled | R,L,Coupled | R,L,Coupled | Sc-R*,Coupled* | R,L,Coupled(Sale/Ret) | R,L,Coupled(Sale/Ret) | Sc-R*,Coupled(Cons/Ret) | R,L | R,L |
| `inventoryBalances/{id}` | R,L,Coupled | R,L,Coupled | R,L,Coupled | Sc-R*,Coupled* | R,L | R,L | Sc-R*,Coupled* | R,L | R,L |
| `stockReservations/{id}` | R,L,Coupled | R,L,Coupled | R,L,Coupled | Sc-R*,Coupled* | R,L,Coupled | R,L,Coupled | Sc-R*,Coupled* | R,L | R,L |
| `orders/{orderId}` | R,L,C,U* | R,L,C,U* | R,L,C,U* | R,L | R,L,C,U* | R,L,C,U* | Sc-R | R,L | R,L |
| `reconciliations/{recId}` | R,L,C,U* | R,L,C,U* | R,L,C,U* | R,C,U* | R | R | Sc-R | R,L | R |
| `arLedger/{entryId}` | R,L,C | R,L,C | — | — | R,L | — | — | R,L,C | — |
| `cashReceipts/{receiptId}` | R,L,C | R,L,C | — | — | R,L | R,C | — | R,L,C | — |
| `invoices/{invoiceId}` | R,L,C,U | R,L,C,U | C | C | R,L,C | R,C | — | R,L,C,U | — |
| `auditLogs/{logId}` | R,L,C | R,L,C | R,L,C | R,L,C | R,L,C | R,L,C | R,L,C | R,L,C | R,L |
| `subAccountSecrets/{id}` | — | — | — | — | — | — | — | — | — |
| `inventory/{id}` (legacy) | R,L | R,L | R,L | Sc-R* | R,L | R,L | Sc-R* | R,L | R,L |

**Notes:**
- `*` on `users/{uid}`: `ADMIN` cannot create/promote/delete `OWNER`; non-admins can only update profile display fields (`displayName`, `name`, `email`, `phone`, `avatar`, `updatedAt`, `lastLoginAt`).
- `*` on `orders`/`reconciliations`: `U*` is blocked once `orders.status in ['COMPLETED','CANCELLED']` or `reconciliations.status == 'LOCKED'`.
- `*` on `WAREHOUSE_STAFF` / `STORE_MANAGER` for `stockLedger`, `inventoryBalances`, `stockReservations`: **Defect `BUG-001` found** — `allow get` evaluates `existing().locationId` without null-checking `resource != null`, causing `PERMISSION_DENIED` (`Null value error`) when reading a non-existent document (e.g., inside `runTransaction` before first balance creation).
