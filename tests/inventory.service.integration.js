import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from 'firebase/firestore';
import {
  MAX_CONTENTION_RETRIES,
  MAX_MOVEMENTS_PER_TXN,
  MAX_TXN_DOCS,
  getContentionRetryStats,
  normalizeIntDelta,
  postBatchStockMovements,
  postReversal,
  postStockMovement,
  releaseReservation,
  reserveStock,
  resetContentionRetryStats,
} from '../src/lib/stockService.ts';
import {
  buildReservationId,
  inventoryBalanceId,
} from '../src/types/inventory.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rules = fs.readFileSync(path.join(__dirname, '../DRAFT_firestore.rules'), 'utf8');
let ORG = 'org-p1-service';
let testSequence = 0;
const OWNER = 'uid-owner';
const ADMIN = 'uid-admin';
const MANAGER = 'uid-manager';
const STAFF = 'uid-staff';
const OUTSIDER = 'uid-outsider';
const SKU = 'SKU-1';
const SECOND_SKU = 'SKU-2';
const MAIN = 'wh-main';
const STORE = 'loc-store-a';

let testEnv;

function dbFor(uid) {
  return testEnv.authenticatedContext(uid).firestore();
}

function orgDoc(db, collectionName, id) {
  return doc(db, 'organizations', ORG, collectionName, id);
}

function balance(sku, locationId, locationType, physicalQty, reservedQty = 0) {
  const now = new Date();
  return {
    schemaVersion: 1,
    orgId: ORG,
    sku,
    locationId,
    locationType,
    physicalQty,
    reservedQty,
    availableQty: physicalQty - reservedQty,
    inTransitQty: locationType === 'IN_TRANSIT' ? physicalQty : 0,
    lastLedgerId: `seed-${sku}-${locationId}`,
    locationEnteredAt: now,
    lastMovementAt: now,
    updatedAt: now,
    updatedBy: ADMIN,
  };
}

function movement(overrides = {}) {
  return {
    orgId: ORG,
    txnType: 'PURCHASE_RECEIPT',
    sku: SKU,
    qty: 2,
    fromLocationId: null,
    toLocationId: 'MAIN',
    ownershipDelta: 1,
    referenceDocType: 'TEST',
    referenceDocId: 'ref-1',
    reason: 'Test receipt',
    idempotencyKey: 'key-1',
    createdBy: ADMIN,
    ...overrides,
  };
}

async function readBalance(db, sku = SKU, locationId = MAIN) {
  const snap = await getDoc(orgDoc(db, 'inventoryBalances', inventoryBalanceId(sku, locationId)));
  return snap.exists() ? snap.data() : null;
}

async function collectionDocs(db, collectionName) {
  const snap = await getDocs(collection(doc(db, 'organizations', ORG), collectionName));
  return snap.docs.map((entry) => entry.data());
}

function hasCode(code) {
  return (error) => error?.code === code;
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'wms-p1-service-test',
    firestore: { rules },
  });
});

after(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  ORG = `org-p1-service-${++testSequence}`;
  await testEnv?.cleanup();
  testEnv = await initializeTestEnvironment({
    projectId: 'wms-p1-service-test',
    firestore: { rules },
  });
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'organizations', ORG), {
      orgId: ORG,
      ownerUid: OWNER,
      name: 'P1 Service Test Org',
    });
    await setDoc(orgDoc(db, 'users', ADMIN), {
      uid: ADMIN,
      orgId: ORG,
      role: 'admin',
    });
    await setDoc(orgDoc(db, 'users', MANAGER), {
      uid: MANAGER,
      orgId: ORG,
      role: 'thukho',
    });
    await setDoc(orgDoc(db, 'users', STAFF), {
      uid: STAFF,
      orgId: ORG,
      role: 'WAREHOUSE_STAFF',
      warehouseAccess: [MAIN],
    });
    await setDoc(orgDoc(db, 'products', SKU), {
      orgId: ORG,
      sku: SKU,
      name: 'Test Product',
    });
    await setDoc(orgDoc(db, 'products', SECOND_SKU), {
      orgId: ORG,
      name: 'Imported Product Without SKU Field',
    });
    await setDoc(orgDoc(db, 'warehouses', MAIN), {
      id: MAIN,
      code: 'MAIN',
      name: 'Main Warehouse',
      type: 'main',
      isActive: true,
    });
    await setDoc(orgDoc(db, 'locations', STORE), {
      orgId: ORG,
      locationId: STORE,
      code: 'STORE-A',
      name: 'Store A',
      type: 'STORE',
      storeId: 'store-a',
      isActive: true,
    });
    await setDoc(orgDoc(db, 'stores', 'store-a'), {
      orgId: ORG,
      storeId: 'store-a',
      name: 'Store A',
    });
    await setDoc(orgDoc(db, 'inventoryBalances', inventoryBalanceId(SKU, MAIN)), balance(SKU, MAIN, 'MAIN', 10));
    await setDoc(orgDoc(db, 'inventoryBalances', inventoryBalanceId(SECOND_SKU, MAIN)), balance(SECOND_SKU, MAIN, 'MAIN', 5));
  });
});

