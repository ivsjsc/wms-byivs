# DATA_MODEL.md — Target Firestore Schema & Indexes (P0)

All tenant data lives under `organizations/{orgId}/...` with `orgId` stored on every document for collectionGroup & rule validation.

---

## 1. Core Collections

### 1.1 `products/{sku}` & `productCosts/{sku}`
- **SKU Format:** `{CATEGORY}-{MODEL}-{COLOR}-{SIZE}-{GRADE}` (e.g., `NU-RB012-WHT-38-A`).
- `products/{sku}`:
  - `orgId`, `sku`, `brand` (`Reebok`), `category` (`NU`/`NAM`/`KID`/`THIEU_NIEN`), `modelCode`, `color`, `size`, `grade` (`A`/`B`/`DEFECT`), `packagingCondition` (`FULL_BOX`/`MISSING_BOX`/`ODD_SIZE`)
  - `name`, `barcode`, `qrCode`, `unit` (`PAIR`/`BOX`/`CARTON`), `unitsPerBox`, `trackSerial` (default `false`)
  - `wholesalePrices`: `{ L1: number, L2: number, L3: number }`, `retailPrice`: `number`
  - `slowMovingDaysThreshold`: `number` (default `14` or org config), `status` (`ACTIVE`/`INACTIVE`/`LIQUIDATION`)
- `productCosts/{sku}` *(restricted read: `OWNER`, `ADMIN`, `ACCOUNTANT`, `SALES_MANAGER`)*:
  - `orgId`, `sku`, `costPrice` (weighted avg or standard cost), `updatedAt`, `updatedBy`

### 1.2 `locations/{locationId}` (Replaces/Extends `warehouses`)
- `orgId`, `locationId`, `code` (`MAIN`, `WHOLESALE`, `LIVE`, `QC`, `DAMAGED`, `STORE-A`, `IN_TRANSIT`)
- `type`: `'MAIN' | 'WHOLESALE' | 'RETAIL_LIVE' | 'QC' | 'DAMAGED' | 'STORE' | 'IN_TRANSIT'`
- `storeId?`: `string` (if `type === 'STORE'`)
- `bins`: optional bin hierarchy `zone-aisle-rack-shelf-bin` (e.g. `A-01-R2-S3-B04`)

### 1.3 `inventoryBalances/{sku}__{locationId}`
- `orgId`, `sku`, `locationId`, `locationType`, `binCode?`
- `physicalQty`: `number` (>= 0)
- `reservedQty`: `number` (>= 0)
- `availableQty`: `number` (`physicalQty - reservedQty`, >= 0)
- `inTransitQty`: `number` (>= 0, tracked for outbound-in-transit)
- `lastLedgerId`: `string` *(coupled with `stockLedger` via `getAfter()` in Security Rules)*
- `lastSaleAt`: `Timestamp?` *(for slow-moving aging)*
- `locationEnteredAt`: `Timestamp` *(for `days_in_location` calculation)*
- `lastMovementAt`: `Timestamp`
- `updatedAt`: `Timestamp`

### 1.3b Organization Settings (`organizations/{orgId}.settings`)
- `slowMovingWarningDays`: `number` (default `14`, per-org configurable)
- `slowMovingCriticalDays`: `number` (default `21`, per-org configurable)
- `channelMixTarget`: `{ wholesale: 65, store: 20, retailLive: 15 }` *(planning reference only, non-blocking)*
- `trackPairSerial`: `boolean` (default `false`, Owner-approved only)

### 1.4 `stockLedger/{ledgerId}` *(Append-Only, Immutable)*
- `orgId`, `ledgerId`, `idempotencyKey`, `txnType`:
  `OPENING_BALANCE | PURCHASE_RECEIPT | SALES_ISSUE | TRANSFER_OUT | TRANSFER_IN | CONSIGNMENT_OUT | CONSIGNMENT_RETURN | CUSTOMER_RETURN | SUPPLIER_RETURN | STOCK_ADJUSTMENT | DAMAGE | INVENTORY_COUNT`
- `sku`, `qty` (positive integer), `fromLocationId`, `toLocationId`
- `ownershipDelta`: `-1 | 0 | +1` (e.g. `0` for `CONSIGNMENT_OUT` & `TRANSFER`, `-1` for `SALES_ISSUE` / Store `SOLD`)
- `unitCost`, `referenceDocType`, `referenceDocId`, `reversalOfLedgerId?`
- `reason`, `status`: `'POSTED'`, `createdBy`, `approvedBy?`, `createdAt`

