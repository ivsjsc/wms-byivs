/**
 * stockService.ts — P1 Core Inventory write-path.
 *
 * Every physical movement is committed with its ledger entry, idempotency keys,
 * inventory balances, and reservation releases in one Firestore transaction.
 * UI code must not write these collections directly.
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  type Firestore,
} from 'firebase/firestore';
import {
  buildReservationId,
  inventoryBalanceId,
  type InventoryBalance,
  type LedgerTxnType,
  type LocationType,
  type StockLedgerEntry,
  type StockMovementRequest,
  type StockReservation,
} from '../types/inventory';
// Leave headroom below Firestore's 500-document transaction limit.
export const MAX_TXN_DOCS = 490;
// Bound distinct movement groups per atomic transaction with hard headroom below
// Firestore Security Rules' 20 document access-call limit (get/exists/getAfter per batch/txn).
export const MAX_MOVEMENTS_PER_TXN = 4;
export const MAX_RULES_ACCESS_CALLS = 18;
export const MAX_CONTENTION_RETRIES = 3;

export interface ContentionRetryStats {
  retries: number;
  exhausted: number;
}

const contentionRetryStats: ContentionRetryStats = {
  retries: 0,
  exhausted: 0,
};

export function getContentionRetryStats(): Readonly<ContentionRetryStats> {
  return { ...contentionRetryStats };
}

export function resetContentionRetryStats(): void {
  contentionRetryStats.retries = 0;
  contentionRetryStats.exhausted = 0;
}

/**
 * Conservative worst-case estimator for Firestore Security Rules document access calls
 * (`get`, `getAfter`, `exists`) across an entire atomic transaction.
 *
 * Accounts for EVERY Rules lookup including:
 * - Role/member lookup: `get(users/{uid})` + owner fallback `get(organizations/{orgId})` (2)
 * - Per unique SKU (worst-case new balance creation `validProductRef`): `get(products/{sku})` (+1/SKU)
 * - Per unique non-virtual location (`balanceLocationType` / `hasLocationAccessForRole`):
 *   `get(locations/{id})` + legacy fallback `get(warehouses/{id})` or `get(stores/{id})` (+2/loc)
 * - Per movement group:
 *   - `getAfter(idempotencyKeys/{key})` + `getAfter(stockLedger/{ledgerId})` (+2)
 *   - `getAfter(inventoryBalances/{from})` (+1 if fromLocationId)
 *   - `getAfter(inventoryBalances/{to})` (+1 if toLocationId)
 *   - `get(stockLedger/{reversalOfLedgerId})` (+1 if REVERSAL)
 *   - `get(res)` + `getAfter(res)` + `exists(ledger)` (+3 if reservationId)
 */
export function estimateRulesAccessCalls(groups: { requests: StockMovementRequest[] }[]): number {
  // Base shared role/member lookups: users/{uid} + owner fallback organizations/{orgId}.
  let calls = 2;
  const uniqueSkus = new Set<string>();
  const uniqueNonVirtualLocations = new Set<string>();
  const virtualLocations = new Set(['IN_TRANSIT', 'QC', 'DAMAGED']);

  for (const group of groups) {
    const req = group.requests[0];
    uniqueSkus.add(req.sku);
    if (req.fromLocationId && !virtualLocations.has(req.fromLocationId)) {
      uniqueNonVirtualLocations.add(req.fromLocationId);
    }
    if (req.toLocationId && !virtualLocations.has(req.toLocationId)) {
      uniqueNonVirtualLocations.add(req.toLocationId);
    }
    // getAfter(idempotencyKeys/{key}) + getAfter(stockLedger/{ledgerId})
    calls += 2;
    if (req.fromLocationId) calls += 1; // getAfter(balance_from)
    if (req.toLocationId) calls += 1;   // getAfter(balance_to)
    if (req.txnType === 'REVERSAL') calls += 1; // get(originalLedger)
    if (req.reservationId) calls += 3; // get(res) + getAfter(res) + exists(ledger)
  }

  // Worst-case new balance product validation: get(products/{sku}) per unique SKU
  calls += uniqueSkus.size;
  // Worst-case location type / store access lookup: get(locations/{id}) + fallback get(warehouses|stores/{id})
  calls += uniqueNonVirtualLocations.size * 2;

  return calls;
}

/**
 * Post a large batch by splitting into atomic chunks that each stay within
 * MAX_MOVEMENTS_PER_TXN (4) and MAX_RULES_ACCESS_CALLS (18) — leaving >= 2 calls
 * of headroom below Firestore's hard 20 access-call ceiling.
 * Note: each chunk is atomic; across chunks, idempotency keys ensure safe retry.
 */
export async function postChunkedStockMovements(
  db: Firestore,
  rawItems: StockMovementRequest[],
): Promise<string[]> {
  if (rawItems.length === 0) return [];
  const results: string[] = [];
  let chunk: StockMovementRequest[] = [];
  for (const item of rawItems) {
    const candidate = [...chunk, item];
    const byGroupKey = new Map<string, StockMovementRequest[]>();
    for (const r of candidate) {
      const k = `${r.txnType}|${r.sku}|${r.fromLocationId ?? ''}|${r.toLocationId ?? ''}|${r.reservationId ?? ''}`;
      const list = byGroupKey.get(k);
      if (list) list.push(r);
      else byGroupKey.set(k, [r]);
    }
    const candidateGroups = [...byGroupKey.values()].map((requests) => ({ requests }));
    const estCalls = estimateRulesAccessCalls(candidateGroups);
    if (chunk.length > 0 && (candidateGroups.length > MAX_MOVEMENTS_PER_TXN || estCalls > MAX_RULES_ACCESS_CALLS)) {
      results.push(...(await postBatchStockMovements(db, chunk)));
      chunk = [item];
    } else {
      chunk = candidate;
    }
  }
  if (chunk.length > 0) {
    results.push(...(await postBatchStockMovements(db, chunk)));
  }
  return results;
}
const ID_PATTERN = /^[A-Za-z0-9_.@-]+$/;
const SKU_PATTERN = /^[A-Za-z0-9_.@-]+$/;
const LOCATION_TYPES: LocationType[] = ['MAIN', 'WHOLESALE', 'RETAIL_LIVE', 'QC', 'DAMAGED', 'STORE', 'IN_TRANSIT'];
const SYSTEM_LOCATION_TYPES: Record<string, LocationType> = {
  IN_TRANSIT: 'IN_TRANSIT',
  QC: 'QC',
  DAMAGED: 'DAMAGED',
};
const TXN_TYPES: LedgerTxnType[] = ['OPENING_BALANCE', 'PURCHASE_RECEIPT', 'SALES_ISSUE', 'TRANSFER_OUT', 'TRANSFER_IN', 'CONSIGNMENT_OUT', 'CONSIGNMENT_RETURN', 'CUSTOMER_RETURN', 'SUPPLIER_RETURN', 'STOCK_ADJUSTMENT', 'DAMAGE', 'INVENTORY_COUNT', 'REVERSAL'];
const APPROVAL_REQUIRED: LedgerTxnType[] = ['OPENING_BALANCE', 'STOCK_ADJUSTMENT', 'INVENTORY_COUNT', 'REVERSAL'];
interface MovementShape {
  from: 'required' | 'forbidden' | 'either';
  to: 'required' | 'forbidden' | 'either';
  ownership: -1 | 0 | 1 | null;
}
const MOVEMENT_SHAPES: Record<LedgerTxnType, MovementShape> = {
  OPENING_BALANCE: { from: 'forbidden', to: 'required', ownership: 1 },
  PURCHASE_RECEIPT: { from: 'forbidden', to: 'required', ownership: 1 },
  SALES_ISSUE: { from: 'required', to: 'forbidden', ownership: -1 },
  TRANSFER_OUT: { from: 'required', to: 'required', ownership: 0 },
  TRANSFER_IN: { from: 'required', to: 'required', ownership: 0 },
  CONSIGNMENT_OUT: { from: 'required', to: 'required', ownership: 0 },
  CONSIGNMENT_RETURN: { from: 'required', to: 'required', ownership: 0 },
  CUSTOMER_RETURN: { from: 'forbidden', to: 'required', ownership: 1 },
  SUPPLIER_RETURN: { from: 'required', to: 'forbidden', ownership: -1 },
  STOCK_ADJUSTMENT: { from: 'either', to: 'either', ownership: null },
  DAMAGE: { from: 'required', to: 'either', ownership: null },
  INVENTORY_COUNT: { from: 'either', to: 'either', ownership: null },
  REVERSAL: { from: 'either', to: 'either', ownership: null },
};
/**
 * Aggregated movement group targeting a single ledger entry.
 * Invariant: every request in `requests` shares the exact same `txnType`, `sku`,
 * `fromLocationId`, `toLocationId`, `ownershipDelta`, `referenceDocId`, `createdBy`,
 * `approvedBy`, and `reservationId` (guaranteed by `groupMovements` key and runtime guard).
 */