async function assertLedgerBalanceReconciliation() {
  const db = dbFor(ADMIN);
  const [ledgers, balances, reservations] = await Promise.all([
    collectionDocs(db, 'stockLedger'),
    collectionDocs(db, 'inventoryBalances'),
    collectionDocs(db, 'stockReservations'),
  ]);

  const expectedPhysical = new Map([
    [inventoryBalanceId(SKU, MAIN), 10],
    [inventoryBalanceId(SECOND_SKU, MAIN), 5],
  ]);
  for (const entry of ledgers) {
    assert.equal(entry.status, 'POSTED');
    assert.ok(Number.isSafeInteger(entry.qty) && entry.qty > 0);
    if (entry.toLocationId) {
      const key = inventoryBalanceId(entry.sku, entry.toLocationId);
      expectedPhysical.set(key, (expectedPhysical.get(key) ?? 0) + entry.qty);
    }
    if (entry.fromLocationId) {
      const key = inventoryBalanceId(entry.sku, entry.fromLocationId);
      expectedPhysical.set(key, (expectedPhysical.get(key) ?? 0) - entry.qty);
    }
  }

  const expectedReserved = new Map();
  for (const res of reservations) {
    if (res.status === 'ACTIVE' || res.status === 'PARTIALLY_RELEASED') {
      const key = inventoryBalanceId(res.sku, res.locationId);
      const remaining = res.qty - (res.releasedQty ?? 0);
      expectedReserved.set(key, (expectedReserved.get(key) ?? 0) + remaining);
    }
  }

  const actualByKey = new Map();
  for (const bal of balances) {
    const key = inventoryBalanceId(bal.sku, bal.locationId);
    actualByKey.set(key, bal);
    for (const field of ['physicalQty', 'reservedQty', 'availableQty', 'inTransitQty']) {
      assert.ok(
        Number.isSafeInteger(bal[field]) && bal[field] >= 0 && !Object.is(bal[field], -0),
        `${key}.${field} must be a non-negative safe integer (not -0), got ${bal[field]}`,
      );
    }
    const expPhys = expectedPhysical.get(key) ?? 0;
    const expRes = expectedReserved.get(key) ?? 0;
    assert.equal(bal.physicalQty, expPhys, `Ledger↔balance physicalQty mismatch for ${key}`);
    assert.equal(bal.reservedQty, expRes, `Reservation↔balance reservedQty mismatch for ${key}`);
    assert.equal(bal.availableQty, expPhys - expRes, `availableQty invariant mismatch for ${key}`);
    assert.equal(
      bal.inTransitQty,
      bal.locationType === 'IN_TRANSIT' ? expPhys : 0,
      `inTransitQty invariant mismatch for ${key}`,
    );
  }
  for (const [key, expPhys] of expectedPhysical.entries()) {
    assert.ok(actualByKey.has(key), `Missing inventoryBalance document for ${key} (expected physicalQty=${expPhys})`);
  }
}

afterEach(async () => {
  await assertLedgerBalanceReconciliation();
});

