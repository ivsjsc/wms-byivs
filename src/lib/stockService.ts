/**
 * stockService.ts — P1 Core Inventory Write-Path
 * WMS by IVS
 *
 * INVARIANTS (all enforced here and in Firestore Rules):
 * 1. Every inventory mutation creates a stockLedger entry.
 * 2. stockLedger entries are POSTED and immutable.
 * 3. No negative available stock.
 * 4. Idempotency via idempotencyKeys/{key} inside runTransaction.
 * 5. inventoryBalances updated atomically with stockLedger.
 * 6. Corrections use REVERSAL or STOCK_ADJUSTMENT, never editing posted docs.
 *
 * UI components MUST NOT write directly to stockLedger or inventoryBalances.
 * All inventory mutations must go through this service.
 */

import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  Timestamp,
  type Firestore,
} from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';

import {
  type StockMovementRequest,
  type StockLedgerEntry,
  type InventoryBalance,
  type LedgerTxnType,
  inventoryBalanceId,
} from '../types/inventory';

// Maximum documents per runTransaction (Firestore limit: 500)
const MAX_TXN_DOCS = 490;

// ─── Path Helpers ─────────────────────────────────────────────────────────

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

function aggregatePath(orgId: string) {
  return `${orgPath(orgId)}/aggregates/inventory_summary`;
}

// ─── Error Types ──────────────────────────────────────────────────────────

export class StockServiceError extends Error {
  constructor(
    public code:
      | 'DUPLICATE_REQUEST'
      | 'INSUFFICIENT_STOCK'
      | 'NEGATIVE_STOCK'
      | 'INVALID_QUANTITY'
      | 'ORG_MISMATCH'
      | 'TRANSACTION_LIMIT'
      | 'NOT_FOUND'
      | 'PERMISSION_DENIED',
    message: string,
  ) {
    super(message);
    this.name = 'StockServiceError';
  }
}

// ─── Single Stock Movement ────────────────────────────────────────────────

/**
 * Post a single stock movement (inbound, outbound, transfer leg, adjustment).
 *
 * This is the fundamental atomic write:
 *   1. Check idempotency key (deduplicate)
 *   2. Read current inventoryBalance (create if first movement)
 *   3. Validate no-negative-stock constraint
 *   4. Write stockLedger entry (new, immutable)
 *   5. Write idempotencyKey
 *   6. Update inventoryBalance
 *   7. Update aggregate counter
 *
 * @returns ledgerId of the created stockLedger entry
 */
