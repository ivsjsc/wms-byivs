/**
 * commercialService.ts — P3 Commercial Orders, Livestream Guards, Finance (AR/Cash/COGS/GP) & Real KPIs.
 *
 * Invariants enforced:
 *  - Order lifecycle: DRAFT -> PENDING_CONFIRMATION -> CONFIRMED -> RESERVED -> PICKING -> PACKED -> SHIPPED -> DELIVERED -> COMPLETED.
 *  - Livestream orders require BOTH sizeConfirmed === true AND addressConfirmed === true before CONFIRMED/RESERVED.
 *  - Atomic reservation on RESERVED, single-deduction SALES_ISSUE (consuming reservation) on SHIPPED.
 *  - COGS Precision Rule (Owner Directive): COGS is ALWAYS computed from original raw order/ledger lines
 *    (sum of qty * unitCostSnapshot per line), NEVER from Math.round-averaged unitCost on aggregated groups.
 *  - Finance separation: Revenue (order total on delivery/completion) != Cash Collected (cashReceipts) != AR Balance (arLedger - cashReceipts).
 */
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import {
  normalizeIntDelta,
  postChunkedStockMovements,
  postStockMovement,
  releaseReservation,
  reserveStock,
  StockServiceError,
} from './stockService';
import {
  buildReservationId,
  type InventoryBalance,
  type OrderChannel,
  type OrderItem,
  type OrderStatus,
  type OrderV2,
  type PriceTier,
  type ProductV2,
  type StockMovementRequest,
} from '../types/inventory';