describe('P1 stock service — normalizeIntDelta & negative-zero regression', { concurrency: false }, () => {
  it('normalizes -0 to +0 and rejects NaN, Infinity, floats, and unsafe integers', () => {
    const fromNegZero = normalizeIntDelta(-0, 'reservedDelta');
    assert.equal(Object.is(fromNegZero, 0), true);
    assert.equal(Object.is(fromNegZero, -0), false);
    assert.equal(Object.is(normalizeIntDelta(0), 0), true);
    assert.equal(normalizeIntDelta(42), 42);
    assert.equal(normalizeIntDelta(-8), -8);

    for (const invalid of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1.5, -0.5, Number.MAX_SAFE_INTEGER + 1]) {
      assert.throws(() => normalizeIntDelta(invalid, 'testField'), hasCode('INVALID_QUANTITY'));
    }
  });

  it('posts a SALES_ISSUE without reservation without triggering -0 float coercion', async () => {
    const db = dbFor(ADMIN);
    const ledgerId = await postStockMovement(db, movement({
      txnType: 'SALES_ISSUE',
      qty: 3,
      fromLocationId: MAIN,
      toLocationId: null,
      ownershipDelta: -1,
      referenceDocId: 'sale-no-res-1',
      idempotencyKey: 'sale-no-res-key-1',
    }));
    assert.ok(ledgerId);
    const current = await readBalance(db);
    assert.equal(current.physicalQty, 7);
    assert.equal(current.reservedQty, 0);
    assert.equal(Object.is(current.reservedQty, 0), true);
    assert.equal(current.availableQty, 7);
    assert.equal(current.lastLedgerId, ledgerId);
    assert.ok(current.lastSaleAt);
  });
});