interface MovementGroup {
  key: string;
  requests: StockMovementRequest[];
  ledgerId: string;
  primaryIdempotencyKey: string;
  qty: number;
  reservedQtyReleased: number;
  unitCost?: number;
  reason: string;
}
interface AliasEntry {
  key: string;
  fingerprint: string;
  group: MovementGroup;
}
interface ResolvedLocation {
  id: string;
  type: LocationType;
  path: string | null;
  normalized: boolean;
}
interface BalanceChange {
  sku: string;
  locationId: string;
  locationType: LocationType;
  exists: boolean;
  oldPhysical: number;
  oldReserved: number;
  oldAvailable: number;
  oldLastSaleAt?: unknown;
  physicalDelta: number;
  reservedDelta: number;
  newPhysical: number;
  newReserved: number;
  newAvailable: number;
  newInTransit: number;
  group: MovementGroup;
}
export class StockServiceError extends Error {
  constructor(
    public code: 'DUPLICATE_REQUEST' | 'IDEMPOTENCY_CONFLICT' | 'INSUFFICIENT_STOCK' | 'NEGATIVE_STOCK' | 'CORRUPT_BALANCE' | 'INVALID_QUANTITY' | 'INVALID_REQUEST' | 'ORG_MISMATCH' | 'TRANSACTION_LIMIT' | 'NOT_FOUND' | 'APPROVAL_REQUIRED' | 'RESERVATION_CONFLICT' | 'PERMISSION_DENIED' | 'CONTENTION_RETRY_EXHAUSTED',
    message: string,
  ) {
    super(message);
    this.name = 'StockServiceError';
  }
}
function orgPath(orgId: string) {
  return `organizations/${orgId}`;
}
function ledgerPath(orgId: string, ledgerId: string) {
  return `${orgPath(orgId)}/stockLedger/${ledgerId}`;
}
function balancePath(orgId: string, sku: string, locationId: string) {
  return `${orgPath(orgId)}/inventoryBalances/${inventoryBalanceId(sku, locationId)}`;
}
function idempotencyPath(orgId: string, key: string) {
  return `${orgPath(orgId)}/idempotencyKeys/${key}`;
}
function reservationPath(orgId: string, reservationId: string) {
  return `${orgPath(orgId)}/stockReservations/${reservationId}`;
}
function createId(): string {
  if (!globalThis.crypto?.randomUUID) {
    throw new StockServiceError('INVALID_REQUEST', 'A secure UUID-capable browser is required');
  }
  return globalThis.crypto.randomUUID();
}
function compact(value: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined));
}
function assertDocumentId(value: string, label: string): void {
  if (!value || value.length > 1024 || !ID_PATTERN.test(value)) {
    throw new StockServiceError('INVALID_REQUEST', `${label} must be a valid document ID (1-1024 characters)`);
  }
}
function assertPositiveQty(qty: number, label = 'qty'): void {
  if (!Number.isSafeInteger(qty) || qty <= 0) {
    throw new StockServiceError('INVALID_QUANTITY', `${label} must be a positive safe integer`);
  }
}
/**
 * Guard that an integer delta or counter field is a safe integer and normalize
 * IEEE-754 negative zero (-0) to +0 so Firebase SDK always serializes it as
 * integerValue instead of doubleValue (-0.0).
 */