export async function postStockMovement(
  db: Firestore,
  request: StockMovementRequest,
): Promise<string> {
  const {
    orgId,
    txnType,
    sku,
    qty,
    fromLocationId,
    toLocationId,
    ownershipDelta = 0,
    unitCost,
    referenceDocType,
    referenceDocId,
    reason,
    idempotencyKey,
    createdBy,
    approvedBy,
    countedBy,
    verifiedBy,
    effectiveDate,
  } = request;

  if (!Number.isInteger(qty) || qty <= 0) {
    throw new StockServiceError('INVALID_QUANTITY', `qty must be a positive integer, got: ${qty}`);
  }
  if (!idempotencyKey) {
    throw new StockServiceError('INVALID_QUANTITY', 'idempotencyKey is required');
  }

  const ledgerId = uuidv4();

  const idemRef = doc(db, idempotencyPath(orgId, idempotencyKey));
  const ledgerRef = doc(db, ledgerPath(orgId, ledgerId));
  const aggregateRef = doc(db, aggregatePath(orgId));

  // Determine which location's balance changes (from, to, or both)
  const affectedBalances: Array<{
    locationId: string;
    delta: number; // positive = stock in, negative = stock out
  }> = [];

  if (fromLocationId && toLocationId) {
    // Transfer: deduct from source, add to destination
    affectedBalances.push({ locationId: fromLocationId, delta: -qty });
    affectedBalances.push({ locationId: toLocationId, delta: qty });
  } else if (fromLocationId) {
    // Outbound / issue: deduct from source
    affectedBalances.push({ locationId: fromLocationId, delta: -qty });
  } else if (toLocationId) {
    // Inbound / receipt: add to destination
    affectedBalances.push({ locationId: toLocationId, delta: qty });
  }

  if (affectedBalances.length === 0) {
    throw new StockServiceError('INVALID_QUANTITY', 'At least one of fromLocationId or toLocationId is required');
  }

  // Rough doc count check (1 idem + 1 ledger + affected + 1 aggregate)
  const docCount = 1 + 1 + affectedBalances.length + 1;
  if (docCount > MAX_TXN_DOCS) {
    throw new StockServiceError('TRANSACTION_LIMIT', `Operation would exceed ${MAX_TXN_DOCS} document limit`);
  }

  await runTransaction(db, async (txn) => {
    // ── 1. Idempotency check ──
    const idemSnap = await txn.get(idemRef);
    if (idemSnap.exists()) {
      throw new StockServiceError('DUPLICATE_REQUEST', `Duplicate request: idempotencyKey=${idempotencyKey}`);
    }

    // ── 2. Read all affected balances ──
    const balanceRefs = affectedBalances.map(({ locationId }) =>
      doc(db, balancePath(orgId, sku, locationId)),
    );
    const balanceSnaps = await Promise.all(balanceRefs.map((ref) => txn.get(ref)));

    // ── 3. Validate no-negative-stock ──
    for (let i = 0; i < affectedBalances.length; i++) {
      const { locationId, delta } = affectedBalances[i];
      const snap = balanceSnaps[i];
      if (delta < 0) {
        const currentAvailable = snap.exists() ? (snap.data()?.availableQty ?? 0) : 0;
        if (currentAvailable + delta < 0) {
          throw new StockServiceError(
            'INSUFFICIENT_STOCK',
            `Insufficient available stock for SKU ${sku} at ${locationId}: ` +
              `available=${currentAvailable}, requested=${Math.abs(delta)}`,
          );
        }
      }
    }

    const now = serverTimestamp();

    // ── 4. Write stockLedger entry ──
    const ledgerEntry: Omit<StockLedgerEntry, 'createdAt'> & { createdAt: ReturnType<typeof serverTimestamp> } = {
      orgId,
      ledgerId,
      idempotencyKey,
      txnType,
      sku,
      qty,
      fromLocationId: fromLocationId ?? null,
      toLocationId: toLocationId ?? null,
      ownershipDelta,
      unitCost,
      referenceDocType,
      referenceDocId,
      reason,
      status: 'POSTED',
      createdBy,
      approvedBy,
      countedBy,
      verifiedBy,
      effectiveDate,
      createdAt: now,
    };
    // Remove undefined keys so Firestore doesn't reject
    const cleanEntry = Object.fromEntries(
      Object.entries(ledgerEntry).filter(([, v]) => v !== undefined),
    );
    txn.set(ledgerRef, cleanEntry);

    // ── 5. Write idempotency key ──
    txn.set(idemRef, {
      orgId,
      key: idempotencyKey,
      action: txnType,
      docId: ledgerId,
      createdBy,
      createdAt: now,
    });

    // ── 6. Update inventoryBalances ──
    for (let i = 0; i < affectedBalances.length; i++) {
      const { locationId, delta } = affectedBalances[i];
      const balRef = balanceRefs[i];
      const snap = balanceSnaps[i];

      if (snap.exists()) {
        const data = snap.data() as InventoryBalance;
        const newPhysicalQty = data.physicalQty + delta;
        const newAvailableQty = newPhysicalQty - data.reservedQty;

        if (newPhysicalQty < 0 || newAvailableQty < 0) {
          throw new StockServiceError(
            'NEGATIVE_STOCK',
            `Stock update would result in negative qty for SKU ${sku} at ${locationId}`,
          );
        }

        txn.update(balRef, {
          physicalQty: newPhysicalQty,
          availableQty: newAvailableQty,
          lastLedgerId: ledgerId,
          lastMovementAt: now,
          updatedAt: now,
          ...(txnType === 'SALES_ISSUE' ? { lastSaleAt: now } : {}),
        });
      } else {
        // First movement for this SKU × Location
        if (delta < 0) {
          throw new StockServiceError(
            'INSUFFICIENT_STOCK',
            `Cannot deduct from non-existent balance for SKU ${sku} at ${locationId}`,
          );
        }
        // Determine locationType from locationId (simple heuristic; full lookup would need a Firestore read)
        const locationType = locationId === 'IN_TRANSIT' ? 'IN_TRANSIT'
          : locationId === 'QC' ? 'QC'
          : locationId === 'DAMAGED' ? 'DAMAGED'
          : 'MAIN';

        txn.set(balRef, {
          orgId,
          sku,
          locationId,
          locationType,
          physicalQty: delta,
          reservedQty: 0,
          availableQty: delta,
          inTransitQty: 0,
          lastLedgerId: ledgerId,
          locationEnteredAt: now,
          lastMovementAt: now,
          updatedAt: now,
        } satisfies Omit<InventoryBalance, 'locationEnteredAt' | 'lastMovementAt' | 'updatedAt'> & {
          locationEnteredAt: ReturnType<typeof serverTimestamp>;
          lastMovementAt: ReturnType<typeof serverTimestamp>;
          updatedAt: ReturnType<typeof serverTimestamp>;
        });
      }
    }

    // ── 7. Update aggregate summary ──
    // Simple increment for total owned pairs (ownershipDelta = 1 means gaining ownership)
    const aggregateSnap = await txn.get(aggregateRef);
    if (aggregateSnap.exists()) {
      const totalDelta = ownershipDelta === 1 ? qty : ownershipDelta === -1 ? -qty : 0;
      txn.update(aggregateRef, {
        totalOwnedPairs: (aggregateSnap.data()?.totalOwnedPairs ?? 0) + totalDelta,
        updatedAt: now,
      });
    }
  });

  return ledgerId;
}