describe('P1 stock service — ledger and idempotency', { concurrency: false }, () => {
  it('posts a receipt through a legacy warehouse code and returns the same result on retry', async () => {
    const db = dbFor(ADMIN);
    const request = movement({ qty: 3 });
    const ledgerId = await postStockMovement(db, request);
    const retryId = await postStockMovement(db, request);

    assert.equal(retryId, ledgerId);
    const current = await readBalance(db);
    assert.equal(current.physicalQty, 13);
    assert.equal(current.availableQty, 13);
    assert.equal(current.lastLedgerId, ledgerId);
    assert.equal(current.updatedBy, ADMIN);

    const ledgers = await collectionDocs(db, 'stockLedger');
    assert.equal(ledgers.length, 1);
    assert.deepEqual(
      {
        ledgerId: ledgers[0].ledgerId,
        orgId: ledgers[0].orgId,
        sku: ledgers[0].sku,
        qty: ledgers[0].qty,
        fromLocationId: ledgers[0].fromLocationId,
        toLocationId: ledgers[0].toLocationId,
        ownershipDelta: ledgers[0].ownershipDelta,
        referenceDocId: ledgers[0].referenceDocId,
        status: ledgers[0].status,
        createdBy: ledgers[0].createdBy,
      },
      {
        ledgerId,
        orgId: ORG,
        sku: SKU,
        qty: 3,
        fromLocationId: null,
        toLocationId: MAIN,
        ownershipDelta: 1,
        referenceDocId: 'ref-1',
        status: 'POSTED',
        createdBy: ADMIN,
      },
    );
    assert.ok(ledgers[0].createdAt);
    assert.equal((await collectionDocs(db, 'idempotencyKeys')).length, 1);
  });

  it('rejects reuse of an idempotency key with a different payload without changing stock', async () => {
    const db = dbFor(ADMIN);
    await postStockMovement(db, movement({ qty: 3 }));

    await assert.rejects(
      postStockMovement(db, movement({ qty: 4 })),
      hasCode('IDEMPOTENCY_CONFLICT'),
    );

    assert.equal((await readBalance(db)).physicalQty, 13);
    assert.equal((await collectionDocs(db, 'stockLedger')).length, 1);
  });

  it('coalesces concurrent identical requests into one ledger movement', async () => {
    const db = dbFor(ADMIN);
    const otherDb = dbFor(ADMIN);
    const request = movement({ qty: 2, referenceDocId: 'concurrent-retry' });
    const results = await Promise.all([
      postStockMovement(db, request),
      postStockMovement(otherDb, request),
    ]);

    assert.equal(results[0], results[1]);
    assert.equal((await readBalance(db)).physicalQty, 12);
    assert.equal((await collectionDocs(db, 'stockLedger')).length, 1);
    assert.equal((await collectionDocs(db, 'idempotencyKeys')).length, 1);
  });

  it('aggregates matching batch lines and links every idempotency alias to one ledger', async () => {
    const db = dbFor(ADMIN);
    const [ledgerId] = await postBatchStockMovements(db, [
      movement({ qty: 2, unitCost: 10, reason: 'Line one', idempotencyKey: 'batch-key-1' }),
      movement({ qty: 3, unitCost: 20, reason: 'Line two', idempotencyKey: 'batch-key-2' }),
    ]);

    const [entry] = await collectionDocs(db, 'stockLedger');
    assert.equal(entry.ledgerId, ledgerId);
    assert.equal(entry.qty, 5);
    assert.equal(entry.sourceLineCount, 2);
    assert.equal(entry.reason, 'Line one; Line two');
    assert.equal(entry.unitCost, 16);
    assert.equal((await readBalance(db)).physicalQty, 15);

    const aliases = await collectionDocs(db, 'idempotencyKeys');
    assert.equal(aliases.length, 2);
    assert.ok(aliases.every((alias) => alias.docId === ledgerId));
  });

  it('rejects batches whose conservative document estimate exceeds the safe transaction limit', async () => {
    const db = dbFor(ADMIN);
    const aliasCount = Math.floor(MAX_TXN_DOCS / 2) + 1;
    const requests = Array.from({ length: aliasCount }, (_, index) => movement({
      qty: 1,
      referenceDocId: 'too-large',
      idempotencyKey: `limit-key-${index}`,
    }));

    await assert.rejects(
      postBatchStockMovements(db, requests),
      hasCode('TRANSACTION_LIMIT'),
    );
    assert.equal((await collectionDocs(db, 'stockLedger')).length, 0);
  });

  it('enforces integer unitCost policy (rejects floats and rounds weighted averages)', async () => {
    const db = dbFor(ADMIN);
    await assert.rejects(
      postStockMovement(db, movement({ unitCost: 10.5, idempotencyKey: 'float-cost-key' })),
      hasCode('INVALID_QUANTITY'),
    );
    await assert.rejects(
      postStockMovement(db, movement({ unitCost: -1, idempotencyKey: 'neg-cost-key' })),
      hasCode('INVALID_QUANTITY'),
    );

    const [ledgerId] = await postBatchStockMovements(db, [
      movement({ qty: 1, unitCost: 10, reason: 'Cost A', idempotencyKey: 'round-cost-1' }),
      movement({ qty: 1, unitCost: 11, reason: 'Cost B', idempotencyKey: 'round-cost-2' }),
    ]);
    const [entry] = await collectionDocs(db, 'stockLedger');
    assert.equal(entry.ledgerId, ledgerId);
    assert.equal(entry.unitCost, 11);
    assert.equal(Number.isSafeInteger(entry.unitCost), true);
  });

  it('rejects batches exceeding MAX_MOVEMENTS_PER_TXN to respect Rules 20 access-call budget', async () => {
    const db = dbFor(ADMIN);
    const extraSkus = Array.from({ length: MAX_MOVEMENTS_PER_TXN + 1 }, (_, i) => `SKU-CHUNK-${i}`);
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const seedDb = context.firestore();
      for (const sku of extraSkus) {
        await setDoc(orgDoc(seedDb, 'products', sku), { orgId: ORG, sku, name: `Product ${sku}` });
      }
    });
    const requests = extraSkus.map((sku, index) => movement({
      sku,
      qty: 1,
      referenceDocId: 'over-chunk-limit',
      idempotencyKey: `chunk-limit-key-${index}`,
    }));
    await assert.rejects(
      postBatchStockMovements(db, requests),
      hasCode('TRANSACTION_LIMIT'),
    );
    assert.equal((await collectionDocs(db, 'stockLedger')).length, 0);
  });

  it('throws CONTENTION_RETRY_EXHAUSTED and increments retry counters when commit permission-denied persists', async () => {
    resetContentionRetryStats();
    const SALES = 'uid-sales-staff';
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const seedDb = context.firestore();
      await setDoc(orgDoc(seedDb, 'users', SALES), {
        uid: SALES,
        orgId: ORG,
        role: 'SALES_STAFF',
      });
    });

    // SALES_STAFF can read locations/products/balances (so callbackCompleted=true),
    // but PURCHASE_RECEIPT is rejected at commit by Rules -> exercises full retry loop.
    await assert.rejects(
      postStockMovement(dbFor(SALES), movement({
        createdBy: SALES,
        referenceDocId: 'retry-exhausted-ref',
        idempotencyKey: 'retry-exhausted-key',
      })),
      hasCode('CONTENTION_RETRY_EXHAUSTED'),
    );
    const stats = getContentionRetryStats();
    assert.equal(stats.retries, MAX_CONTENTION_RETRIES);
    assert.equal(stats.exhausted, 1);
    assert.equal((await collectionDocs(dbFor(ADMIN), 'stockLedger')).length, 0);
  });
});