export interface CashReceiptDoc {
  schemaVersion: 1;
  orgId: string;
  receiptId: string;
  orderId?: string;
  counterpartyId: string;
  method: 'CASH' | 'BANK_TRANSFER' | 'COD';
  amount: number;
  note?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface DashboardKpiSummary {
  totalOwnedQty: number;
  mainAvailable: number;
  reserved: number;
  inTransit: number;
  consignedAtStores: number;
  damagedQty: number;
  revenue: number;
  cashCollected: number;
  arBalance: number;
  cogs: number;
  grossProfit: number;
  slowMovingSkus: { sku: string; locationId: string; physicalQty: number; daysWithoutSale: number }[];
}

function orgDoc(db: Firestore, orgId: string, name: string, id: string) {
  return doc(db, 'organizations', orgId, name, id);
}

// ─── Wholesale Pricing & Credit Limit (TC07) ────────────────────────────────

export function resolveUnitPrice(
  product: Pick<ProductV2, 'wholesalePrices' | 'retailPrice'>,
  priceTier: PriceTier,
  customPrice?: number,
): number {
  if (priceTier === 'CUSTOM') {
    if (customPrice === undefined) {
      throw new StockServiceError('INVALID_REQUEST', 'CUSTOM priceTier requires customPrice');
    }
    const price = normalizeIntDelta(customPrice, 'customPrice');
    if (price < 0) throw new StockServiceError('INVALID_QUANTITY', 'customPrice must be >= 0');
    return price;
  }
  if (priceTier === 'RETAIL') {
    return normalizeIntDelta(product.retailPrice ?? 0, 'retailPrice');
  }
  const tierPrice = product.wholesalePrices?.[priceTier];
  if (tierPrice === undefined) {
    throw new StockServiceError('INVALID_REQUEST', `Price tier ${priceTier} is not configured`);
  }
  return normalizeIntDelta(tierPrice, `wholesalePrices.${priceTier}`);
}

export function assertWithinCreditLimit(
  currentArBalance: number,
  orderTotal: number,
  creditLimit?: number,
): void {
  if (creditLimit === undefined || creditLimit === null) return;
  const projected = normalizeIntDelta(currentArBalance + orderTotal, 'projectedAr');
  if (projected > creditLimit) {
    throw new StockServiceError(
      'INVALID_REQUEST',
      `Credit limit exceeded: currentAR=${currentArBalance} + order=${orderTotal} > limit=${creditLimit}`,
    );
  }
}

// ─── COGS Precision Rule (Original Lines Only — Owner Directive) ────────────

export function computeExactOrderFinancials(items: OrderItem[]): {
  subtotal: number;
  discountTotal: number;
  totalAmount: number;
  cogsTotal: number;
  grossProfit: number;
} {
  let subtotal = 0;
  let discountTotal = 0;
  let cogsTotal = 0;

  for (const line of items) {
    const qty = normalizeIntDelta(line.qty, 'qty');
    const unitPrice = normalizeIntDelta(line.unitPrice, 'unitPrice');
    const discount = normalizeIntDelta(line.discount ?? 0, 'discount');
    const unitCost = normalizeIntDelta(line.unitCostSnapshot ?? 0, 'unitCostSnapshot');
    if (qty <= 0 || unitPrice < 0 || discount < 0 || unitCost < 0) {
      throw new StockServiceError('INVALID_QUANTITY', `Invalid line financials for ${line.sku}`);
    }
    const grossLine = normalizeIntDelta(qty * unitPrice, 'grossLine');
    const expectedLineTotal = normalizeIntDelta(grossLine - discount, 'lineTotal');
    if (expectedLineTotal < 0) {
      throw new StockServiceError('INVALID_QUANTITY', `Discount exceeds line subtotal for ${line.sku}`);
    }
    subtotal = normalizeIntDelta(subtotal + grossLine, 'subtotal');
    discountTotal = normalizeIntDelta(discountTotal + discount, 'discountTotal');
    // Exact COGS from original line: Σ(qty × unitCostSnapshot)
    cogsTotal = normalizeIntDelta(cogsTotal + qty * unitCost, 'cogsTotal');
  }

  const totalAmount = normalizeIntDelta(subtotal - discountTotal, 'totalAmount');
  const grossProfit = normalizeIntDelta(totalAmount - cogsTotal, 'grossProfit');
  return { subtotal, discountTotal, totalAmount, cogsTotal, grossProfit };
}

// ─── Order State Machine (TC07, TC08, TC09) ─────────────────────────────────

export async function createOrder(
  db: Firestore,
  params: {
    orgId: string;
    orderId: string;
    orderNo: string;
    channel: OrderChannel;
    customerId: string;
    storeId?: string;
    priceTier: PriceTier;
    warehouseId: string;
    items: OrderItem[];
    codAmount?: number;
    sizeConfirmed?: boolean;
    addressConfirmed?: boolean;
    currentArBalance?: number;
    creditLimit?: number;
    createdBy: string;
  },
): Promise<OrderV2> {
  if (params.items.length === 0) {
    throw new StockServiceError('INVALID_REQUEST', 'Order requires at least one item');
  }
  const normalizedItems: OrderItem[] = params.items.map((item) => {
    const qty = normalizeIntDelta(item.qty, 'qty');
    const unitPrice = normalizeIntDelta(item.unitPrice, 'unitPrice');
    const discount = normalizeIntDelta(item.discount ?? 0, 'discount');
    return {
      ...item,
      qty,
      unitPrice,
      discount,
      lineTotal: normalizeIntDelta(qty * unitPrice - discount, 'lineTotal'),
      unitCostSnapshot: item.unitCostSnapshot !== undefined
        ? normalizeIntDelta(item.unitCostSnapshot, 'unitCostSnapshot')
        : 0,
    };
  });

  const fin = computeExactOrderFinancials(normalizedItems);
  assertWithinCreditLimit(params.currentArBalance ?? 0, fin.totalAmount, params.creditLimit);

  const now = serverTimestamp();
  const orderDoc: Record<string, unknown> = {
    orgId: params.orgId,
    orderId: params.orderId,
    orderNo: params.orderNo,
    channel: params.channel,
    customerId: params.customerId,
    ...(params.storeId ? { storeId: params.storeId } : {}),
    priceTier: params.priceTier,
    warehouseId: params.warehouseId,
    status: 'PENDING_CONFIRMATION' as OrderStatus,
    items: normalizedItems,
    ...fin,
    paymentStatus: 'UNPAID',
    paidAmount: 0,
    codAmount: normalizeIntDelta(params.codAmount ?? (params.channel === 'LIVESTREAM' ? fin.totalAmount : 0), 'codAmount'),
    sizeConfirmed: Boolean(params.sizeConfirmed),
    addressConfirmed: Boolean(params.addressConfirmed),
    createdBy: params.createdBy,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(orgDoc(db, params.orgId, 'orders', params.orderId), orderDoc);
  return orderDoc as unknown as OrderV2;
}

export async function confirmAndReserveOrder(
  db: Firestore,
  params: {
    orgId: string;
    orderId: string;
    actorUid: string;
    sizeConfirmed?: boolean;
    addressConfirmed?: boolean;
  },
): Promise<void> {
  const ref = orgDoc(db, params.orgId, 'orders', params.orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new StockServiceError('NOT_FOUND', `Order ${params.orderId} not found`);
  }
  const order = snap.data() as OrderV2;
  if (!['DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED'].includes(order.status)) {
    throw new StockServiceError('INVALID_REQUEST', `Order ${params.orderId} cannot be reserved from status ${order.status}`);
  }

  const sizeOk = params.sizeConfirmed ?? Boolean(order.sizeConfirmed);
  const addressOk = params.addressConfirmed ?? Boolean(order.addressConfirmed);

  // TC09 INVARIANT: Livestream orders require mandatory size + address confirmation before lock/reserve.
  if (order.channel === 'LIVESTREAM' && (!sizeOk || !addressOk)) {
    throw new StockServiceError(
      'INVALID_REQUEST',
      'LIVESTREAM orders require both sizeConfirmed and addressConfirmed before reservation',
    );
  }

  for (const item of order.items) {
    await reserveStock(db, params.orgId, item.sku, order.warehouseId, item.qty, params.orderId, params.actorUid);
  }

  await updateDoc(ref, {
    status: 'RESERVED',
    sizeConfirmed: sizeOk,
    addressConfirmed: addressOk,
    updatedAt: serverTimestamp(),
  });
}

export async function shipReservedOrder(
  db: Firestore,
  params: {
    orgId: string;
    orderId: string;
    actorUid: string;
  },
): Promise<{ ledgerIds: string[] }> {
  const ref = orgDoc(db, params.orgId, 'orders', params.orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new StockServiceError('NOT_FOUND', `Order ${params.orderId} not found`);
  }
  const order = snap.data() as OrderV2;
  if (!['RESERVED', 'PICKING', 'PACKED'].includes(order.status)) {
    throw new StockServiceError('INVALID_REQUEST', `Order ${params.orderId} must be RESERVED/PICKING/PACKED to ship (current: ${order.status})`);
  }

  // Single-deduction SALES_ISSUE consuming the reservation atomically.
  const movements: StockMovementRequest[] = order.items.map((item) => ({
    orgId: params.orgId,
    txnType: 'SALES_ISSUE',
    sku: item.sku,
    qty: item.qty,
    fromLocationId: order.warehouseId,
    toLocationId: null,
    ownershipDelta: -1,
    unitCost: item.unitCostSnapshot,
    referenceDocType: 'ORDER',
    referenceDocId: params.orderId,
    reservationId: buildReservationId(params.orgId, params.orderId, item.sku, order.warehouseId),
    reservedQtyReleased: item.qty,
    reason: `Order ${order.orderNo} shipment (${order.channel})`,
    idempotencyKey: `ORDER_SHIP_${params.orderId}_${item.sku}`,
    createdBy: params.actorUid,
  }));

  const ledgerIds = await postChunkedStockMovements(db, movements);
  await updateDoc(ref, {
    status: 'SHIPPED',
    updatedAt: serverTimestamp(),
  });
  return { ledgerIds };
}

export async function cancelReservedOrder(
  db: Firestore,
  params: {
    orgId: string;
    orderId: string;
    actorUid: string;
  },
): Promise<void> {
  const ref = orgDoc(db, params.orgId, 'orders', params.orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new StockServiceError('NOT_FOUND', `Order ${params.orderId} not found`);
  const order = snap.data() as OrderV2;
  if (order.status === 'RESERVED') {
    for (const item of order.items) {
      await releaseReservation(db, params.orgId, item.sku, order.warehouseId, item.qty, params.orderId, params.actorUid);
    }
  }
  await updateDoc(ref, {
    status: 'CANCELLED',
    updatedAt: serverTimestamp(),
  });
}

export async function completeOrderAndPostAr(
  db: Firestore,
  params: {
    orgId: string;
    orderId: string;
    actorUid: string;
  },
): Promise<{ arEntryId: string; amount: number }> {
  const ref = orgDoc(db, params.orgId, 'orders', params.orderId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new StockServiceError('NOT_FOUND', `Order ${params.orderId} not found`);
  const order = snap.data() as OrderV2;
  if (!['SHIPPED', 'DELIVERED'].includes(order.status)) {
    throw new StockServiceError('INVALID_REQUEST', `Order ${params.orderId} must be SHIPPED or DELIVERED to complete`);
  }

  const arEntryId = `AR_ORDER_${params.orderId}`;
  const now = serverTimestamp();
  const batch = writeBatch(db);
  batch.set(orgDoc(db, params.orgId, 'arLedger', arEntryId), {
    schemaVersion: 1,
    orgId: params.orgId,
    entryId: arEntryId,
    counterpartyType: 'CUSTOMER',
    counterpartyId: order.customerId,
    sourceType: 'ORDER_SALE',
    sourceId: params.orderId,
    amount: normalizeIntDelta(order.totalAmount, 'totalAmount'),
    note: `Order ${order.orderNo} (${order.channel}) AR`,
    createdBy: params.actorUid,
    createdAt: now,
  });

  batch.update(ref, {
    status: 'COMPLETED',
    updatedAt: now,
  });
  await batch.commit();
  return { arEntryId, amount: order.totalAmount };
}

export async function recordCashReceipt(
  db: Firestore,
  params: {
    orgId: string;
    receiptId: string;
    orderId?: string;
    counterpartyId: string;
    method: 'CASH' | 'BANK_TRANSFER' | 'COD';
    amount: number;
    note?: string;
    createdBy: string;
  },
): Promise<void> {
  const amount = normalizeIntDelta(params.amount, 'amount');
  if (amount <= 0) {
    throw new StockServiceError('INVALID_QUANTITY', 'Cash receipt amount must be a positive integer');
  }
  const now = serverTimestamp();
  const receiptRef = orgDoc(db, params.orgId, 'cashReceipts', params.receiptId);

  if (params.orderId) {
    const orderRef = orgDoc(db, params.orgId, 'orders', params.orderId);
    const snap = await getDoc(orderRef);
    if (snap.exists()) {
      const order = snap.data() as OrderV2;
      if (order.status === 'CANCELLED') {
        throw new StockServiceError('INVALID_REQUEST', `Cannot record cash receipt for CANCELLED order ${params.orderId}`);
      }
      const currentPaid = order.paidAmount ?? 0;
      const nextPaid = normalizeIntDelta(currentPaid + amount, 'paidAmount');
      if (nextPaid > order.totalAmount) {
        throw new StockServiceError(
          'INVALID_QUANTITY',
          `Payment ${amount} exceeds remaining balance (${order.totalAmount - currentPaid}) for order ${params.orderId}`,
        );
      }
      const batch = writeBatch(db);
      batch.set(receiptRef, {
        schemaVersion: 1,
        orgId: params.orgId,
        receiptId: params.receiptId,
        orderId: params.orderId,
        counterpartyId: params.counterpartyId,
        method: params.method,
        amount,
        note: params.note || '',
        createdBy: params.createdBy,
        createdAt: now,
      });
      if (order.status !== 'COMPLETED') {
        const paymentStatus = nextPaid >= order.totalAmount ? 'PAID' : 'PARTIAL';
        batch.update(orderRef, { paidAmount: nextPaid, paymentStatus, updatedAt: now });
      }
      await batch.commit();
      return;
    }
  }

  await setDoc(receiptRef, {
    schemaVersion: 1,
    orgId: params.orgId,
    receiptId: params.receiptId,
    ...(params.orderId ? { orderId: params.orderId } : {}),
    counterpartyId: params.counterpartyId,
    method: params.method,
    amount,
    note: params.note || '',
    createdBy: params.createdBy,
    createdAt: now,
  });
}

export async function processCustomerReturnToQc(
  db: Firestore,
  params: {
    orgId: string;
    returnId: string;
    orderId: string;
    sku: string;
    qty: number;
    unitCost?: number;
    createdBy: string;
    reason?: string;
  },
): Promise<string> {
  return postStockMovement(db, {
    orgId: params.orgId,
    txnType: 'CUSTOMER_RETURN',
    sku: params.sku,
    qty: normalizeIntDelta(params.qty, 'qty'),
    fromLocationId: null,
    toLocationId: 'QC',
    ownershipDelta: 1,
    unitCost: params.unitCost,
    referenceDocType: 'CUSTOMER_RETURN',
    referenceDocId: params.returnId,
    reason: params.reason?.trim() || `Customer return for order ${params.orderId}`,
    idempotencyKey: `CUST_RET_${params.returnId}_${params.sku}`,
    createdBy: params.createdBy,
  });
}

// ─── Real Dashboard KPI Aggregation (Zero Fake Data — TC17) ─────────────────

export function computeDashboardKpis(params: {
  balances: InventoryBalance[];
  orders: OrderV2[];
  arEntries: { amount: number; sourceType?: string }[];
  cashReceipts: { amount: number }[];
  slowMovingThresholdDays?: number;
  now?: Date;
  filterChannel?: OrderChannel;
}): DashboardKpiSummary {
  const now = params.now ?? new Date();
  const threshold = params.slowMovingThresholdDays ?? 14;

  let totalOwnedQty = 0;
  let mainAvailable = 0;
  let reserved = 0;
  let inTransit = 0;
  let consignedAtStores = 0;
  let damagedQty = 0;
  const slowMovingSkus: DashboardKpiSummary['slowMovingSkus'] = [];

  for (const b of params.balances) {
    totalOwnedQty += b.physicalQty;
    reserved += b.reservedQty;
    inTransit += b.inTransitQty;
    if (b.locationType === 'MAIN' || b.locationType === 'WHOLESALE' || b.locationType === 'RETAIL_LIVE') {
      mainAvailable += b.availableQty;
    } else if (b.locationType === 'STORE') {
      consignedAtStores += b.physicalQty;
    } else if (b.locationType === 'DAMAGED') {
      damagedQty += b.physicalQty;
    }

    if (b.physicalQty > 0) {
      const refDate = b.lastSaleAt ?? b.locationEnteredAt;
      const refMs = refDate instanceof Date ? refDate.getTime() : new Date(refDate as unknown as string).getTime();
      if (Number.isFinite(refMs)) {
        const daysWithoutSale = Math.floor((now.getTime() - refMs) / (1000 * 60 * 60 * 24));
        if (daysWithoutSale >= threshold) {
          slowMovingSkus.push({
            sku: b.sku,
            locationId: b.locationId,
            physicalQty: b.physicalQty,
            daysWithoutSale,
          });
        }
      }
    }
  }

  const filteredOrders = params.orders.filter(
    (o) => ['SHIPPED', 'DELIVERED', 'COMPLETED'].includes(o.status) &&
      (!params.filterChannel || o.channel === params.filterChannel),
  );

  let revenue = 0;
  let cogs = 0;
  for (const o of filteredOrders) {
    const fin = computeExactOrderFinancials(o.items);
    revenue += fin.totalAmount;
    cogs += fin.cogsTotal;
  }

  // Include confirmed consignment/reconciliation AR revenue when viewing all channels
  if (!params.filterChannel) {
    for (const ar of params.arEntries) {
      if (ar.sourceType === 'CONSIGNMENT_SALE' || ar.sourceType === 'RECONCILIATION') {
        revenue += ar.amount;
      }
    }
  }

  const totalAr = params.arEntries.reduce((s, e) => s + e.amount, 0);
  const cashCollected = params.cashReceipts.reduce((s, r) => s + r.amount, 0);
  const arBalance = Math.max(0, totalAr - cashCollected);
  const grossProfit = revenue - cogs;

  return {
    totalOwnedQty,
    mainAvailable,
    reserved,
    inTransit,
    consignedAtStores,
    damagedQty,
    revenue,
    cashCollected,
    arBalance,
    cogs,
    grossProfit,
    slowMovingSkus,
  };
}
