/**
 * distributionService.ts — P2 Distribution, Consignment, Transfers, QC Recall & Weekly Reconciliation.
 *
 * All physical stock movements are delegated exclusively to stockService.ts.
 * Invariants enforced:
 *  - CONSIGNMENT_OUT moves physical stock to STORE with ownershipDelta = 0 (ZERO revenue, ZERO AR).
 *  - Consignment sale reduces IVS ownership (SALES_ISSUE, ownershipDelta = -1) and creates append-only AR.
 *  - In-transit transfers move stock via virtual IN_TRANSIT location; discrepancies stay visible.
 *  - Store recall QC classifies GOOD / DAMAGED / LOST with exact quantity conservation.
 *  - Weekly reconciliation formula:
 *      calculatedSoldQty = openingQty + receivedQty + otherInflowQty - actualClosingQty - otherOutflowQty
 *    Locking a reconciliation is irreversible (status = 'LOCKED', enforced by Firestore Rules).
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import {
  normalizeIntDelta,
  postChunkedStockMovements,
  postStockMovement,
  StockServiceError,
} from './stockService';
import type {
  StockMovementRequest,
  Store,
  TransferItem,
  TransferType,
  TransferV2,
} from '../types/inventory';

export type ReconciliationStatus = 'DRAFT' | 'COUNTED' | 'DISCREPANCY' | 'CONFIRMED' | 'LOCKED';

export interface ReconciliationLineInput {
  sku: string;
  openingQty: number;
  receivedQty: number;
  otherInflowQty?: number;
  actualClosingQty: number;
  otherOutflowQty?: number;
  declaredSoldQty: number;
  /** Non-negative safe integer in minor currency units (e.g. VND). */
  unitPrice: number;
}

export interface ReconciliationLine extends ReconciliationLineInput {
  otherInflowQty: number;
  otherOutflowQty: number;
  calculatedSoldQty: number;
  varianceQty: number;
  arAmount: number;
}