export function normalizeIntDelta(value: number, label = 'delta'): number {
  if (!Number.isSafeInteger(value)) {
    throw new StockServiceError('INVALID_QUANTITY', `${label} must be a safe integer`);
  }
  return value === 0 ? 0 : value;
}
function parseLocation(id: string, data: Record<string, unknown>, path: string, normalized: boolean, orgId: string): ResolvedLocation {
  const inactive = normalized
    ? data.isActive === false
    : data.active === false || data.isActive === false;
  if ((normalized ? data.orgId !== orgId : data.orgId !== undefined && data.orgId !== orgId) || inactive) {
    throw new StockServiceError('ORG_MISMATCH', `Location ${id} is not active in ${orgId}`);
  }
  const type = (normalized ? data.type : data.type === 'transit' ? 'IN_TRANSIT' : 'MAIN') as LocationType;
  if (!LOCATION_TYPES.includes(type)) {
    throw new StockServiceError('INVALID_REQUEST', `Location ${id} has an invalid type`);
  }
  return { id, type, path, normalized };
}
async function findLocation(db: Firestore, orgId: string, locationId: string): Promise<ResolvedLocation> {
  const systemType = SYSTEM_LOCATION_TYPES[locationId];
  if (systemType) return { id: locationId, type: systemType, path: null, normalized: true };
  for (const [name, normalized] of [['locations', true], ['warehouses', false]] as const) {
    const path = `${orgPath(orgId)}/${name}/${locationId}`;
    const snap = await getDoc(doc(db, path));
    if (snap.exists()) return parseLocation(snap.id, snap.data(), path, normalized, orgId);
  }
  for (const [name, normalized] of [['locations', true], ['warehouses', false]] as const) {
    const snap = await getDocs(query(collection(db, `${orgPath(orgId)}/${name}`), where('code', '==', locationId), limit(2)));
    if (snap.size > 1) throw new StockServiceError('INVALID_REQUEST', `Location code ${locationId} is ambiguous`);
    const match = snap.docs[0];
    if (match) return parseLocation(match.id, match.data(), `${orgPath(orgId)}/${name}/${match.id}`, normalized, orgId);
  }
  throw new StockServiceError('NOT_FOUND', `Location ${locationId} was not found in ${orgId}`);
}
async function normalizeMovementLocations(db: Firestore, items: StockMovementRequest[]) {
  const ids = new Set(items.flatMap((item) => [item.fromLocationId, item.toLocationId].filter(Boolean) as string[]));
  const byInput = new Map<string, ResolvedLocation>();
  await Promise.all([...ids].map(async (id) => byInput.set(id, await findLocation(db, items[0].orgId, id))));
  const locations = new Map<string, ResolvedLocation>();
  for (const location of byInput.values()) {
    const previous = locations.get(location.id);
    if (previous && previous.type !== location.type) {
      throw new StockServiceError('INVALID_REQUEST', `Location aliases disagree for ${location.id}`);
    }
    locations.set(location.id, location);
  }
  const requests = items.map((item) => ({
    ...item,
    fromLocationId: item.fromLocationId ? byInput.get(item.fromLocationId)!.id : item.fromLocationId,
    toLocationId: item.toLocationId ? byInput.get(item.toLocationId)!.id : item.toLocationId,
  }));
  for (const request of requests) validateMovement(request);
  return { requests, locations };
}
function validateMovement(request: StockMovementRequest): void {
  assertDocumentId(request.orgId, 'orgId');
  assertDocumentId(request.createdBy, 'createdBy');
  assertDocumentId(request.idempotencyKey, 'idempotencyKey');
  assertDocumentId(request.referenceDocId, 'referenceDocId');
  assertPositiveQty(request.qty);
  if (!request.sku || request.sku.length > 80 || !SKU_PATTERN.test(request.sku)) {
    throw new StockServiceError('INVALID_REQUEST', 'sku must be a valid SKU (1-80 characters)');
  }
  if (!TXN_TYPES.includes(request.txnType)) {
    throw new StockServiceError('INVALID_REQUEST', `Unsupported txnType: ${request.txnType}`);
  }
  if (![-1, 0, 1].includes(request.ownershipDelta ?? 0)) {
    throw new StockServiceError('INVALID_REQUEST', 'ownershipDelta must be -1, 0, or 1');
  }
  if (!request.reason?.trim() || request.reason.trim().length > 500) {
    throw new StockServiceError('INVALID_REQUEST', 'reason must contain 1-500 characters');
  }
  if (request.referenceDocType && request.referenceDocType.length > 80) {
    throw new StockServiceError('INVALID_REQUEST', 'referenceDocType must not exceed 80 characters');
  }
  if (request.unitCost !== undefined && (!Number.isSafeInteger(request.unitCost) || request.unitCost < 0)) {
    throw new StockServiceError('INVALID_QUANTITY', 'unitCost must be a non-negative safe integer (minor currency units)');
  }
  if (request.effectiveDate !== undefined &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(request.effectiveDate) || Number.isNaN(Date.parse(request.effectiveDate)))) {
    throw new StockServiceError('INVALID_REQUEST', 'effectiveDate must be an ISO calendar date');
  }
  const from = request.fromLocationId ?? null;
  const to = request.toLocationId ?? null;
  if (from) assertDocumentId(from, 'fromLocationId');
  if (to) assertDocumentId(to, 'toLocationId');
  if (from && from === to) {
    throw new StockServiceError('INVALID_REQUEST', 'fromLocationId and toLocationId must differ');
  }
  const shape = MOVEMENT_SHAPES[request.txnType];
  if (shape.from === 'required' && !from) {
    throw new StockServiceError('INVALID_REQUEST', `${request.txnType} requires fromLocationId`);
  }
  if (shape.from === 'forbidden' && from) {
    throw new StockServiceError('INVALID_REQUEST', `${request.txnType} forbids fromLocationId`);
  }
  if (shape.to === 'required' && !to) {
    throw new StockServiceError('INVALID_REQUEST', `${request.txnType} requires toLocationId`);
  }
  if (shape.to === 'forbidden' && to) {
    throw new StockServiceError('INVALID_REQUEST', `${request.txnType} forbids toLocationId`);
  }
  if (shape.from === 'either' && shape.to === 'either' && !from && !to) {
    throw new StockServiceError('INVALID_REQUEST', 'At least one location is required');
  }
  const ownership = request.ownershipDelta ?? 0;
  if (shape.ownership !== null && ownership !== shape.ownership) {
    throw new StockServiceError(
      'INVALID_REQUEST',
      `${request.txnType} requires ownershipDelta=${shape.ownership}`,
    );
  }
  if (request.txnType === 'STOCK_ADJUSTMENT' || request.txnType === 'INVENTORY_COUNT') {
    if (Boolean(from) === Boolean(to) || ownership !== (to ? 1 : -1)) {
      throw new StockServiceError(
        'INVALID_REQUEST',
        'Adjustments must be one-sided and change ownership toward the destination',
      );
    }
  }
  if (request.txnType === 'DAMAGE' && !to && ownership !== -1) {
    throw new StockServiceError('INVALID_REQUEST', 'Disposal damage requires ownershipDelta=-1');
  }
  if (request.txnType === 'DAMAGE' && to && ownership !== 0) {
    throw new StockServiceError('INVALID_REQUEST', 'Moving damaged stock requires ownershipDelta=0');
  }
  if (request.txnType === 'TRANSFER_OUT' && to !== 'IN_TRANSIT') {
    throw new StockServiceError('INVALID_REQUEST', 'TRANSFER_OUT must move stock to IN_TRANSIT');
  }
  if (request.txnType === 'TRANSFER_IN' && from !== 'IN_TRANSIT') {
    throw new StockServiceError('INVALID_REQUEST', 'TRANSFER_IN must move stock from IN_TRANSIT');
  }
  const released = request.reservedQtyReleased ?? 0;
  if (!Number.isSafeInteger(released) || released < 0 || released > request.qty) {
    throw new StockServiceError('INVALID_REQUEST', 'reservedQtyReleased must be between 0 and qty');
  }
  if (released > 0 && (request.txnType !== 'SALES_ISSUE' || !request.reservationId)) {
    throw new StockServiceError('INVALID_REQUEST', 'Only SALES_ISSUE with a reservationId can release reserved stock');
  }
  if (request.reservationId) {
    assertDocumentId(request.reservationId, 'reservationId');
    if (released <= 0) {
      throw new StockServiceError('INVALID_REQUEST', 'reservationId requires reservedQtyReleased > 0');
    }
  }
  if (request.txnType === 'REVERSAL') {
    if (!request.reversalOfLedgerId) {
      throw new StockServiceError('INVALID_REQUEST', 'REVERSAL requires reversalOfLedgerId');
    }
    assertDocumentId(request.reversalOfLedgerId, 'reversalOfLedgerId');
    if (request.reversalOfLedgerId !== request.referenceDocId || request.referenceDocType !== 'STOCK_LEDGER') {
      throw new StockServiceError('INVALID_REQUEST', 'REVERSAL must reference the original stockLedger entry');
    }
  } else if (request.reversalOfLedgerId) {
    throw new StockServiceError('INVALID_REQUEST', 'reversalOfLedgerId is only valid for REVERSAL');
  }
  if (APPROVAL_REQUIRED.includes(request.txnType)) {
    if (!request.approvedBy) {
      throw new StockServiceError('APPROVAL_REQUIRED', `${request.txnType} requires approvedBy`);
    }
    assertDocumentId(request.approvedBy, 'approvedBy');
    if (request.approvedBy === request.createdBy) {
      throw new StockServiceError('APPROVAL_REQUIRED', 'Approver must differ from the actor');
    }
  }
}
function requestFingerprint(request: StockMovementRequest): string {
  return JSON.stringify({
    orgId: request.orgId,
    txnType: request.txnType,
    sku: request.sku,
    qty: request.qty,
    fromLocationId: request.fromLocationId ?? null,
    toLocationId: request.toLocationId ?? null,
    ownershipDelta: request.ownershipDelta ?? 0,
    unitCost: request.unitCost ?? null,
    referenceDocType: request.referenceDocType ?? null,
    referenceDocId: request.referenceDocId,
    reversalOfLedgerId: request.reversalOfLedgerId ?? null,
    reservationId: request.reservationId ?? null,
    reservedQtyReleased: request.reservedQtyReleased ?? 0,
    reason: request.reason.trim(),
    createdBy: request.createdBy,
    approvedBy: request.approvedBy ?? null,
    countedBy: request.countedBy ?? null,
    verifiedBy: request.verifiedBy ?? null,
    effectiveDate: request.effectiveDate ?? null,
  });
}
function groupMovements(requests: StockMovementRequest[]): MovementGroup[] {
  const groups = new Map<string, MovementGroup>();
  for (const request of requests) {
    const key = JSON.stringify([
      request.txnType,
      request.sku,
      request.fromLocationId ?? null,
      request.toLocationId ?? null,
      request.ownershipDelta ?? 0,
      request.referenceDocType ?? null,
      request.referenceDocId,
      request.reversalOfLedgerId ?? null,
      request.reservationId ?? null,
      request.reservedQtyReleased ?? 0,
      request.createdBy,
      request.approvedBy ?? null,
      request.countedBy ?? null,
      request.verifiedBy ?? null,
      request.effectiveDate ?? null,
    ]);
    const existing = groups.get(key);
    if (existing) {
      existing.requests.push(request);
      existing.qty += request.qty;
      existing.reservedQtyReleased += request.reservedQtyReleased ?? 0;
    } else {
      groups.set(key, {
        key,
        requests: [request],
        ledgerId: createId(),
        primaryIdempotencyKey: request.idempotencyKey,
        qty: request.qty,
        reservedQtyReleased: request.reservedQtyReleased ?? 0,
        unitCost: request.unitCost,
        reason: request.reason.trim(),
      });
    }
  }
  const result = [...groups.values()];
  for (const group of result) {
    const groupTxnType = group.requests[0].txnType;
    if (!group.requests.every((r) => r.txnType === groupTxnType)) {
      throw new StockServiceError('INVALID_REQUEST', 'Movement group contains mixed txnType values');
    }
    const reasons = [...new Set(group.requests.map((r) => r.reason.trim()))];
    group.reason = reasons.join('; ');
    if (group.reason.length > 500) {
      throw new StockServiceError('INVALID_REQUEST', 'Aggregated movement reason exceeds 500 characters');
    }
    const costLines = group.requests.filter((r) => r.unitCost !== undefined);
    if (costLines.length === group.requests.length) {
      const weightedTotal = costLines.reduce((sum, r) => sum + (r.unitCost ?? 0) * r.qty, 0);
      if (!Number.isSafeInteger(weightedTotal)) {
        throw new StockServiceError('INVALID_QUANTITY', 'Aggregated unitCost exceeds safe integer limits');
      }
      group.unitCost = normalizeIntDelta(Math.round(weightedTotal / group.qty), 'unitCost');
    } else {
      group.unitCost = undefined;
    }
    if (!Number.isSafeInteger(group.qty)) {
      throw new StockServiceError('INVALID_QUANTITY', 'Aggregated movement exceeds safe numeric limits');
    }
  }
  const balanceOwners = new Map<string, MovementGroup>();
  const reservationOwners = new Map<string, MovementGroup>();
  for (const group of result) {
    const request = group.requests[0];
    const locations = [request.fromLocationId, request.toLocationId].filter(Boolean) as string[];
    for (const locationId of locations) {
      const balanceKey = inventoryBalanceId(request.sku, locationId);
      const owner = balanceOwners.get(balanceKey);
      if (owner && owner !== group) {
        throw new StockServiceError(
          'INVALID_REQUEST',
          `Multiple movements affect ${balanceKey}; aggregate them before posting`,
        );
      }
      balanceOwners.set(balanceKey, group);
    }
    if (request.reservationId) {
      const owner = reservationOwners.get(request.reservationId);
      if (owner && owner !== group) {
        throw new StockServiceError('INVALID_REQUEST', 'A reservation can only be released once per transaction');
      }
      reservationOwners.set(request.reservationId, group);
    }
  }
  return result;
}
function validateBalance(data: Record<string, unknown>, orgId: string, sku: string, locationId: string): void {
  const physical = data.physicalQty;
  const reserved = data.reservedQty;
  const available = data.availableQty;
  const inTransit = data.inTransitQty;
  if (data.orgId !== orgId || data.sku !== sku || data.locationId !== locationId) {
    throw new StockServiceError('ORG_MISMATCH', `Balance identity mismatch for ${sku} at ${locationId}`);
  }
  if (data.schemaVersion !== 1 || !LOCATION_TYPES.includes(data.locationType as LocationType) ||
      typeof data.lastLedgerId !== 'string' ||
      inTransit !== (data.locationType === 'IN_TRANSIT' ? physical : 0) ||
      ![physical, reserved, available, inTransit].every((v) => Number.isSafeInteger(v) && (v as number) >= 0) ||
      available !== (physical as number) - (reserved as number)) {
    throw new StockServiceError('CORRUPT_BALANCE', `Balance for ${sku} at ${locationId} is corrupt`);
  }
}
/**
 * Post one movement. A successful retry with the same idempotency key and
 * payload returns the original ledger ID; key reuse with a different payload fails.
 */