describe('P1 stock service — no-negative-stock and concurrency', { concurrency: false }, () => {
  it('allows only one of two concurrent issues that would oversell the same balance', async () => {
    const db = dbFor(ADMIN);
    const otherDb = dbFor(ADMIN);
    const results = await Promise.allSettled([
      postStockMovement(db, movement({
        txnType: 'SALES_ISSUE',
        qty: 8,
        fromLocationId: MAIN,
        toLocationId: null,
        ownershipDelta: -1,
        referenceDocId: 'sale-a',
        idempotencyKey: 'sale-key-a',
      })),
      postStockMovement(otherDb, movement({
        txnType: 'SALES_ISSUE',
        qty: 8,
        fromLocationId: MAIN,
        toLocationId: null,
        ownershipDelta: -1,
        referenceDocId: 'sale-b',
        idempotencyKey: 'sale-key-b',
      })),
    ]);

    assert.equal(
      results.filter((result) => result.status === 'fulfilled').length,
      1,
      JSON.stringify(results.map((result) => result.status === 'fulfilled'
        ? { status: result.status, value: result.value }
        : { status: result.status, code: result.reason?.code, message: result.reason?.message })),
    );
    const failure = results.find((result) => result.status === 'rejected');
    assert.ok(
      ['INSUFFICIENT_STOCK', 'NEGATIVE_STOCK'].includes(failure.reason?.code),
      `Expected INSUFFICIENT_STOCK or NEGATIVE_STOCK, got code=${failure.reason?.code} message=${failure.reason?.message}`,
    );
    const current = await readBalance(db);
    assert.equal(current.physicalQty, 2);
    assert.equal(current.availableQty, 2);
    assert.equal((await collectionDocs(db, 'stockLedger')).length, 1);
  });

  it('rejects an over-issue atomically and leaves no ledger or idempotency residue', async () => {
    const db = dbFor(ADMIN);
    await assert.rejects(
      postStockMovement(db, movement({
        txnType: 'SALES_ISSUE',
        qty: 11,
        fromLocationId: MAIN,
        toLocationId: null,
        ownershipDelta: -1,
        referenceDocId: 'sale-too-large',
        idempotencyKey: 'sale-too-large-key',
      })),
      (error) => ['INSUFFICIENT_STOCK', 'NEGATIVE_STOCK'].includes(error?.code),
    );

    assert.equal((await readBalance(db)).physicalQty, 10);
    assert.equal((await collectionDocs(db, 'stockLedger')).length, 0);
    assert.equal((await collectionDocs(db, 'idempotencyKeys')).length, 0);
  });
});