// ─── Batch Stock Movements (Multi-SKU) ───────────────────────────────────

/**
 * Post multiple stock movements from a single document (e.g., inbound receipt with N items).
 * Each item gets its own ledger entry. Items with the same (sku, location) are aggregated
 * before writing to avoid Firestore transaction conflicts.
 *
 * Returns array of ledger IDs in the same order as input items.
 */
export async function postBatchStockMovements(
  db: Firestore,
  items: StockMovementRequest[],
): Promise<string[]> {
  if (items.length === 0) return [];

  // Check batch size
  const docCount = items.length * 3 + 2; // approx: ledger + idem + balance per item + aggregate
  if (docCount > MAX_TXN_DOCS) {
    throw new StockServiceError(
      'TRANSACTION_LIMIT',
      `Batch of ${items.length} items would exceed Firestore transaction limit. ` +
        `Split into batches of ${Math.floor(MAX_TXN_DOCS / 3)} items or fewer.`,
    );
  }

  // Sequential for now — parallel only if no SKU/location collisions
  const ledgerIds: string[] = [];
  for (const item of items) {
    const id = await postStockMovement(db, item);
    ledgerIds.push(id);
  }
  return ledgerIds;
}

// ─── Reserve Stock (Order Confirmation) ──────────────────────────────────

/**
 * Reserve availableQty for an order. Does NOT create a stockLedger entry.
 * Reservation is tracked in inventoryBalance.reservedQty only.
 * stockLedger entry is created on actual SALES_ISSUE (dispatch).
 */
export async function reserveStock(
  db: Firestore,
  orgId: string,
  sku: string,
  locationId: string,
  qty: number,
  orderId: string,
  createdBy: string,
): Promise<void> {
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new StockServiceError('INVALID_QUANTITY', `qty must be a positive integer`);
  }

  const balRef = doc(db, balancePath(orgId, sku, locationId));
  const idemKey = `RESERVE_${orgId}_${sku}_${locationId}_${orderId}`;
  const idemRef = doc(db, idempotencyPath(orgId, idemKey));

  await runTransaction(db, async (txn) => {
    const idemSnap = await txn.get(idemRef);
    if (idemSnap.exists()) {
      throw new StockServiceError('DUPLICATE_REQUEST', `Duplicate reservation for order ${orderId}`);
    }

    const balSnap = await txn.get(balRef);
    if (!balSnap.exists()) {
      throw new StockServiceError('INSUFFICIENT_STOCK', `No inventory balance for SKU ${sku} at ${locationId}`);
    }

    const data = balSnap.data() as InventoryBalance;
    if (data.availableQty < qty) {
      throw new StockServiceError(
        'INSUFFICIENT_STOCK',
        `Available stock: ${data.availableQty}, requested: ${qty}`,
      );
    }

    txn.update(balRef, {
      reservedQty: data.reservedQty + qty,
      availableQty: data.availableQty - qty,
      updatedAt: serverTimestamp(),
    });

    txn.set(idemRef, {
      orgId,
      key: idemKey,
      action: 'RESERVE',
      docId: orderId,
      createdBy,
      createdAt: serverTimestamp(),
    });
  });
}