export async function postStockMovement(
  db: Firestore,
  request: StockMovementRequest,
): Promise<string> {
  const [ledgerId] = await postBatchStockMovements(db, [request]);
  return ledgerId;
}
/** Post all lines atomically. Duplicate SKU/location lines are aggregated. */
export async function postBatchStockMovements(
  db: Firestore,
  rawItems: StockMovementRequest[],
): Promise<string[]> {
  if (rawItems.length === 0) return [];
  for (const item of rawItems) validateMovement(item);
  const first = rawItems[0];
  for (const item of rawItems) {
    if (item.orgId !== first.orgId || item.createdBy !== first.createdBy ||
        item.txnType !== first.txnType || item.referenceDocId !== first.referenceDocId ||
        (item.referenceDocType ?? null) !== (first.referenceDocType ?? null) ||
        (item.approvedBy ?? null) !== (first.approvedBy ?? null)) {
      throw new StockServiceError(
        'INVALID_REQUEST',
        'A batch must share orgId, actor, txnType, reference, and approver',
      );
    }
  }
  const normalized = await normalizeMovementLocations(db, rawItems);
  const items = normalized.requests;
  const groups = groupMovements(items);
  const aliases: AliasEntry[] = [];
  const aliasByKey = new Map<string, AliasEntry>();
  for (const group of groups) {
    for (const request of group.requests) {
      const fingerprint = requestFingerprint(request);
      const existing = aliasByKey.get(request.idempotencyKey);
      if (existing && existing.fingerprint !== fingerprint) {
        throw new StockServiceError('IDEMPOTENCY_CONFLICT', 'Idempotency key was reused with a different payload');
      }
      if (!existing) {
        const alias = { key: request.idempotencyKey, fingerprint, group };
        aliases.push(alias);
        aliasByKey.set(request.idempotencyKey, alias);
      }
    }
  }
  const skus = new Set(groups.map((g) => g.requests[0].sku));
  const locations = new Set(groups.flatMap((g) =>
    [g.requests[0].fromLocationId, g.requests[0].toLocationId].filter(Boolean) as string[],
  ));
  const balanceKeys = new Set(groups.flatMap((g) => {
    const request = g.requests[0];
    return [request.fromLocationId, request.toLocationId]
      .filter(Boolean)
      .map((locationId) => inventoryBalanceId(request.sku, locationId as string));
  }));
  const reservationIds = new Set(groups
    .map((g) => g.requests[0].reservationId)
    .filter((id): id is string => Boolean(id)));
  if (groups.length > MAX_MOVEMENTS_PER_TXN) {
    throw new StockServiceError(
      'TRANSACTION_LIMIT',
      `Batch has ${groups.length} distinct movement groups, exceeding the safe limit of ${MAX_MOVEMENTS_PER_TXN} movements per transaction (Firestore Rules ${MAX_RULES_ACCESS_CALLS} access-call budget). Split into chunks of <=${MAX_MOVEMENTS_PER_TXN} movements or use postChunkedStockMovements().`,
    );
  }
  const estimatedRulesCalls = estimateRulesAccessCalls(groups);
  if (estimatedRulesCalls > MAX_RULES_ACCESS_CALLS) {
    throw new StockServiceError(
      'TRANSACTION_LIMIT',
      `Batch requires ~${estimatedRulesCalls} Firestore Rules access calls, exceeding the safe limit ${MAX_RULES_ACCESS_CALLS}. Use postChunkedStockMovements() to split into smaller chunks.`,
    );
  }
  const estimatedDocs =
    aliases.length * 2 + skus.size + locations.size * 2 + balanceKeys.size * 2 +
    reservationIds.size * 2 + groups.length;
  if (estimatedDocs > MAX_TXN_DOCS) {
    throw new StockServiceError(
      'TRANSACTION_LIMIT',
      `Estimated ${estimatedDocs} document operations exceed the safe limit ${MAX_TXN_DOCS}`,
    );
  }
  let resultByKey = new Map<string, string>();
  for (let attempt = 0; attempt <= MAX_CONTENTION_RETRIES; attempt++) {
    let callbackCompleted = false;
    try {
      resultByKey = await runTransaction(db, async (txn) => {
    // Reset completion flag and use a fresh per-attempt map so neither internal
    // Firebase MVCC retries nor outer contention retries retain stale state.
    callbackCompleted = false;
    const txnResultByKey = new Map<string, string>();
    // All reads happen before any write so Firestore can retry safely on conflicts.
    const idemSnaps = await Promise.all(aliases.map((alias) =>
      txn.get(doc(db, idempotencyPath(first.orgId, alias.key))),
    ));
    const idemByKey = new Map<string, Record<string, unknown>>();
    aliases.forEach((alias, index) => {
      const snap = idemSnaps[index];
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.requestFingerprint !== alias.fingerprint || data.orgId !== first.orgId) {
        throw new StockServiceError('IDEMPOTENCY_CONFLICT', `Idempotency conflict for ${alias.key}`);
      }
      if (typeof data.docId !== 'string' || !data.docId) {
        throw new StockServiceError('IDEMPOTENCY_CONFLICT', `Idempotency record ${alias.key} has no result`);
      }
      idemByKey.set(alias.key, data);
      txnResultByKey.set(alias.key, data.docId);
    });
    const pendingGroups: MovementGroup[] = [];
    for (const group of groups) {
      const keys = [...new Set(group.requests.map((r) => r.idempotencyKey))];
      const existingIds = keys.map((key) => idemByKey.get(key)?.docId as string | undefined);
      const existingCount = existingIds.filter(Boolean).length;
      if (existingCount === keys.length) {
        if (new Set(existingIds).size !== 1) {
          throw new StockServiceError('IDEMPOTENCY_CONFLICT', 'Aliases for one movement resolve to different ledger IDs');
        }
      } else if (existingCount > 0) {
        throw new StockServiceError('IDEMPOTENCY_CONFLICT', 'Only part of an atomic movement was already recorded');
      } else {
        pendingGroups.push(group);
      }
    }
    if (pendingGroups.length === 0) {
      callbackCompleted = true;
      return txnResultByKey;
    }
    const productSnaps = await Promise.all([...skus].map((sku) =>
      txn.get(doc(db, `${orgPath(first.orgId)}/products/${sku}`)),
    ));
    [...skus].forEach((sku, index) => {
      const snap = productSnaps[index];
      if (!snap.exists()) {
        throw new StockServiceError('NOT_FOUND', `Product ${sku} was not found in ${first.orgId}`);
      }
      const data = snap.data();
      if ((data.orgId !== undefined && data.orgId !== first.orgId) ||
          (data.sku !== undefined && data.sku !== sku)) {
        throw new StockServiceError('ORG_MISMATCH', `Product ${sku} does not belong to ${first.orgId}`);
      }
    });
    const locationTypes = new Map<string, LocationType>();
    await Promise.all([...normalized.locations.values()].map(async (location) => {
      if (!location.path) {
        locationTypes.set(location.id, location.type);
        return;
      }
      const snap = await txn.get(doc(db, location.path));
      if (!snap.exists()) throw new StockServiceError('NOT_FOUND', `Location ${location.id} no longer exists`);
      locationTypes.set(location.id, parseLocation(location.id, snap.data(), location.path, location.normalized, first.orgId).type);
    }));
    for (const group of pendingGroups) {
      const request = group.requests[0];
      const fromType = request.fromLocationId ? locationTypes.get(request.fromLocationId) : null;
      const toType = request.toLocationId ? locationTypes.get(request.toLocationId) : null;
      if (request.txnType === 'CONSIGNMENT_OUT' && toType !== 'STORE') {
        throw new StockServiceError('INVALID_REQUEST', 'CONSIGNMENT_OUT requires a STORE destination');
      }
      if (request.txnType === 'CONSIGNMENT_RETURN' && fromType !== 'STORE') {
        throw new StockServiceError('INVALID_REQUEST', 'CONSIGNMENT_RETURN requires a STORE source');
      }
      if (request.txnType === 'DAMAGE' && toType && !['DAMAGED', 'QC'].includes(toType)) {
        throw new StockServiceError('INVALID_REQUEST', 'DAMAGE destination must be DAMAGED or QC');
      }
    }
    const reservationSnaps = await Promise.all([...reservationIds].map((reservationId) =>
      txn.get(doc(db, reservationPath(first.orgId, reservationId))),
    ));
    const reservationById = new Map<string, StockReservation>();
    const releaseByReservation = new Map<string, number>();
    [...reservationIds].forEach((reservationId, index) => {
      const snap = reservationSnaps[index];
      if (!snap.exists()) {
        throw new StockServiceError('RESERVATION_CONFLICT', `Reservation ${reservationId} was not found`);
      }
      const data = snap.data() as StockReservation;
      if (data.orgId !== first.orgId || !['ACTIVE', 'PARTIALLY_RELEASED'].includes(data.status)) {
        throw new StockServiceError('RESERVATION_CONFLICT', `Reservation ${reservationId} is not active`);
      }
      reservationById.set(reservationId, data);
      releaseByReservation.set(reservationId, 0);
    });
    for (const group of pendingGroups) {
      const request = group.requests[0];
      if (!request.reservationId) continue;
      const reservation = reservationById.get(request.reservationId)!;
      if (reservation.sku !== request.sku || reservation.locationId !== request.fromLocationId) {
        throw new StockServiceError('RESERVATION_CONFLICT', 'Reservation SKU/location does not match the issue');
      }
      releaseByReservation.set(
        request.reservationId,
        (releaseByReservation.get(request.reservationId) ?? 0) + group.reservedQtyReleased,
      );
    }
    for (const [reservationId, releaseQty] of releaseByReservation) {
      const reservation = reservationById.get(reservationId)!;
      const remaining = reservation.qty - (reservation.releasedQty ?? 0);
      if (releaseQty > remaining) {
        throw new StockServiceError('RESERVATION_CONFLICT', `Reservation ${reservationId} has only ${remaining} remaining`);
      }
    }
    const balanceRefs = new Map<string, ReturnType<typeof doc>>();
    for (const group of pendingGroups) {
      const request = group.requests[0];
      for (const locationId of [request.fromLocationId, request.toLocationId]) {
        if (!locationId) continue;
        const key = inventoryBalanceId(request.sku, locationId);
        if (!balanceRefs.has(key)) {
          balanceRefs.set(key, doc(db, balancePath(first.orgId, request.sku, locationId)));
        }
      }
    }
    const balanceSnaps = await Promise.all([...balanceRefs.values()].map((ref) => txn.get(ref)));
    const balanceByKey = new Map<string, { exists: boolean; data: Record<string, unknown> }>();
    [...balanceRefs.keys()].forEach((key, index) => {
      const snap = balanceSnaps[index];
      if (snap.exists()) {
        const data = snap.data();
        const separator = key.indexOf('__');
        validateBalance(data, first.orgId, key.slice(0, separator), key.slice(separator + 2));
        balanceByKey.set(key, { exists: true, data });
      } else {
        balanceByKey.set(key, { exists: false, data: {} });
      }
    });
    const changes = new Map<string, BalanceChange>();
    for (const group of pendingGroups) {
      const request = group.requests[0];
      for (const locationId of [request.fromLocationId, request.toLocationId]) {
        if (!locationId) continue;
        const key = inventoryBalanceId(request.sku, locationId);
        const current = balanceByKey.get(key)!;
        const locationType = locationTypes.get(locationId)!;
        if (current.exists && current.data.locationType !== locationType) {
          throw new StockServiceError('CORRUPT_BALANCE', `Location type changed for ${key}`);
        }
        const oldPhysical = current.exists ? current.data.physicalQty as number : 0;
        const oldReserved = current.exists ? current.data.reservedQty as number : 0;
        const oldAvailable = current.exists ? current.data.availableQty as number : 0;
        const physicalDelta = normalizeIntDelta(
          (request.toLocationId === locationId ? group.qty : 0) -
          (request.fromLocationId === locationId ? group.qty : 0),
          'physicalDelta',
        );
        const reservedDelta = normalizeIntDelta(
          request.fromLocationId === locationId && group.reservedQtyReleased > 0
            ? -group.reservedQtyReleased
            : 0,
          'reservedDelta',
        );
        const newPhysical = normalizeIntDelta(oldPhysical + physicalDelta, 'newPhysical');
        const newReserved = normalizeIntDelta(oldReserved + reservedDelta, 'newReserved');
        const newAvailable = normalizeIntDelta(newPhysical - newReserved, 'newAvailable');
        if (newPhysical < 0 || newReserved < 0) {
          throw new StockServiceError('NEGATIVE_STOCK', `Movement would make ${key} negative`);
        }
        if (newAvailable < 0) {
          throw new StockServiceError(
            'INSUFFICIENT_STOCK',
            `Insufficient available stock for ${key}: available=${oldAvailable}, requested=${group.qty}`,
          );
        }
        changes.set(key, {
          sku: request.sku,
          locationId,
          locationType,
          exists: current.exists,
          oldPhysical,
          oldReserved,
          oldAvailable,
          oldLastSaleAt: current.data.lastSaleAt,
          physicalDelta,
          reservedDelta,
          newPhysical,
          newReserved,
          newAvailable,
          newInTransit: locationType === 'IN_TRANSIT' ? newPhysical : 0,
          group,
        });
      }
    }
    const now = serverTimestamp();
    for (const group of pendingGroups) {
      const request = group.requests[0];
      const entry = compact({
        schemaVersion: 1,
        orgId: first.orgId,
        ledgerId: group.ledgerId,
        idempotencyKey: group.primaryIdempotencyKey,
        txnType: request.txnType,
        sku: request.sku,
        qty: normalizeIntDelta(group.qty, 'qty'),
        fromLocationId: request.fromLocationId ?? null,
        toLocationId: request.toLocationId ?? null,
        ownershipDelta: normalizeIntDelta(request.ownershipDelta ?? 0, 'ownershipDelta'),
        unitCost: group.unitCost !== undefined ? normalizeIntDelta(group.unitCost, 'unitCost') : undefined,
        referenceDocType: request.referenceDocType,
        referenceDocId: request.referenceDocId,
        reversalOfLedgerId: request.reversalOfLedgerId,
        reservationId: request.reservationId,
        reservedQtyReleased: normalizeIntDelta(group.reservedQtyReleased, 'reservedQtyReleased'),
        sourceLineCount: normalizeIntDelta(group.requests.length, 'sourceLineCount'),
        reason: group.reason,
        status: 'POSTED',
        createdBy: request.createdBy,
        approvedBy: request.approvedBy,
        approvedAt: request.approvedBy ? now : undefined,
        countedBy: request.countedBy,
        verifiedBy: request.verifiedBy,
        effectiveDate: request.effectiveDate,
        createdAt: now,
      });
      txn.set(doc(db, ledgerPath(first.orgId, group.ledgerId)), entry);
    }
    for (const alias of aliases) {
      const group = alias.group;
      if (!pendingGroups.includes(group)) continue;
      txn.set(doc(db, idempotencyPath(first.orgId, alias.key)), {
        schemaVersion: 1,
        orgId: first.orgId,
        key: alias.key,
        action: group.requests[0].txnType,
        docId: group.ledgerId,
        requestFingerprint: alias.fingerprint,
        createdBy: group.requests[0].createdBy,
        createdAt: now,
      });
      txnResultByKey.set(alias.key, group.ledgerId);
    }
    for (const change of changes.values()) {
      const ref = balanceRefs.get(inventoryBalanceId(change.sku, change.locationId))!;
      const isSalesIssueFrom =
        change.group.requests[0].txnType === 'SALES_ISSUE' &&
        change.group.requests[0].fromLocationId === change.locationId;
      const updatedBy = change.group.requests[0].approvedBy ?? first.createdBy;
      if (change.exists) {
        const physicalDelta = normalizeIntDelta(change.physicalDelta, 'physicalDelta');
        const reservedDelta = normalizeIntDelta(change.reservedDelta, 'reservedDelta');
        const availableDelta = normalizeIntDelta(physicalDelta - reservedDelta, 'availableDelta');
        const inTransitDelta = normalizeIntDelta(
          change.locationType === 'IN_TRANSIT' ? physicalDelta : 0,
          'inTransitDelta',
        );
        const payload = compact({
          physicalQty: physicalDelta !== 0 ? increment(physicalDelta) : undefined,
          reservedQty: reservedDelta !== 0 ? increment(reservedDelta) : undefined,
          availableQty: availableDelta !== 0 ? increment(availableDelta) : undefined,
          inTransitQty: inTransitDelta !== 0 ? increment(inTransitDelta) : undefined,
          lastLedgerId: change.group.ledgerId,
          lastSaleAt: isSalesIssueFrom ? now : undefined,
          lastMovementAt: now,
          updatedAt: now,
          updatedBy,
        });
        txn.update(ref, payload);
      } else {
        const payload = compact({
          schemaVersion: 1,
          orgId: first.orgId,
          sku: change.sku,
          locationId: change.locationId,
          locationType: change.locationType,
          physicalQty: normalizeIntDelta(change.newPhysical, 'physicalQty'),
          reservedQty: normalizeIntDelta(change.newReserved, 'reservedQty'),
          availableQty: normalizeIntDelta(change.newAvailable, 'availableQty'),
          inTransitQty: normalizeIntDelta(change.newInTransit, 'inTransitQty'),
          lastLedgerId: change.group.ledgerId,
          lastSaleAt: isSalesIssueFrom ? now : undefined,
          locationEnteredAt: now,
          lastMovementAt: now,
          updatedAt: now,
          updatedBy,
        });
        txn.set(ref, payload);
      }
    }
    for (const [reservationId, releaseQty] of releaseByReservation) {
      if (releaseQty <= 0) continue;
      const reservation = reservationById.get(reservationId)!;
      const group = pendingGroups.find((g) => g.requests[0].reservationId === reservationId)!;
      const releasedQty = normalizeIntDelta((reservation.releasedQty ?? 0) + releaseQty, 'releasedQty');
      txn.update(doc(db, reservationPath(first.orgId, reservationId)), {
        releasedQty,
        status: releasedQty === reservation.qty ? 'RELEASED' : 'PARTIALLY_RELEASED',
        releasedBy: first.createdBy,
        releasedAt: now,
        lastReleaseLedgerId: group.ledgerId,
      });
    }
        callbackCompleted = true;
        return txnResultByKey;
      });
      break;
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      // INTERIM (see ADR-001): Firestore Emulator evaluates Security Rules against current state
      // before MVCC ABORTED conflict checks. When a concurrent writer mutates a balance between
      // txn.get() and commit(), Rules can reject the stale commit with permission-denied instead
      // of aborted. Retry so the next attempt reads fresh balances and either commits or throws
      // INSUFFICIENT_STOCK/NEGATIVE_STOCK; throw CONTENTION_RETRY_EXHAUSTED if retries run out.
      if (callbackCompleted && code === 'permission-denied') {
        if (attempt < MAX_CONTENTION_RETRIES) {
          contentionRetryStats.retries += 1;
          console.warn(
            `[stockService] Contention retry ${attempt + 1}/${MAX_CONTENTION_RETRIES} (org=${first.orgId}, ref=${first.referenceDocId}, groups=${groups.length})`,
          );
          resultByKey.clear();
          continue;
        }
        contentionRetryStats.exhausted += 1;
        console.warn(
          `[stockService] Contention retries exhausted (${MAX_CONTENTION_RETRIES}) (org=${first.orgId}, ref=${first.referenceDocId}, groups=${groups.length})`,
        );
        throw new StockServiceError(
          'CONTENTION_RETRY_EXHAUSTED',
          `Transaction contention retry limit (${MAX_CONTENTION_RETRIES}) exhausted for reference ${first.referenceDocId}`,
        );
      }
      throw error;
    }
  }
  return items.map((item) => resultByKey.get(item.idempotencyKey)!);
}
/** Reserve available stock without creating a physical ledger movement. */
export async function reserveStock(db: Firestore, orgId: string, sku: string, locationId: string, qty: number, orderId: string, createdBy: string): Promise<void> {
  assertDocumentId(orgId, 'orgId');
  assertDocumentId(sku, 'sku');
  assertDocumentId(locationId, 'locationId');
  assertDocumentId(orderId, 'orderId');
  assertDocumentId(createdBy, 'createdBy');
  assertPositiveQty(qty);
  const location = await findLocation(db, orgId, locationId);
  if (!['MAIN', 'WHOLESALE', 'RETAIL_LIVE', 'STORE'].includes(location.type)) {
    throw new StockServiceError('INVALID_REQUEST', 'Stock cannot be reserved at this location type');
  }
  locationId = location.id;
  const reservationId = buildReservationId(orgId, orderId, sku, locationId);
  assertDocumentId(reservationId, 'reservationId');
  const idemKey = reservationId;
  const fingerprint = JSON.stringify({ orgId, sku, locationId, qty, orderId, createdBy });
  const balRef = doc(db, balancePath(orgId, sku, locationId));
  const reservationRef = doc(db, reservationPath(orgId, reservationId));
  const idemRef = doc(db, idempotencyPath(orgId, idemKey));
  await runTransaction(db, async (txn) => {
    const [idemSnap, reservationSnap, balSnap] = await Promise.all([
      txn.get(idemRef), txn.get(reservationRef), txn.get(balRef),
    ]);
    if (idemSnap.exists()) {
      const data = idemSnap.data();
      if (data.requestFingerprint !== fingerprint || data.orgId !== orgId) {
        throw new StockServiceError('IDEMPOTENCY_CONFLICT', 'Reservation key was reused with a different payload');
      }
      return;
    }
    if (reservationSnap.exists()) {
      throw new StockServiceError('RESERVATION_CONFLICT', `Reservation ${reservationId} already exists`);
    }
    const productSnap = await txn.get(doc(db, `${orgPath(orgId)}/products/${sku}`));
    if (!productSnap.exists()) throw new StockServiceError('NOT_FOUND', `Product ${sku} was not found in ${orgId}`);
    const product = productSnap.data();
    if ((product.orgId !== undefined && product.orgId !== orgId) ||
        (product.sku !== undefined && product.sku !== sku)) {
      throw new StockServiceError('ORG_MISMATCH', `Product ${sku} does not belong to ${orgId}`);
    }
    if (location.path) {
      const locationSnap = await txn.get(doc(db, location.path));
      if (!locationSnap.exists()) throw new StockServiceError('NOT_FOUND', `Location ${locationId} no longer exists`);
      parseLocation(locationId, locationSnap.data(), location.path, location.normalized, orgId);
    }
    if (!balSnap.exists()) {
      throw new StockServiceError('INSUFFICIENT_STOCK', `No balance for ${sku} at ${locationId}`);
    }
    const data = balSnap.data();
    validateBalance(data, orgId, sku, locationId);
    if ((data.availableQty as number) < qty) {
      throw new StockServiceError('INSUFFICIENT_STOCK', `Available=${data.availableQty}, requested=${qty}`);
    }
    const now = serverTimestamp();
    const newReserved = normalizeIntDelta((data.reservedQty as number) + qty, 'reservedQty');
    const newAvailable = normalizeIntDelta((data.physicalQty as number) - newReserved, 'availableQty');
    txn.update(balRef, {
      reservedQty: newReserved,
      availableQty: newAvailable,
      lastReservationId: reservationId,
      updatedAt: now,
      updatedBy: createdBy,
    });
    txn.set(reservationRef, {
      schemaVersion: 1,
      orgId,
      reservationId,
      orderId,
      sku,
      locationId,
      qty: normalizeIntDelta(qty, 'qty'),
      releasedQty: 0,
      status: 'ACTIVE',
      createdBy,
      createdAt: now,
    });
    txn.set(idemRef, {
      schemaVersion: 1,
      orgId,
      key: idemKey,
      action: 'RESERVE',
      docId: reservationId,
      requestFingerprint: fingerprint,
      createdBy,
      createdAt: now,
    });
  });
}
/** Release the full remaining quantity of a reservation. */
export async function releaseReservation(db: Firestore, orgId: string, sku: string, locationId: string, qty: number, orderId: string, createdBy: string): Promise<void> {
  assertDocumentId(orgId, 'orgId');
  assertDocumentId(sku, 'sku');
  assertDocumentId(locationId, 'locationId');
  assertDocumentId(orderId, 'orderId');
  assertDocumentId(createdBy, 'createdBy');
  assertPositiveQty(qty);
  locationId = (await findLocation(db, orgId, locationId)).id;
  const reservationId = buildReservationId(orgId, orderId, sku, locationId);
  const idemKey = `RELEASE_${reservationId}`;
  assertDocumentId(idemKey, 'idempotencyKey');
  const fingerprint = JSON.stringify({ orgId, sku, locationId, qty, orderId, createdBy });
  const reservationRef = doc(db, reservationPath(orgId, reservationId));
  const idemRef = doc(db, idempotencyPath(orgId, idemKey));
  const balRef = doc(db, balancePath(orgId, sku, locationId));
  await runTransaction(db, async (txn) => {
    const [idemSnap, reservationSnap, balSnap] = await Promise.all([
      txn.get(idemRef), txn.get(reservationRef), txn.get(balRef),
    ]);
    if (idemSnap.exists()) {
      const data = idemSnap.data();
      if (data.requestFingerprint !== fingerprint || data.orgId !== orgId) {
        throw new StockServiceError('IDEMPOTENCY_CONFLICT', 'Release key was reused with a different payload');
      }
      return;
    }
    if (!reservationSnap.exists()) {
      throw new StockServiceError('RESERVATION_CONFLICT', `Reservation ${reservationId} was not found`);
    }
    const reservation = reservationSnap.data() as StockReservation;
    if (reservation.orgId !== orgId || reservation.sku !== sku || reservation.locationId !== locationId ||
        !['ACTIVE', 'PARTIALLY_RELEASED'].includes(reservation.status)) {
      throw new StockServiceError('RESERVATION_CONFLICT', 'Reservation does not match or is already released');
    }
    const remaining = reservation.qty - (reservation.releasedQty ?? 0);
    if (qty !== remaining) {
      throw new StockServiceError('INVALID_QUANTITY', `Release must equal the remaining quantity ${remaining}`);
    }
    if (!balSnap.exists()) {
      throw new StockServiceError('CORRUPT_BALANCE', 'Reserved balance is missing');
    }
    const data = balSnap.data();
    validateBalance(data, orgId, sku, locationId);
    if ((data.reservedQty as number) < qty) {
      throw new StockServiceError('CORRUPT_BALANCE', 'Reserved quantity is lower than the reservation');
    }
    const now = serverTimestamp();
    const newReserved = normalizeIntDelta((data.reservedQty as number) - qty, 'reservedQty');
    const newAvailable = normalizeIntDelta((data.physicalQty as number) - newReserved, 'availableQty');
    txn.update(balRef, {
      reservedQty: newReserved,
      availableQty: newAvailable,
      lastReservationId: reservationId,
      updatedAt: now,
      updatedBy: createdBy,
    });
    txn.update(reservationRef, {
      releasedQty: normalizeIntDelta(reservation.qty, 'releasedQty'),
      status: 'RELEASED',
      releasedBy: createdBy,
      releasedAt: now,
    });
    txn.set(idemRef, {
      schemaVersion: 1,
      orgId,
      key: idemKey,
      action: 'RELEASE',
      docId: reservationId,
      requestFingerprint: fingerprint,
      createdBy,
      createdAt: now,
    });
  });
}
/** Create an approved, equal-and-opposite ledger movement. */
export async function postReversal(db: Firestore, orgId: string, originalLedgerId: string, reason: string, createdBy: string, approvedBy: string): Promise<string> {
  assertDocumentId(orgId, 'orgId');
  assertDocumentId(originalLedgerId, 'originalLedgerId');
  assertDocumentId(createdBy, 'createdBy');
  assertDocumentId(approvedBy, 'approvedBy');
  if (!reason?.trim() || reason.trim().length > 300) {
    throw new StockServiceError('INVALID_REQUEST', 'Reversal reason must contain 1-300 characters');
  }
  if (createdBy === approvedBy) {
    throw new StockServiceError('APPROVAL_REQUIRED', 'Approver must differ from the actor');
  }
  const originalSnap = await getDoc(doc(db, ledgerPath(orgId, originalLedgerId)));
  if (!originalSnap.exists()) {
    throw new StockServiceError('NOT_FOUND', `stockLedger entry ${originalLedgerId} was not found`);
  }
  const original = originalSnap.data() as StockLedgerEntry;
  if (original.schemaVersion !== 1 || original.ledgerId !== originalLedgerId ||
      original.orgId !== orgId || original.status !== 'POSTED') {
    throw new StockServiceError('ORG_MISMATCH', 'Original ledger entry is not a posted entry in this organization');
  }
  if (original.txnType === 'REVERSAL') {
    throw new StockServiceError('INVALID_REQUEST', 'A reversal cannot itself be reversed');
  }
  if ((original.reservedQtyReleased ?? 0) > 0) {
    throw new StockServiceError('RESERVATION_CONFLICT', 'Reservation-backed issues require an approved adjustment, not a simple reversal');
  }
  return postStockMovement(db, {
    orgId,
    txnType: 'REVERSAL',
    sku: original.sku,
    qty: original.qty,
    fromLocationId: original.toLocationId,
    toLocationId: original.fromLocationId,
    ownershipDelta: (original.ownershipDelta === 1 ? -1 : original.ownershipDelta === -1 ? 1 : 0) as -1 | 0 | 1,
    referenceDocType: 'STOCK_LEDGER',
    referenceDocId: originalLedgerId,
    reversalOfLedgerId: originalLedgerId,
    reason: `Reversal of ${originalLedgerId}: ${reason.trim()}`,
    idempotencyKey: `REVERSAL_${originalLedgerId}`,
    createdBy,
    approvedBy,
  });
}
function toDate(value: unknown): unknown {
  return value instanceof Timestamp ? value.toDate() : value;
}
/** Read one current balance. Returns null when no movement has created it yet. */
export async function getInventoryBalance(
  db: Firestore,
  orgId: string,
  sku: string,
  locationId: string,
): Promise<InventoryBalance | null> {
  assertDocumentId(orgId, 'orgId');
  assertDocumentId(sku, 'sku');
  assertDocumentId(locationId, 'locationId');
  locationId = (await findLocation(db, orgId, locationId)).id;
  const snap = await getDoc(doc(db, balancePath(orgId, sku, locationId)));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...data,
    lastSaleAt: toDate(data.lastSaleAt),
    locationEnteredAt: toDate(data.locationEnteredAt),
    lastMovementAt: toDate(data.lastMovementAt),
    updatedAt: toDate(data.updatedAt),
  } as InventoryBalance;
}