describe('P1 stock service — reservations', { concurrency: false }, () => {
  it('reserves idempotently and consumes the reservation atomically during a sales issue', async () => {
    const db = dbFor(ADMIN);
    const orderId = 'order-reserved';
    const reservationId = buildReservationId(ORG, orderId, SKU, MAIN);

    await reserveStock(db, ORG, SKU, MAIN, 4, orderId, ADMIN);
    await reserveStock(db, ORG, SKU, MAIN, 4, orderId, ADMIN);
    await assert.rejects(
      reserveStock(db, ORG, SKU, MAIN, 3, orderId, ADMIN),
      hasCode('IDEMPOTENCY_CONFLICT'),
    );

    let current = await readBalance(db);
    assert.equal(current.physicalQty, 10);
    assert.equal(current.reservedQty, 4);
    assert.equal(current.availableQty, 6);

    const request = movement({
      txnType: 'SALES_ISSUE',
      qty: 4,
      fromLocationId: MAIN,
      toLocationId: null,
      ownershipDelta: -1,
      referenceDocType: 'ORDER',
      referenceDocId: orderId,
      reservationId,
      reservedQtyReleased: 4,
      idempotencyKey: `issue-${orderId}`,
    });
    const ledgerId = await postStockMovement(db, request);
    assert.equal(await postStockMovement(db, request), ledgerId);

    current = await readBalance(db);
    assert.equal(current.physicalQty, 6);
    assert.equal(current.reservedQty, 0);
    assert.equal(current.availableQty, 6);
    const reservation = (await getDoc(orgDoc(db, 'stockReservations', reservationId))).data();
    assert.equal(reservation.status, 'RELEASED');
    assert.equal(reservation.releasedQty, 4);
    assert.equal(reservation.lastReleaseLedgerId, ledgerId);
    assert.equal((await collectionDocs(db, 'stockLedger')).length, 1);
  });

  it('releases a full reservation idempotently without creating a physical movement', async () => {
    const db = dbFor(ADMIN);
    const orderId = 'order-release';
    const reservationId = buildReservationId(ORG, orderId, SKU, MAIN);

    await reserveStock(db, ORG, SKU, MAIN, 3, orderId, ADMIN);
    await assert.rejects(
      releaseReservation(db, ORG, SKU, MAIN, 2, orderId, ADMIN),
      hasCode('INVALID_QUANTITY'),
    );
    await releaseReservation(db, ORG, SKU, MAIN, 3, orderId, ADMIN);
    await releaseReservation(db, ORG, SKU, MAIN, 3, orderId, ADMIN);

    const current = await readBalance(db);
    assert.equal(current.physicalQty, 10);
    assert.equal(current.reservedQty, 0);
    assert.equal(current.availableQty, 10);
    const reservation = (await getDoc(orgDoc(db, 'stockReservations', reservationId))).data();
    assert.equal(reservation.status, 'RELEASED');
    assert.equal(reservation.releasedQty, 3);
    assert.equal((await collectionDocs(db, 'stockLedger')).length, 0);
  });
});

describe('P1 stock service — transfers and consignment', { concurrency: false }, () => {
  it('keeps ownership separate from location and does not create revenue for consignment', async () => {
    const db = dbFor(ADMIN);
    await postStockMovement(db, movement({
      txnType: 'TRANSFER_OUT',
      qty: 3,
      fromLocationId: 'MAIN',
      toLocationId: 'IN_TRANSIT',
      ownershipDelta: 0,
      referenceDocId: 'transfer-1',
      idempotencyKey: 'transfer-out-1',
    }));
    await postStockMovement(db, movement({
      txnType: 'TRANSFER_IN',
      qty: 3,
      fromLocationId: 'IN_TRANSIT',
      toLocationId: STORE,
      ownershipDelta: 0,
      referenceDocId: 'transfer-1',
      idempotencyKey: 'transfer-in-1',
    }));

    assert.equal((await readBalance(db)).physicalQty, 7);
    const inTransit = await readBalance(db, SKU, 'IN_TRANSIT');
    assert.equal(inTransit.physicalQty, 0);
    assert.equal(inTransit.inTransitQty, 0);
    assert.equal((await readBalance(db, SKU, STORE)).physicalQty, 3);

    await postStockMovement(db, movement({
      txnType: 'CONSIGNMENT_OUT',
      qty: 2,
      fromLocationId: MAIN,
      toLocationId: STORE,
      ownershipDelta: 0,
      referenceDocType: 'CONSIGNMENT',
      referenceDocId: 'consignment-1',
      idempotencyKey: 'consignment-out-1',
    }));

    assert.equal((await readBalance(db)).physicalQty, 5);
    assert.equal((await readBalance(db, SKU, STORE)).physicalQty, 5);
    const ledgers = await collectionDocs(db, 'stockLedger');
    const consignment = ledgers.find((entry) => entry.txnType === 'CONSIGNMENT_OUT');
    assert.equal(consignment.ownershipDelta, 0);
    assert.equal(consignment.fromLocationId, MAIN);
    assert.equal(consignment.toLocationId, STORE);
    assert.equal('revenue' in consignment, false);
    assert.equal('revenueAmount' in consignment, false);
    assert.equal((await collectionDocs(db, 'aggregates')).length, 0);
  });
});

