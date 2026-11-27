/**
 * P1 Inventory Types — WMS by IVS
 * Append-only Stock Ledger + 4-Bucket Inventory Balances
 * Compatible with existing wms.ts types (additive only).
 */

// ─── RBAC Roles (9-Role) ───────────────────────────────────────────────────

export type RoleV2 =
  | 'OWNER'
  | 'ADMIN'
  | 'WAREHOUSE_MANAGER'
  | 'WAREHOUSE_STAFF'
  | 'SALES_MANAGER'
  | 'SALES_STAFF'
  | 'STORE_MANAGER'
  | 'ACCOUNTANT'
  | 'AUDITOR';

/** Map legacy 6-role to new 9-role (for backward compat) */
export const LEGACY_ROLE_MAP: Record<string, RoleV2> = {
  owner: 'OWNER',
  admin: 'ADMIN',
  thukho: 'WAREHOUSE_MANAGER',
  ketoankho: 'ACCOUNTANT',
  nhanviensale: 'SALES_STAFF',
  khach3pl: 'STORE_MANAGER',
};

export function normalizeRole(role: string | undefined | null): RoleV2 | null {
  if (!role) return null;
  if (LEGACY_ROLE_MAP[role]) return LEGACY_ROLE_MAP[role];
  if (['OWNER','ADMIN','WAREHOUSE_MANAGER','WAREHOUSE_STAFF','SALES_MANAGER',
       'SALES_STAFF','STORE_MANAGER','ACCOUNTANT','AUDITOR'].includes(role)) {
    return role as RoleV2;
  }
  return null;
}

// ─── SKU Schema ────────────────────────────────────────────────────────────

export type SkuCategory = 'NU' | 'NAM' | 'KID' | 'THIEU_NIEN';
export type SkuGrade = 'A' | 'B' | 'DEFECT';
export type PackagingCondition = 'FULL_BOX' | 'MISSING_BOX' | 'ODD_SIZE';
export type StockUnit = 'PAIR' | 'BOX' | 'CARTON';

export interface ProductV2 {
  orgId: string;
  sku: string;             // {CATEGORY}-{MODEL}-{COLOR}-{SIZE}-{GRADE}
  brand: string;           // e.g., 'Reebok'
  category: SkuCategory;
  modelCode: string;       // e.g., 'RB012'
  color: string;           // e.g., 'WHT'
  size: string;            // e.g., '38'
  grade: SkuGrade;
  packagingCondition?: PackagingCondition;
  name: string;            // Human-readable display name
  barcode?: string;
  qrCode?: string;
  unit: StockUnit;
  unitsPerBox?: number;
  wholesalePrices?: { L1: number; L2: number; L3: number };
  retailPrice?: number;
  slowMovingDaysThreshold?: number;
  trackSerial: boolean;
  status: 'ACTIVE' | 'INACTIVE' | 'LIQUIDATION';
  createdAt: Date;
  updatedAt: Date;
  updatedBy: string;
}

/** SKU format validator */
export function isValidSkuFormat(sku: string): boolean {
  return /^(NU|NAM|KID|THIEU_NIEN)-[A-Z0-9]+-[A-Z0-9]+-\d[\dA-Z]*-(A|B|DEFECT)$/.test(sku);
}

/** Build SKU from components */
export function buildSku(
  category: SkuCategory,
  model: string,
  color: string,
  size: string,
  grade: SkuGrade,
): string {
  return `${category}-${model.toUpperCase()}-${color.toUpperCase()}-${size}-${grade}`;
}

// ─── Location ─────────────────────────────────────────────────────────────

export type LocationType =
  | 'MAIN'
  | 'WHOLESALE'
  | 'RETAIL_LIVE'
  | 'QC'
  | 'DAMAGED'
  | 'STORE'
  | 'IN_TRANSIT';