### 1.5 `idempotencyKeys/{key}`
- `orgId`, `key`, `action`, `docId`, `createdBy`, `createdAt` *(checked via `!exists` inside `runTransaction`)*

### 1.6 `transfers/{transferId}`
- `orgId`, `transferNo`, `fromLocationId`, `toLocationId`, `type`: `'WAREHOUSE_TRANSFER' | 'CONSIGNMENT_DISPATCH' | 'STORE_RECALL' | 'INTER_STORE'`
- `status`: `'DRAFT' | 'IN_TRANSIT' | 'RECEIVED' | 'DISCREPANCY' | 'CANCELLED'`
- `items`: `[{ sku, sentQty, receivedQty?, discrepancyQty?, qcGoodQty?, qcDamagedQty?, qcLostQty? }]`
- `discrepancyReport?`, `createdBy`, `dispatchedAt`, `receivedBy?`, `receivedAt?`, `approvedBy?`

### 1.7 `orders/{orderId}`
- `orgId`, `orderNo`, `channel`: `'WHOLESALE' | 'STORE_OUTRIGHT' | 'LIVESTREAM' | 'RETAIL'`
- `customerId`, `priceTier`: `'L1' | 'L2' | 'L3' | 'RETAIL' | 'CUSTOM'`, `warehouseId`
- `status`: `'DRAFT' | 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'RESERVED' | 'PICKING' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED' | 'RETURNED'`
- `items`: `[{ sku, qty, unitPrice, discount, lineTotal, unitCostSnapshot }]`
- `subtotal`, `discountTotal`, `totalAmount`, `cogsTotal`, `grossProfit`
- `paymentStatus`: `'UNPAID' | 'PARTIAL' | 'PAID'`, `paidAmount`, `codAmount`
- `sizeConfirmed`: `boolean`, `addressConfirmed`: `boolean` *(mandatory for Livestream before `CONFIRMED`)*

### 1.8 `stores/{storeId}` & `reconciliations/{recId}`
- `stores/{storeId}`: `orgId`, `code`, `name`, `contractType`: `'CONSIGNMENT' | 'OUTRIGHT'`, `creditLimit`, `salespersonUid`, `locationId`, `status`: `'ACTIVE' | 'SUSPENDED'`
- `reconciliations/{recId}`: `orgId`, `storeId`, `periodStart`, `periodEnd`, `status`: `'DRAFT' | 'COUNTED' | 'DISCREPANCY' | 'CONFIRMED' | 'LOCKED'`
  - `lines`: `[{ sku, openingQty, receivedQty, otherInflowQty, actualClosingQty, otherOutflowQty, calculatedSoldQty, declaredSoldQty, varianceQty, unitPrice, arAmount }]`
  - `totalArGenerated`, `approvedBy`, `lockedAt`

### 1.9 `arLedger/{entryId}` & `cashReceipts/{receiptId}`
- Separates `Revenue` (on Store sale / Wholesale delivery) from `Cash Collected` (on `cashReceipts`) and `AR Balance` (`arLedger`).

### 1.10 `aggregates/{key}` & `auditLogs/{logId}`
- `aggregates/inventory_summary`: `totalOwnedPairs`, `mainAvailable`, `reserved`, `inTransit`, `consignedAtStores`, `damagedQty`, `byCategory: { NU, NAM, KID, THIEU_NIEN }`, `updatedAt`.
- `aggregates/daily_{YYYY-MM-DD}`: `salesRevenue`, `cashCollected`, `cogs`, `grossProfit`, `ordersCount`, `pairsSold`, `inboundQty`, `outboundQty`.
- `auditLogs/{logId}`: `orgId`, `actorUid`, `actorRole`, `action`, `entityType`, `entityId`, `before`, `after`, `reason`, `timestamp` *(rules: `allow create; allow update, delete: if false`)*.

---

## 2. Required Composite Indexes
- `stockLedger`: `(orgId, createdAt DESC)`, `(orgId, sku, createdAt DESC)`, `(orgId, txnType, createdAt DESC)`
- `inventoryBalances`: `(orgId, locationId, availableQty ASC)`, `(orgId, sku, locationId)`
- `orders`: `(orgId, channel, status, createdAt DESC)`, `(orgId, customerId, createdAt DESC)`
- `reconciliations`: `(orgId, storeId, periodEnd DESC)`
- Remove duplicate index on `products (orgId, active, nameLower)` in `firestore.indexes.json`.