describe('P1 stock service — approved corrections', { concurrency: false }, () => {
  it('posts an approved reversal and a separate approved adjustment', async () => {
    const db = dbFor(ADMIN);
    const originalId = await postStockMovement(db, movement({
      qty: 4,
      referenceDocId: 'correction-receipt',
      idempotencyKey: 'correction-receipt-key',
    }));
    assert.equal((await readBalance(db)).physicalQty, 14);

    const reversalId = await postReversal(
      db,
      ORG,
      originalId,
      'Incorrect receipt',
      STAFF,
      ADMIN,
    );
    assert.equal(
      await postReversal(db, ORG, originalId, 'Incorrect receipt', STAFF, ADMIN),
      reversalId,
    );
    assert.equal((await readBalance(db)).physicalQty, 10);
    assert.equal((await readBalance(db)).updatedBy, ADMIN);

    await postStockMovement(db, movement({
      txnType: 'STOCK_ADJUSTMENT',
      sku: SECOND_SKU,
      qty: 1,
      fromLocationId: null,
      toLocationId: MAIN,
      ownershipDelta: 1,
      referenceDocId: 'approved-adjustment',
      idempotencyKey: 'approved-adjustment-key',
      createdBy: STAFF,
      approvedBy: ADMIN,
    }));

    assert.equal((await readBalance(db, SECOND_SKU)).physicalQty, 6);
    assert.equal((await readBalance(db, SECOND_SKU)).updatedBy, ADMIN);
    const reversal = (await getDoc(orgDoc(db, 'stockLedger', reversalId))).data();
    assert.equal(reversal.txnType, 'REVERSAL');
    assert.equal(reversal.reversalOfLedgerId, originalId);
    assert.equal(reversal.createdBy, STAFF);
    assert.equal(reversal.approvedBy, ADMIN);
    assert.ok(reversal.approvedAt);
    assert.equal((await collectionDocs(db, 'stockLedger')).length, 3);
  });
});

describe('P1 stock service — tenant boundaries', { concurrency: false }, () => {
  it('rejects cross-organization product identity and outsider access', async () => {
    const db = dbFor(ADMIN);
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const seedDb = context.firestore();
      await setDoc(orgDoc(seedDb, 'products', 'SKU-FOREIGN'), {
        orgId: 'org-other',
        sku: 'SKU-FOREIGN',
        name: 'Foreign Product',
      });
    });

    await assert.rejects(
      postStockMovement(db, movement({ sku: 'SKU-FOREIGN', idempotencyKey: 'foreign-key' })),
      hasCode('ORG_MISMATCH'),
    );
    await assertSucceeds(getDoc(orgDoc(db, 'inventoryBalances', inventoryBalanceId(SKU, MAIN))));
    await assertFails(getDoc(orgDoc(dbFor(OUTSIDER), 'inventoryBalances', inventoryBalanceId(SKU, MAIN))));
    await assert.rejects(
      postStockMovement(dbFor(OUTSIDER), movement({ idempotencyKey: 'outsider-key' })),
      hasCode('permission-denied'),
    );
    assert.equal((await collectionDocs(db, 'stockLedger')).length, 0);
  });
});