export interface ReconciliationDoc {
  schemaVersion: 1;
  orgId: string;
  recId: string;
  storeId: string;
  locationId: string;
  periodStart: string;
  periodEnd: string;
  status: ReconciliationStatus;
  lines: ReconciliationLine[];
  totalCalculatedSoldQty: number;
  totalArGenerated: number;
  createdBy: string;
  approvedBy?: string;
  lockedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ArLedgerEntry {
  schemaVersion: 1;
  orgId: string;
  entryId: string;
  counterpartyType: 'STORE' | 'CUSTOMER';
  counterpartyId: string;
  sourceType: 'CONSIGNMENT_SALE' | 'RECONCILIATION' | 'ORDER_SALE';
  sourceId: string;
  /** Positive safe integer in minor currency units (e.g. VND). */
  amount: number;
  note: string;
  createdBy: string;
  createdAt?: unknown;
}

function orgCollection(db: Firestore, orgId: string, name: string) {
  return collection(db, 'organizations', orgId, name);
}

function orgDoc(db: Firestore, orgId: string, name: string, id: string) {
  return doc(db, 'organizations', orgId, name, id);
}

// ─── Store Management ────────────────────────────────────────────────────────

export async function createStore(
  db: Firestore,
  store: Omit<Store, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  if (!['CONSIGNMENT', 'OUTRIGHT'].includes(store.contractType)) {
    throw new StockServiceError('INVALID_REQUEST', 'contractType must be CONSIGNMENT or OUTRIGHT');
  }
  const now = serverTimestamp();
  await setDoc(orgDoc(db, store.orgId, 'stores', store.storeId), {
    ...store,
    createdAt: now,
    updatedAt: now,
  });
}

export async function getStore(db: Firestore, orgId: string, storeId: string): Promise<Store | null> {
  const snap = await getDoc(orgDoc(db, orgId, 'stores', storeId));
  return snap.exists() ? (snap.data() as Store) : null;
}

export async function listStores(db: Firestore, orgId: string): Promise<Store[]> {
  const snap = await getDocs(query(orgCollection(db, orgId, 'stores'), where('orgId', '==', orgId)));
  return snap.docs.map((d) => d.data() as Store);
}

// ─── Consignment Dispatch (Location-Only, 0 Revenue, 0 AR) ──────────────────

export async function dispatchConsignment(
  db: Firestore,
  params: {
    orgId: string;
    transferId: string;
    transferNo: string;
    fromLocationId: string;
    storeLocationId: string;
    items: { sku: string; qty: number; unitCost?: number }[];
    createdBy: string;
    reason?: string;
  },
): Promise<{ transferId: string; ledgerIds: string[] }> {
  if (params.items.length === 0) {
    throw new StockServiceError('INVALID_REQUEST', 'Consignment dispatch requires at least one item');
  }
  const movements: StockMovementRequest[] = params.items.map((item) => ({
    orgId: params.orgId,
    txnType: 'CONSIGNMENT_OUT',
    sku: item.sku,
    qty: normalizeIntDelta(item.qty, 'qty'),
    fromLocationId: params.fromLocationId,
    toLocationId: params.storeLocationId,
    ownershipDelta: 0, // INVARIANT: IVS retains ownership; zero revenue, zero AR
    unitCost: item.unitCost,
    referenceDocType: 'CONSIGNMENT',
    referenceDocId: params.transferId,
    reason: params.reason?.trim() || `Consignment dispatch ${params.transferNo}`,
    idempotencyKey: `CONSIGN_OUT_${params.transferId}_${item.sku}`,
    createdBy: params.createdBy,
  }));

  const ledgerIds = await postChunkedStockMovements(db, movements);

  const now = serverTimestamp();
  const transferDoc: Omit<TransferV2, 'createdAt' | 'updatedAt' | 'dispatchedAt' | 'receivedAt'> & Record<string, unknown> = {
    orgId: params.orgId,
    transferId: params.transferId,
    transferNo: params.transferNo,
    fromLocationId: params.fromLocationId,
    toLocationId: params.storeLocationId,
    type: 'CONSIGNMENT_DISPATCH',
    status: 'RECEIVED',
    items: params.items.map((i) => ({ sku: i.sku, sentQty: i.qty, receivedQty: i.qty, discrepancyQty: 0 })),
    createdBy: params.createdBy,
    dispatchedAt: now,
    receivedBy: params.createdBy,
    receivedAt: now,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(orgDoc(db, params.orgId, 'transfers', params.transferId), transferDoc);
  return { transferId: params.transferId, ledgerIds };
}

// ─── Consignment Sale Declaration (Ownership -1 + Append-Only AR) ───────────

export async function recordConsignmentSale(
  db: Firestore,
  params: {
    orgId: string;
    saleId: string;
    storeId: string;
    storeLocationId: string;
    items: { sku: string; qty: number; unitPrice: number }[];
    createdBy: string;
    reason?: string;
  },
): Promise<{ ledgerIds: string[]; arEntryId: string; arAmount: number }> {
  if (params.items.length === 0) {
    throw new StockServiceError('INVALID_REQUEST', 'Consignment sale requires at least one item');
  }
  let arAmount = 0;
  const movements: StockMovementRequest[] = params.items.map((item) => {
    const qty = normalizeIntDelta(item.qty, 'qty');
    const unitPrice = normalizeIntDelta(item.unitPrice, 'unitPrice');
    if (qty <= 0 || unitPrice < 0) {
      throw new StockServiceError('INVALID_QUANTITY', 'Consignment sale qty must be > 0 and unitPrice >= 0');
    }
    arAmount = normalizeIntDelta(arAmount + qty * unitPrice, 'arAmount');
    return {
      orgId: params.orgId,
      txnType: 'SALES_ISSUE',
      sku: item.sku,
      qty,
      fromLocationId: params.storeLocationId,
      toLocationId: null,
      ownershipDelta: -1, // Ownership transfers out of IVS upon store sale
      referenceDocType: 'CONSIGNMENT_SALE',
      referenceDocId: params.saleId,
      reason: params.reason?.trim() || `Store ${params.storeId} consignment sale ${params.saleId}`,
      idempotencyKey: `CONSIGN_SALE_${params.saleId}_${item.sku}`,
      createdBy: params.createdBy,
    };
  });

  const ledgerIds = await postChunkedStockMovements(db, movements);
  const arEntryId = `AR_CONSIGN_${params.saleId}`;
  const arEntry: ArLedgerEntry = {
    schemaVersion: 1,
    orgId: params.orgId,
    entryId: arEntryId,
    counterpartyType: 'STORE',
    counterpartyId: params.storeId,
    sourceType: 'CONSIGNMENT_SALE',
    sourceId: params.saleId,
    amount: arAmount,
    note: params.reason?.trim() || `Consignment sale ${params.saleId} at store ${params.storeId}`,
    createdBy: params.createdBy,
    createdAt: serverTimestamp(),
  };
  await setDoc(orgDoc(db, params.orgId, 'arLedger', arEntryId), arEntry);
  return { ledgerIds, arEntryId, arAmount };
}

// ─── In-Transit Transfer & Confirmation (TC05) ──────────────────────────────

export async function dispatchInTransitTransfer(
  db: Firestore,
  params: {
    orgId: string;
    transferId: string;
    transferNo: string;
    type: TransferType;
    fromLocationId: string;
    toLocationId: string;
    items: { sku: string; sentQty: number }[];
    createdBy: string;
    reason?: string;
  },
): Promise<{ transferId: string; ledgerIds: string[] }> {
  if (params.items.length === 0) {
    throw new StockServiceError('INVALID_REQUEST', 'Transfer requires at least one item');
  }
  const movements: StockMovementRequest[] = params.items.map((item) => ({
    orgId: params.orgId,
    txnType: 'TRANSFER_OUT',
    sku: item.sku,
    qty: normalizeIntDelta(item.sentQty, 'sentQty'),
    fromLocationId: params.fromLocationId,
    toLocationId: 'IN_TRANSIT',
    ownershipDelta: 0,
    referenceDocType: 'TRANSFER',
    referenceDocId: params.transferId,
    reason: params.reason?.trim() || `Transfer dispatch ${params.transferNo}`,
    idempotencyKey: `XFER_OUT_${params.transferId}_${item.sku}`,
    createdBy: params.createdBy,
  }));

  const ledgerIds = await postChunkedStockMovements(db, movements);
  const now = serverTimestamp();
  await setDoc(orgDoc(db, params.orgId, 'transfers', params.transferId), {
    orgId: params.orgId,
    transferId: params.transferId,
    transferNo: params.transferNo,
    fromLocationId: params.fromLocationId,
    toLocationId: params.toLocationId,
    type: params.type,
    status: 'IN_TRANSIT',
    items: params.items.map((i) => ({ sku: i.sku, sentQty: i.sentQty })),
    createdBy: params.createdBy,
    dispatchedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  return { transferId: params.transferId, ledgerIds };
}

export async function confirmInTransitReceipt(
  db: Firestore,
  params: {
    orgId: string;
    transferId: string;
    receivedItems: { sku: string; receivedQty: number }[];
    receivedBy: string;
    discrepancyReport?: string;
  },
): Promise<{ status: 'RECEIVED' | 'DISCREPANCY'; ledgerIds: string[] }> {
  const ref = orgDoc(db, params.orgId, 'transfers', params.transferId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new StockServiceError('NOT_FOUND', `Transfer ${params.transferId} not found`);
  }
  const transfer = snap.data() as TransferV2;
  if (transfer.status !== 'IN_TRANSIT') {
    throw new StockServiceError('INVALID_REQUEST', `Transfer ${params.transferId} is ${transfer.status}, expected IN_TRANSIT`);
  }

  const receivedBySku = new Map(params.receivedItems.map((i) => [i.sku, normalizeIntDelta(i.receivedQty, 'receivedQty')]));
  const updatedItems: TransferItem[] = [];
  const movements: StockMovementRequest[] = [];
  let hasDiscrepancy = false;

  for (const item of transfer.items) {
    const receivedQty = receivedBySku.get(item.sku) ?? 0;
    if (receivedQty < 0 || receivedQty > item.sentQty) {
      throw new StockServiceError('INVALID_QUANTITY', `receivedQty (${receivedQty}) for ${item.sku} must be between 0 and sentQty (${item.sentQty})`);
    }
    const discrepancyQty = normalizeIntDelta(item.sentQty - receivedQty, 'discrepancyQty');
    if (discrepancyQty > 0) hasDiscrepancy = true;
    updatedItems.push({ ...item, receivedQty, discrepancyQty });
    if (receivedQty > 0) {
      movements.push({
        orgId: params.orgId,
        txnType: 'TRANSFER_IN',
        sku: item.sku,
        qty: receivedQty,
        fromLocationId: 'IN_TRANSIT',
        toLocationId: transfer.toLocationId,
        ownershipDelta: 0,
        referenceDocType: 'TRANSFER',
        referenceDocId: params.transferId,
        reason: `Transfer receipt ${transfer.transferNo}`,
        idempotencyKey: `XFER_IN_${params.transferId}_${item.sku}`,
        createdBy: params.receivedBy,
      });
    }
  }

  const ledgerIds = movements.length > 0 ? await postChunkedStockMovements(db, movements) : [];
  const status: 'RECEIVED' | 'DISCREPANCY' = hasDiscrepancy ? 'DISCREPANCY' : 'RECEIVED';
  const now = serverTimestamp();
  await updateDoc(ref, {
    status,
    items: updatedItems,
    discrepancyReport: hasDiscrepancy ? (params.discrepancyReport || 'Short receipt recorded') : null,
    receivedBy: params.receivedBy,
    receivedAt: now,
    updatedAt: now,
  });
  return { status, ledgerIds };
}

// ─── Store Recall & QC Classification: GOOD / DAMAGED / LOST (TC06) ─────────

export async function processStoreRecallQC(
  db: Firestore,
  params: {
    orgId: string;
    transferId: string;
    transferNo: string;
    storeLocationId: string;
    goodDestinationLocationId: string;
    items: {
      sku: string;
      sentQty: number;
      qcGoodQty: number;
      qcDamagedQty: number;
      qcLostQty: number;
    }[];
    createdBy: string;
    approvedBy: string;
    reason?: string;
  },
): Promise<{ transferId: string; status: 'RECEIVED' | 'DISCREPANCY'; ledgerIds: string[] }> {
  if (params.items.length === 0) {
    throw new StockServiceError('INVALID_REQUEST', 'Recall QC requires at least one item');
  }
  if (params.createdBy === params.approvedBy) {
    throw new StockServiceError('APPROVAL_REQUIRED', 'QC approver must differ from actor');
  }

  const ledgerIds: string[] = [];
  let hasLoss = false;

  for (const item of params.items) {
    const sent = normalizeIntDelta(item.sentQty, 'sentQty');
    const good = normalizeIntDelta(item.qcGoodQty, 'qcGoodQty');
    const damaged = normalizeIntDelta(item.qcDamagedQty, 'qcDamagedQty');
    const lost = normalizeIntDelta(item.qcLostQty, 'qcLostQty');
    if (good < 0 || damaged < 0 || lost < 0 || good + damaged + lost !== sent || sent <= 0) {
      throw new StockServiceError(
        'INVALID_QUANTITY',
        `QC breakdown (${good}+${damaged}+${lost}) must equal sentQty (${sent}) for ${item.sku}`,
      );
    }
    if (lost > 0) hasLoss = true;

    if (good > 0) {
      ledgerIds.push(await postStockMovement(db, {
        orgId: params.orgId,
        txnType: 'CONSIGNMENT_RETURN',
        sku: item.sku,
        qty: good,
        fromLocationId: params.storeLocationId,
        toLocationId: params.goodDestinationLocationId,
        ownershipDelta: 0,
        referenceDocType: 'STORE_RECALL',
        referenceDocId: params.transferId,
        reason: params.reason?.trim() || `Recall QC GOOD ${params.transferNo}`,
        idempotencyKey: `RECALL_GOOD_${params.transferId}_${item.sku}`,
        createdBy: params.createdBy,
      }));
    }
    if (damaged > 0) {
      ledgerIds.push(await postStockMovement(db, {
        orgId: params.orgId,
        txnType: 'DAMAGE',
        sku: item.sku,
        qty: damaged,
        fromLocationId: params.storeLocationId,
        toLocationId: 'DAMAGED',
        ownershipDelta: 0, // Still IVS-owned, quarantined in DAMAGED
        referenceDocType: 'STORE_RECALL',
        referenceDocId: params.transferId,
        reason: params.reason?.trim() || `Recall QC DAMAGED ${params.transferNo}`,
        idempotencyKey: `RECALL_DMG_${params.transferId}_${item.sku}`,
        createdBy: params.createdBy,
      }));
    }
    if (lost > 0) {
      ledgerIds.push(await postStockMovement(db, {
        orgId: params.orgId,
        txnType: 'DAMAGE',
        sku: item.sku,
        qty: lost,
        fromLocationId: params.storeLocationId,
        toLocationId: null,
        ownershipDelta: -1, // Confirmed loss reduces IVS ownership
        referenceDocType: 'STORE_RECALL',
        referenceDocId: params.transferId,
        reason: params.reason?.trim() || `Recall QC LOST ${params.transferNo}`,
        idempotencyKey: `RECALL_LOST_${params.transferId}_${item.sku}`,
        createdBy: params.createdBy,
      }));
    }
  }

  const status: 'RECEIVED' | 'DISCREPANCY' = hasLoss ? 'DISCREPANCY' : 'RECEIVED';
  const now = serverTimestamp();
  await setDoc(orgDoc(db, params.orgId, 'transfers', params.transferId), {
    orgId: params.orgId,
    transferId: params.transferId,
    transferNo: params.transferNo,
    fromLocationId: params.storeLocationId,
    toLocationId: params.goodDestinationLocationId,
    type: 'STORE_RECALL',
    status,
    items: params.items.map((i) => ({
      sku: i.sku,
      sentQty: i.sentQty,
      receivedQty: i.qcGoodQty + i.qcDamagedQty,
      discrepancyQty: i.qcLostQty,
      qcGoodQty: i.qcGoodQty,
      qcDamagedQty: i.qcDamagedQty,
      qcLostQty: i.qcLostQty,
    })),
    createdBy: params.createdBy,
    approvedBy: params.approvedBy,
    receivedBy: params.createdBy,
    receivedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  return { transferId: params.transferId, status, ledgerIds };
}

// ─── Weekly Store Reconciliation & Period Locking (TC16) ────────────────────

export function calculateReconciliationLines(inputs: ReconciliationLineInput[]): {
  lines: ReconciliationLine[];
  totalCalculatedSoldQty: number;
  totalArGenerated: number;
  hasDiscrepancy: boolean;
} {
  let totalCalculatedSoldQty = 0;
  let totalArGenerated = 0;
  let hasDiscrepancy = false;

  const lines: ReconciliationLine[] = inputs.map((input) => {
    const openingQty = normalizeIntDelta(input.openingQty, 'openingQty');
    const receivedQty = normalizeIntDelta(input.receivedQty, 'receivedQty');
    const otherInflowQty = normalizeIntDelta(input.otherInflowQty ?? 0, 'otherInflowQty');
    const actualClosingQty = normalizeIntDelta(input.actualClosingQty, 'actualClosingQty');
    const otherOutflowQty = normalizeIntDelta(input.otherOutflowQty ?? 0, 'otherOutflowQty');
    const declaredSoldQty = normalizeIntDelta(input.declaredSoldQty, 'declaredSoldQty');
    const unitPrice = normalizeIntDelta(input.unitPrice, 'unitPrice');

    if (openingQty < 0 || receivedQty < 0 || otherInflowQty < 0 || actualClosingQty < 0 || otherOutflowQty < 0 || declaredSoldQty < 0 || unitPrice < 0) {
      throw new StockServiceError('INVALID_QUANTITY', `Negative reconciliation value for ${input.sku}`);
    }

    const calculatedSoldQty = normalizeIntDelta(
      openingQty + receivedQty + otherInflowQty - actualClosingQty - otherOutflowQty,
      'calculatedSoldQty',
    );
    if (calculatedSoldQty < 0) {
      throw new StockServiceError('INVALID_QUANTITY', `Calculated sold qty is negative (${calculatedSoldQty}) for ${input.sku}`);
    }
    const varianceQty = normalizeIntDelta(declaredSoldQty - calculatedSoldQty, 'varianceQty');
    if (varianceQty !== 0) hasDiscrepancy = true;

    const arAmount = normalizeIntDelta(calculatedSoldQty * unitPrice, 'arAmount');
    totalCalculatedSoldQty = normalizeIntDelta(totalCalculatedSoldQty + calculatedSoldQty, 'totalCalculatedSoldQty');
    totalArGenerated = normalizeIntDelta(totalArGenerated + arAmount, 'totalArGenerated');

    return {
      sku: input.sku,
      openingQty,
      receivedQty,
      otherInflowQty,
      actualClosingQty,
      otherOutflowQty,
      declaredSoldQty,
      unitPrice,
      calculatedSoldQty,
      varianceQty,
      arAmount,
    };
  });

  return { lines, totalCalculatedSoldQty, totalArGenerated, hasDiscrepancy };
}

export async function createReconciliation(
  db: Firestore,
  params: {
    orgId: string;
    recId: string;
    storeId: string;
    locationId: string;
    periodStart: string;
    periodEnd: string;
    lines: ReconciliationLineInput[];
    createdBy: string;
  },
): Promise<ReconciliationDoc> {
  // BUG-004: Block duplicate active/locked reconciliations for the same store and exact period.
  const existingSnap = await getDocs(
    query(collection(db, 'organizations', params.orgId, 'reconciliations'), where('storeId', '==', params.storeId)),
  );
  for (const d of existingSnap.docs) {
    const row = d.data() as ReconciliationDoc;
    const statusStr = String(row.status);
    if (
      row.periodStart === params.periodStart &&
      row.periodEnd === params.periodEnd &&
      statusStr !== 'CANCELLED' &&
      statusStr !== 'REJECTED' &&
      (row.recId !== params.recId || row.status === 'LOCKED')
    ) {
      throw new StockServiceError(
        'DUPLICATE_REQUEST',
        `Reconciliation already exists for store ${params.storeId} (${params.periodStart}..${params.periodEnd})`,
      );
    }
  }

  const calc = calculateReconciliationLines(params.lines);
  const now = serverTimestamp();
  const docData: ReconciliationDoc = {
    schemaVersion: 1,
    orgId: params.orgId,
    recId: params.recId,
    storeId: params.storeId,
    locationId: params.locationId,
    periodStart: params.periodStart,
    periodEnd: params.periodEnd,
    status: calc.hasDiscrepancy ? 'DISCREPANCY' : 'COUNTED',
    lines: calc.lines,
    totalCalculatedSoldQty: calc.totalCalculatedSoldQty,
    totalArGenerated: calc.totalArGenerated,
    createdBy: params.createdBy,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(orgDoc(db, params.orgId, 'reconciliations', params.recId), docData);
  return docData;
}

export async function confirmAndLockReconciliation(
  db: Firestore,
  params: {
    orgId: string;
    recId: string;
    actorUid: string;
    approvedBy: string;
  },
): Promise<{ ledgerIds: string[]; arEntryId: string | null; totalArGenerated: number }> {
  if (params.actorUid === params.approvedBy) {
    throw new StockServiceError('APPROVAL_REQUIRED', 'Reconciliation approver must differ from actor');
  }
  const ref = orgDoc(db, params.orgId, 'reconciliations', params.recId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new StockServiceError('NOT_FOUND', `Reconciliation ${params.recId} not found`);
  }
  const rec = snap.data() as ReconciliationDoc;
  if (rec.createdBy === params.approvedBy) {
    throw new StockServiceError('APPROVAL_REQUIRED', 'Reconciliation approver must differ from creator');
  }
  if (rec.status === 'LOCKED') {
    throw new StockServiceError('INVALID_REQUEST', `Reconciliation ${params.recId} is already LOCKED`);
  }

  const movements: StockMovementRequest[] = rec.lines
    .filter((l) => l.calculatedSoldQty > 0)
    .map((l) => ({
      orgId: params.orgId,
      txnType: 'SALES_ISSUE',
      sku: l.sku,
      qty: l.calculatedSoldQty,
      fromLocationId: rec.locationId,
      toLocationId: null,
      ownershipDelta: -1,
      referenceDocType: 'RECONCILIATION',
      referenceDocId: params.recId,
      reason: `Weekly reconciliation ${rec.periodStart}..${rec.periodEnd} (${rec.storeId})`,
      idempotencyKey: `REC_SOLD_${params.recId}_${l.sku}`,
      createdBy: params.approvedBy,
    }));

  const ledgerIds = movements.length > 0 ? await postChunkedStockMovements(db, movements) : [];

  let arEntryId: string | null = null;
  if (rec.totalArGenerated > 0) {
    arEntryId = `AR_REC_${params.recId}`;
    const arEntry: ArLedgerEntry = {
      schemaVersion: 1,
      orgId: params.orgId,
      entryId: arEntryId,
      counterpartyType: 'STORE',
      counterpartyId: rec.storeId,
      sourceType: 'RECONCILIATION',
      sourceId: params.recId,
      amount: rec.totalArGenerated,
      note: `Weekly reconciliation ${rec.periodStart}..${rec.periodEnd} AR confirmation`,
      createdBy: params.approvedBy,
      createdAt: serverTimestamp(),
    };
    await setDoc(orgDoc(db, params.orgId, 'arLedger', arEntryId), arEntry);
  }

  const now = serverTimestamp();
  await updateDoc(ref, {
    status: 'LOCKED',
    approvedBy: params.approvedBy,
    lockedAt: now,
    updatedAt: now,
  });

  return { ledgerIds, arEntryId, totalArGenerated: rec.totalArGenerated };
}

// ─── Export Utilities (Excel-compatible UTF-8 BOM CSV & Print-to-PDF HTML) ──

function csvEscape(value: string | number): string {
  const s = String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportReconciliationCsv(rec: ReconciliationDoc): string {
  const header = [
    'SKU', 'Opening', 'Received', 'OtherInflow', 'ActualClosing', 'OtherOutflow',
    'CalculatedSold', 'DeclaredSold', 'Variance', 'UnitPrice', 'ARAmount',
  ].join(',');
  const rows = rec.lines.map((l) => [
    l.sku, l.openingQty, l.receivedQty, l.otherInflowQty, l.actualClosingQty, l.otherOutflowQty,
    l.calculatedSoldQty, l.declaredSoldQty, l.varianceQty, l.unitPrice, l.arAmount,
  ].map(csvEscape).join(','));
  const footer = `TOTAL,,,,,,${rec.totalCalculatedSoldQty},,,,${rec.totalArGenerated}`;
  return '\uFEFF' + [header, ...rows, footer].join('\r\n');
}

export function exportReconciliationHtml(rec: ReconciliationDoc): string {
  const rows = rec.lines.map((l) => `
    <tr>
      <td>${l.sku}</td><td>${l.openingQty}</td><td>${l.receivedQty}</td>
      <td>${l.otherInflowQty}</td><td>${l.actualClosingQty}</td><td>${l.otherOutflowQty}</td>
      <td><strong>${l.calculatedSoldQty}</strong></td><td>${l.declaredSoldQty}</td>
      <td>${l.varianceQty}</td><td>${l.unitPrice.toLocaleString('vi-VN')}</td>
      <td><strong>${l.arAmount.toLocaleString('vi-VN')}</strong></td>
    </tr>`).join('');
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"/>
  <title>Đối soát Store ${rec.storeId} (${rec.periodStart} - ${rec.periodEnd})</title>
  <style>body{font-family:sans-serif;padding:24px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:right}th:first-child,td:first-child{text-align:left}</style>
  </head><body>
  <h2>BẢNG ĐỐI SOÁT KÝ GỬI — ${rec.storeId}</h2>
  <p>Kỳ: ${rec.periodStart} → ${rec.periodEnd} | Trạng thái: <strong>${rec.status}</strong> | Tổng bán: <strong>${rec.totalCalculatedSoldQty}</strong> | Tổng công nợ AR: <strong>${rec.totalArGenerated.toLocaleString('vi-VN')} VND</strong></p>
  <table><thead><tr><th>SKU</th><th>Đầu kỳ</th><th>Nhập</th><th>Nhập khác</th><th>Tồn cuối</th><th>Xuất khác</th><th>Bán (CT)</th><th>Bán (KB)</th><th>Lệch</th><th>Đơn giá</th><th>Công nợ AR</th></tr></thead>
  <tbody>${rows}</tbody></table></body></html>`;
}