export interface Location {
  orgId: string;
  locationId: string;
  code: string;
  name: string;
  type: LocationType;
  storeId?: string;        // If type === 'STORE'
  bins?: string;           // zone-aisle-rack-shelf-bin format
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** System virtual location IDs */
export const SYSTEM_LOCATIONS = {
  IN_TRANSIT: 'IN_TRANSIT',
  QC: 'QC',
  DAMAGED: 'DAMAGED',
} as const;

// ─── Stock Ledger (Append-Only) ───────────────────────────────────────────

export type LedgerTxnType =
  | 'OPENING_BALANCE'
  | 'PURCHASE_RECEIPT'
  | 'SALES_ISSUE'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'CONSIGNMENT_OUT'
  | 'CONSIGNMENT_RETURN'
  | 'CUSTOMER_RETURN'
  | 'SUPPLIER_RETURN'
  | 'STOCK_ADJUSTMENT'
  | 'DAMAGE'
  | 'INVENTORY_COUNT'
  | 'REVERSAL';

export interface StockLedgerEntry {
  schemaVersion: 1;
  orgId: string;
  ledgerId: string;
  idempotencyKey: string;
  txnType: LedgerTxnType;
  sku: string;
  qty: number;              // Always positive integer
  fromLocationId: string | null;
  toLocationId: string | null;
  // Ownership is independent of physical location. Consignment moves use 0.
  ownershipDelta: -1 | 0 | 1;
  /** Non-negative safe integer in minor currency units (e.g. VND); aggregated lines use Math.round weighted average. */
  unitCost?: number;
  referenceDocType?: string;
  referenceDocId?: string;
  reversalOfLedgerId?: string;
  // A sales issue may atomically consume an existing reservation.
  reservationId?: string;
  reservedQtyReleased: number;
  sourceLineCount: number;
  reason: string;
  status: 'POSTED';        // Only POSTED entries are immutable; drafts use another collection.
  createdBy: string;
  approvedBy?: string;
  createdAt: Date;
  // Opening Balance metadata
  countedBy?: string;
  verifiedBy?: string;
  approvedAt?: Date;
  effectiveDate?: string;   // ISO date string
}

// ─── Inventory Balances (4-Bucket) ────────────────────────────────────────

/** Document ID: `{sku}__{locationId}` */
export interface InventoryBalance {
  schemaVersion: 1;
  orgId: string;
  sku: string;
  locationId: string;
  locationType: LocationType;
  binCode?: string;
  physicalQty: number;      // On-hand at this location
  reservedQty: number;      // Allocated to confirmed/picking orders
  availableQty: number;     // physicalQty - reservedQty (enforced >= 0)
  inTransitQty: number;     // Mirrors physicalQty at the virtual IN_TRANSIT location.
  lastLedgerId: string;     // Coupled with stockLedger via getAfter()
  lastReservationId?: string; // Present on reservation-only balance updates.
  lastSaleAt?: Date;
  locationEnteredAt: Date;
  lastMovementAt: Date;
  updatedAt: Date;
  updatedBy: string;
}

/** Build the Firestore document ID for inventoryBalances */
export function inventoryBalanceId(sku: string, locationId: string): string {
  return `${sku}__${locationId}`;
}

/** Build the idempotency key for a ledger entry */
export function buildIdempotencyKey(
  orgId: string,
  txnType: LedgerTxnType,
  referenceId: string,
  sku: string,
  locationId: string,
): string {
  return `${txnType}_${orgId}_${sku}_${locationId}_${referenceId}`;
}

/** Stable reservation document ID for one order line and location. */
export function buildReservationId(
  orgId: string,
  orderId: string,
  sku: string,
  locationId: string,
): string {
  return `RESERVE_${orgId}_${sku}_${locationId}_${orderId}`;
}

// ─── Stock Ledger Write Request ───────────────────────────────────────────

export interface StockMovementRequest {
  orgId: string;
  txnType: LedgerTxnType;
  sku: string;
  qty: number;
  fromLocationId?: string | null;
  toLocationId?: string | null;
  ownershipDelta?: -1 | 0 | 1;
  /** Non-negative safe integer in minor currency units (e.g. VND). */
  unitCost?: number;
  referenceDocType?: string;
  referenceDocId: string;
  reversalOfLedgerId?: string;
  reservationId?: string;
  reservedQtyReleased?: number;
  reason: string;
  idempotencyKey: string;
  createdBy: string;
  approvedBy?: string;
  // Opening Balance specific
  countedBy?: string;
  verifiedBy?: string;
  effectiveDate?: string;
}

// ─── Idempotency Key ──────────────────────────────────────────────────────

export interface IdempotencyKeyDoc {
  schemaVersion: 1;
  orgId: string;
  key: string;
  action: string;
  docId: string;
  requestFingerprint: string;
  createdBy: string;
  createdAt: Date;
}

// ─── Stock Reservations ────────────────────────────────────────────────────

export type ReservationStatus = 'ACTIVE' | 'PARTIALLY_RELEASED' | 'RELEASED';

export interface StockReservation {
  schemaVersion: 1;
  orgId: string;
  reservationId: string;
  orderId: string;
  sku: string;
  locationId: string;
  qty: number;
  releasedQty: number;
  status: ReservationStatus;
  createdBy: string;
  createdAt: Date;
  releasedBy?: string;
  releasedAt?: Date;
  lastReleaseLedgerId?: string;
}

// ─── Aggregate Counters ───────────────────────────────────────────────────

export interface InventorySummaryAggregate {
  schemaVersion: 1;
  orgId: string;
  /** Unit-aware total; totalOwnedPairs is retained for backward compatibility. */
  totalOwnedQty: number;
  totalOwnedPairs: number;
  mainAvailable: number;
  reserved: number;
  inTransit: number;
  consignedAtStores: number;
  damagedQty: number;
  byCategory: Record<SkuCategory, number>;
  lastLedgerId: string;
  updatedAt: Date;
  updatedBy: string;
}

// ─── Store Management (Phase 2) ───────────────────────────────────────────

export interface Store {
  orgId: string;
  storeId: string;
  code: string;
  name: string;
  contractType: 'CONSIGNMENT' | 'OUTRIGHT';
  creditLimit?: number;
  salespersonUid?: string;
  locationId: string;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: Date;
  updatedAt: Date;
}

// ─── Transfer ────────────────────────────────────────────────────────────

export type TransferType =
  | 'WAREHOUSE_TRANSFER'
  | 'CONSIGNMENT_DISPATCH'
  | 'STORE_RECALL'
  | 'INTER_STORE';

export type TransferStatus =
  | 'DRAFT'
  | 'IN_TRANSIT'
  | 'RECEIVED'
  | 'DISCREPANCY'
  | 'CANCELLED';

export interface TransferV2 {
  orgId: string;
  transferId: string;
  transferNo: string;
  fromLocationId: string;
  toLocationId: string;
  type: TransferType;
  status: TransferStatus;
  items: TransferItem[];
  discrepancyReport?: string;
  createdBy: string;
  dispatchedAt?: Date;
  receivedBy?: string;
  receivedAt?: Date;
  approvedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TransferItem {
  sku: string;
  sentQty: number;
  receivedQty?: number;
  discrepancyQty?: number;
  qcGoodQty?: number;
  qcDamagedQty?: number;
  qcLostQty?: number;
}

// ─── Order (Phase 3) ─────────────────────────────────────────────────────

export type OrderChannel = 'WHOLESALE' | 'STORE_OUTRIGHT' | 'LIVESTREAM' | 'RETAIL';
export type PriceTier = 'L1' | 'L2' | 'L3' | 'RETAIL' | 'CUSTOM';

export type OrderStatus =
  | 'DRAFT'
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'RESERVED'
  | 'PICKING'
  | 'PACKED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'RETURNED';

export interface OrderV2 {
  orgId: string;
  orderId: string;
  orderNo: string;
  channel: OrderChannel;
  customerId: string;
  priceTier: PriceTier;
  warehouseId: string;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  discountTotal: number;
  totalAmount: number;
  cogsTotal?: number;
  grossProfit?: number;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  paidAmount: number;
  codAmount?: number;
  sizeConfirmed?: boolean;
  addressConfirmed?: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItem {
  sku: string;
  qty: number;
  unitPrice: number;
  discount?: number;
  lineTotal: number;
  unitCostSnapshot?: number;
}