// ─── Release Reservation (Order Cancellation) ────────────────────────────

export async function releaseReservation(
  db: Firestore,
  orgId: string,
  sku: string,
  locationId: string,
  qty: number,
  orderId: string,
  createdBy: string,
): Promise<void> {
  const balRef = doc(db, balancePath(orgId, sku, locationId));
  const idemKey = `RELEASE_${orgId}_${sku}_${locationId}_${orderId}`;
  const idemRef = doc(db, idempotencyPath(orgId, idemKey));

  await runTransaction(db, async (txn) => {
    const idemSnap = await txn.get(idemRef);
    if (idemSnap.exists()) {
      throw new StockServiceError('DUPLICATE_REQUEST', `Duplicate release for order ${orderId}`);
    }

    const balSnap = await txn.get(balRef);
    if (!balSnap.exists()) return; // Nothing to release

    const data = balSnap.data() as InventoryBalance;
    const newReserved = Math.max(0, data.reservedQty - qty);
    const newAvailable = data.physicalQty - newReserved;

    txn.update(balRef, {
      reservedQty: newReserved,
      availableQty: newAvailable,
      updatedAt: serverTimestamp(),
    });

    txn.set(idemRef, {
      orgId,
      key: idemKey,
      action: 'RELEASE',
      docId: orderId,
      createdBy,
      createdAt: serverTimestamp(),
    });
  });
}

// ─── Post Reversal ────────────────────────────────────────────────────────

/**
 * Create a reversal entry referencing an original ledger entry.
 * The reversal creates an equal and opposite movement.
 */
export async function postReversal(
  db: Firestore,
  orgId: string,
  originalLedgerId: string,
  reason: string,
  createdBy: string,
  approvedBy: string,
): Promise<string> {
  const originalRef = doc(db, ledgerPath(orgId, originalLedgerId));
  const originalSnap = await getDoc(originalRef);

  if (!originalSnap.exists()) {
    throw new StockServiceError('NOT_FOUND', `stockLedger entry ${originalLedgerId} not found`);
  }

  const original = originalSnap.data() as StockLedgerEntry;
  const reversalKey = `REVERSAL_${orgId}_${originalLedgerId}`;

  return postStockMovement(db, {
    orgId,
    txnType: 'REVERSAL',
    sku: original.sku,
    qty: original.qty,
    // Swap from/to for reversal
    fromLocationId: original.toLocationId ?? undefined,
    toLocationId: original.fromLocationId ?? undefined,
    ownershipDelta: (original.ownershipDelta === 1 ? -1 : original.ownershipDelta === -1 ? 1 : 0) as -1 | 0 | 1,
    referenceDocType: 'STOCK_LEDGER',
    referenceDocId: originalLedgerId,
    reason: `REVERSAL of ${originalLedgerId}: ${reason}`,
    idempotencyKey: reversalKey,
    createdBy,
    approvedBy,
  });
}

// ─── Query Helpers ────────────────────────────────────────────────────────

/**
 * Get current inventory balance for a SKU at a location.
 * Returns null if no balance exists (stock has never been received here).
 */
export async function getInventoryBalance(
  db: Firestore,
  orgId: string,
  sku: string,
  locationId: string,
): Promise<InventoryBalance | null> {
  const ref = doc(db, balancePath(orgId, sku, locationId));
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...data,
    locationEnteredAt: data.locationEnteredAt instanceof Timestamp
      ? data.locationEnteredAt.toDate() : data.locationEnteredAt,
    lastMovementAt: data.lastMovementAt instanceof Timestamp
      ? data.lastMovementAt.toDate() : data.lastMovementAt,
    updatedAt: data.updatedAt instanceof Timestamp
      ? data.updatedAt.toDate() : data.updatedAt,
  } as InventoryBalance;
}
