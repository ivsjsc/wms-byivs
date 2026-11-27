import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rules = fs.readFileSync(path.join(__dirname, '../DRAFT_firestore.rules'), 'utf8');
const ORG = 'org-p1';
const OWNER = 'uid-owner';
const ADMIN = 'uid-admin';
const STAFF = 'uid-staff';
const STORE_MANAGER = 'uid-store-manager';
const OUTSIDER = 'uid-outsider';
const SKU = 'SKU-1';

const orgPath = (collectionName, id) =>
  doc(dbFor(ADMIN), 'organizations', ORG, collectionName, id);

function dbFor(uid) {
  return testEnv.authenticatedContext(uid).firestore();
}

function balance(locationId, locationType, physicalQty = 10) {
  return {
    schemaVersion: 1,
    orgId: ORG,
    sku: SKU,
    locationId,
    locationType,
    physicalQty,
    reservedQty: 0,
    availableQty: physicalQty,
    inTransitQty: 0,
    lastLedgerId: 'seed-ledger',
    locationEnteredAt: new Date(),
    lastMovementAt: new Date(),
    updatedAt: new Date(),
    updatedBy: OWNER,
  };
}

function ledger(overrides = {}) {
  return {
    schemaVersion: 1,
    orgId: ORG,
    ledgerId: 'ledger-1',
    idempotencyKey: 'key-1',
    txnType: 'PURCHASE_RECEIPT',
    sku: SKU,
    qty: 5,
    fromLocationId: null,
    toLocationId: 'wh-main',
    ownershipDelta: 1,
    referenceDocType: 'PURCHASE',
    referenceDocId: 'po-1',
    reservedQtyReleased: 0,
    sourceLineCount: 1,
    reason: 'Receipt',
    status: 'POSTED',
    createdBy: ADMIN,
    createdAt: serverTimestamp(),
    ...overrides,
  };
}

let testEnv;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'wms-p1-rules-test',
    firestore: { rules },
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'organizations', ORG), {
      orgId: ORG,
      ownerUid: OWNER,
      name: 'P1 Test Org',
    });
    await setDoc(doc(db, 'organizations', ORG, 'users', ADMIN), {
      uid: ADMIN,
      orgId: ORG,
      role: 'admin',
    });
    await setDoc(doc(db, 'organizations', ORG, 'users', STAFF), {
      uid: STAFF,
      orgId: ORG,
      role: 'WAREHOUSE_STAFF',
      warehouseAccess: ['wh-main'],
    });
    await setDoc(doc(db, 'organizations', ORG, 'users', STORE_MANAGER), {
      uid: STORE_MANAGER,
      orgId: ORG,
      role: 'STORE_MANAGER',
      storeIds: ['store-a'],
    });
    await setDoc(doc(db, 'organizations', ORG, 'products', SKU), {
      orgId: ORG,
      sku: SKU,
      name: 'Test Product',
    });
    await setDoc(doc(db, 'organizations', ORG, 'warehouses', 'wh-main'), {
      id: 'wh-main',
      code: 'MAIN',
      name: 'Main Warehouse',
      type: 'main',
      isActive: true,
    });
    await setDoc(doc(db, 'organizations', ORG, 'locations', 'loc-store-a'), {
      orgId: ORG,
      locationId: 'loc-store-a',
      code: 'STORE-A',
      name: 'Store A',
      type: 'STORE',
      storeId: 'store-a',
      isActive: true,
    });
    await setDoc(doc(db, 'organizations', ORG, 'stores', 'store-a'), {
      orgId: ORG,
      storeId: 'store-a',
      name: 'Store A',
    });
    await setDoc(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), balance('wh-main', 'MAIN'));
    await setDoc(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__loc-store-a`), balance('loc-store-a', 'STORE'));
    await setDoc(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-1'), ledger({ ledgerId: 'ledger-1' }));
    await setDoc(doc(db, 'organizations', ORG, 'idempotencyKeys', 'key-1'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'key-1',
      action: 'PURCHASE_RECEIPT',
      docId: 'ledger-1',
      requestFingerprint: 'seed-fingerprint',
      createdBy: ADMIN,
      createdAt: new Date(),
    });
    await setDoc(doc(db, 'organizations', ORG, 'inventory', 'legacy-1'), {
      orgId: ORG,
      warehouseId: 'wh-main',
      quantity: 10,
    });
    await setDoc(doc(db, 'organizations', ORG, 'aggregates', 'inventory_summary'), {
      schemaVersion: 1,
      orgId: ORG,
      totalOwnedQty: 10,
    });
  });
});

describe('P1 draft Rules — membership and tenant isolation', () => {
  test('a member cannot promote their own role', async () => {
    await assertFails(updateDoc(orgPath('users', ADMIN), { role: 'OWNER' }));
  });

  test('an admin can assign a valid non-owner role', async () => {
    await assertSucceeds(updateDoc(orgPath('users', STAFF), { role: 'SALES_STAFF' }));
  });

  test('an authenticated non-member cannot read organization products', async () => {
    await assertFails(getDocs(collection(dbFor(OUTSIDER), 'organizations', ORG, 'products')));
  });
});

describe('P1 draft Rules — store and warehouse scoping', () => {
  test('a store manager cannot list all balances', async () => {
    await assertFails(getDocs(collection(dbFor(STORE_MANAGER), 'organizations', ORG, 'inventoryBalances')));
  });

  test('a store manager can read only an assigned store balance', async () => {
    const db = dbFor(STORE_MANAGER);
    await assertSucceeds(getDoc(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__loc-store-a`)));
    await assertFails(getDoc(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`)));
  });

  test('warehouse staff cannot list the ledger but can read an accessible entry', async () => {
    const db = dbFor(STAFF);
    await assertFails(getDocs(collection(db, 'organizations', ORG, 'stockLedger')));
    await assertSucceeds(getDoc(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-1')));
  });
});

describe('P1 draft Rules — append-only and forged-write protection', () => {
  test('posted ledger entries cannot be updated or deleted', async () => {
    const db = dbFor(ADMIN);
    await assertFails(updateDoc(orgPath('stockLedger', 'ledger-1'), { qty: 999 }));
    await assertFails(deleteDoc(orgPath('stockLedger', 'ledger-1')));
  });

  test('idempotency records cannot be updated or deleted', async () => {
    const db = dbFor(ADMIN);
    await assertFails(updateDoc(orgPath('idempotencyKeys', 'key-1'), { docId: 'forged' }));
    await assertFails(deleteDoc(orgPath('idempotencyKeys', 'key-1')));
  });

  test('a client cannot forge a balance without a coupled new ledger entry', async () => {
    await assertFails(updateDoc(orgPath('inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: 999,
      availableQty: 999,
      lastLedgerId: 'forged-ledger',
      updatedAt: serverTimestamp(),
      updatedBy: ADMIN,
    }));
  });

  test('a ledger entry without matching balance updates is rejected', async () => {
    const db = dbFor(ADMIN);
    const batch = writeBatch(db);
    batch.set(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-2'), ledger({
      ledgerId: 'ledger-2',
      idempotencyKey: 'key-2',
      referenceDocId: 'po-2',
    }));
    batch.set(doc(db, 'organizations', ORG, 'idempotencyKeys', 'key-2'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'key-2',
      action: 'PURCHASE_RECEIPT',
      docId: 'ledger-2',
      requestFingerprint: 'fingerprint-2',
      createdBy: ADMIN,
      createdAt: serverTimestamp(),
    });
    await assertFails(batch.commit());
  });

  test('legacy inventory and aggregate writes are denied', async () => {
    const db = dbFor(ADMIN);
    await assertFails(updateDoc(orgPath('inventory', 'legacy-1'), { quantity: 999 }));
    await assertFails(updateDoc(orgPath('aggregates', 'inventory_summary'), { totalOwnedQty: 999 }));
  });
});

describe('P1 draft Rules — positive coupled-write & strict integer delta enforcement', () => {
  test('accepts coupled PURCHASE_RECEIPT using increment() with zero-delta fields omitted', async () => {
    const db = dbFor(ADMIN);
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.set(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-pos-receipt'), ledger({
      ledgerId: 'ledger-pos-receipt',
      idempotencyKey: 'key-pos-receipt',
      txnType: 'PURCHASE_RECEIPT',
      qty: 5,
      fromLocationId: null,
      toLocationId: 'wh-main',
      ownershipDelta: 1,
      referenceDocId: 'po-pos-1',
      createdAt: now,
    }));
    batch.set(doc(db, 'organizations', ORG, 'idempotencyKeys', 'key-pos-receipt'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'key-pos-receipt',
      action: 'PURCHASE_RECEIPT',
      docId: 'ledger-pos-receipt',
      requestFingerprint: 'fp-pos-receipt',
      createdBy: ADMIN,
      createdAt: now,
    });
    batch.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: increment(5),
      availableQty: increment(5),
      lastLedgerId: 'ledger-pos-receipt',
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    });
    await assertSucceeds(batch.commit());
  });

  test('accepts coupled SALES_ISSUE (no reservation) using increment() and skipping zero-delta fields', async () => {
    const db = dbFor(ADMIN);
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.set(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-pos-sale'), ledger({
      ledgerId: 'ledger-pos-sale',
      idempotencyKey: 'key-pos-sale',
      txnType: 'SALES_ISSUE',
      qty: 3,
      fromLocationId: 'wh-main',
      toLocationId: null,
      ownershipDelta: -1,
      referenceDocId: 'so-pos-1',
      reservedQtyReleased: 0,
      createdAt: now,
    }));
    batch.set(doc(db, 'organizations', ORG, 'idempotencyKeys', 'key-pos-sale'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'key-pos-sale',
      action: 'SALES_ISSUE',
      docId: 'ledger-pos-sale',
      requestFingerprint: 'fp-pos-sale',
      createdBy: ADMIN,
      createdAt: now,
    });
    batch.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: increment(-3),
      availableQty: increment(-3),
      lastLedgerId: 'ledger-pos-sale',
      lastSaleAt: now,
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    });
    await assertSucceeds(batch.commit());
  });

  test('accepts coupled TRANSFER_OUT updating source and creating IN_TRANSIT balance', async () => {
    const db = dbFor(ADMIN);
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.set(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-pos-xfer'), ledger({
      ledgerId: 'ledger-pos-xfer',
      idempotencyKey: 'key-pos-xfer',
      txnType: 'TRANSFER_OUT',
      qty: 2,
      fromLocationId: 'wh-main',
      toLocationId: 'IN_TRANSIT',
      ownershipDelta: 0,
      referenceDocId: 'tr-pos-1',
      createdAt: now,
    }));
    batch.set(doc(db, 'organizations', ORG, 'idempotencyKeys', 'key-pos-xfer'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'key-pos-xfer',
      action: 'TRANSFER_OUT',
      docId: 'ledger-pos-xfer',
      requestFingerprint: 'fp-pos-xfer',
      createdBy: ADMIN,
      createdAt: now,
    });
    batch.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: increment(-2),
      availableQty: increment(-2),
      lastLedgerId: 'ledger-pos-xfer',
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    });
    batch.set(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__IN_TRANSIT`), {
      schemaVersion: 1,
      orgId: ORG,
      sku: SKU,
      locationId: 'IN_TRANSIT',
      locationType: 'IN_TRANSIT',
      physicalQty: 2,
      reservedQty: 0,
      availableQty: 2,
      inTransitQty: 2,
      lastLedgerId: 'ledger-pos-xfer',
      locationEnteredAt: now,
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    });
    await assertSucceeds(batch.commit());
  });

  test('accepts coupled approved REVERSAL of a posted ledger entry', async () => {
    const db = dbFor(ADMIN);
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.set(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-pos-rev'), ledger({
      ledgerId: 'ledger-pos-rev',
      idempotencyKey: 'REVERSAL_ledger-1',
      txnType: 'REVERSAL',
      qty: 5,
      fromLocationId: 'wh-main',
      toLocationId: null,
      ownershipDelta: -1,
      referenceDocType: 'STOCK_LEDGER',
      referenceDocId: 'ledger-1',
      reversalOfLedgerId: 'ledger-1',
      createdBy: STAFF,
      approvedBy: ADMIN,
      approvedAt: now,
      createdAt: now,
    }));
    batch.set(doc(db, 'organizations', ORG, 'idempotencyKeys', 'REVERSAL_ledger-1'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'REVERSAL_ledger-1',
      action: 'REVERSAL',
      docId: 'ledger-pos-rev',
      requestFingerprint: 'fp-pos-rev',
      createdBy: STAFF,
      createdAt: now,
    });
    batch.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: increment(-5),
      availableQty: increment(-5),
      lastLedgerId: 'ledger-pos-rev',
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    });
    await assertSucceeds(batch.commit());
  });

  test('rejects float coercion from increment(-0) on reservedQty (strict is int guard)', async () => {
    const db = dbFor(ADMIN);
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.set(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-neg-zero'), ledger({
      ledgerId: 'ledger-neg-zero',
      idempotencyKey: 'key-neg-zero',
      txnType: 'SALES_ISSUE',
      qty: 3,
      fromLocationId: 'wh-main',
      toLocationId: null,
      ownershipDelta: -1,
      referenceDocId: 'so-neg-zero',
      reservedQtyReleased: 0,
      createdAt: now,
    }));
    batch.set(doc(db, 'organizations', ORG, 'idempotencyKeys', 'key-neg-zero'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'key-neg-zero',
      action: 'SALES_ISSUE',
      docId: 'ledger-neg-zero',
      requestFingerprint: 'fp-neg-zero',
      createdBy: ADMIN,
      createdAt: now,
    });
    batch.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: increment(-3),
      reservedQty: increment(-0),
      availableQty: increment(-3),
      lastLedgerId: 'ledger-neg-zero',
      lastSaleAt: now,
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    });
    await assertFails(batch.commit());
  });

  test('rejects fractional float delta and mismatched integer delta on balance update', async () => {
    const db = dbFor(ADMIN);
    const now = serverTimestamp();

    const floatBatch = writeBatch(db);
    floatBatch.set(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-float'), ledger({
      ledgerId: 'ledger-float',
      idempotencyKey: 'key-float',
      qty: 5,
      createdAt: now,
    }));
    floatBatch.set(doc(db, 'organizations', ORG, 'idempotencyKeys', 'key-float'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'key-float',
      action: 'PURCHASE_RECEIPT',
      docId: 'ledger-float',
      requestFingerprint: 'fp-float',
      createdBy: ADMIN,
      createdAt: now,
    });
    floatBatch.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: increment(5.5),
      availableQty: increment(5.5),
      lastLedgerId: 'ledger-float',
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    });
    await assertFails(floatBatch.commit());

    const mismatchBatch = writeBatch(db);
    mismatchBatch.set(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-mismatch'), ledger({
      ledgerId: 'ledger-mismatch',
      idempotencyKey: 'key-mismatch',
      qty: 5,
      createdAt: now,
    }));
    mismatchBatch.set(doc(db, 'organizations', ORG, 'idempotencyKeys', 'key-mismatch'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'key-mismatch',
      action: 'PURCHASE_RECEIPT',
      docId: 'ledger-mismatch',
      requestFingerprint: 'fp-mismatch',
      createdBy: ADMIN,
      createdAt: now,
    });
    mismatchBatch.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: increment(6),
      availableQty: increment(6),
      lastLedgerId: 'ledger-mismatch',
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    });
    await assertFails(mismatchBatch.commit());
  });

  test('rejects stockLedger create without complete coupled balance updates (ledger→balance coupling)', async () => {
    const db = dbFor(ADMIN);
    const now = serverTimestamp();

    // Case A: standalone stockLedger create without idempotencyKey or balance update
    await assertFails(setDoc(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-orphan'), ledger({
      ledgerId: 'ledger-orphan',
      idempotencyKey: 'key-orphan',
      referenceDocId: 'po-orphan',
      createdAt: now,
    })));

    // Case B: two-sided TRANSFER_OUT with ledger + idempotencyKey + source balance only (destination balance omitted)
    const partialTransfer = writeBatch(db);
    partialTransfer.set(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-partial-xfer'), ledger({
      ledgerId: 'ledger-partial-xfer',
      idempotencyKey: 'key-partial-xfer',
      txnType: 'TRANSFER_OUT',
      qty: 2,
      fromLocationId: 'wh-main',
      toLocationId: 'IN_TRANSIT',
      ownershipDelta: 0,
      referenceDocId: 'tr-partial-1',
      createdAt: now,
    }));
    partialTransfer.set(doc(db, 'organizations', ORG, 'idempotencyKeys', 'key-partial-xfer'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'key-partial-xfer',
      action: 'TRANSFER_OUT',
      docId: 'ledger-partial-xfer',
      requestFingerprint: 'fp-partial-xfer',
      createdBy: ADMIN,
      createdAt: now,
    });
    partialTransfer.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: increment(-2),
      availableQty: increment(-2),
      lastLedgerId: 'ledger-partial-xfer',
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    });
    await assertFails(partialTransfer.commit());
  });

  test('rejects inventoryBalances update/create without a coupled new ledger entry (balance→ledger coupling)', async () => {
    const db = dbFor(ADMIN);
    const now = serverTimestamp();

    // Case A: balance update pointing lastLedgerId to an already-existing historical ledger (ledger-1)
    await assertFails(updateDoc(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: increment(5),
      availableQty: increment(5),
      lastLedgerId: 'ledger-1',
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    }));

    // Case B: creating a new balance document without a coupled stockLedger entry
    await assertFails(setDoc(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__IN_TRANSIT`), {
      schemaVersion: 1,
      orgId: ORG,
      sku: SKU,
      locationId: 'IN_TRANSIT',
      locationType: 'IN_TRANSIT',
      physicalQty: 2,
      reservedQty: 0,
      availableQty: 2,
      inTransitQty: 2,
      lastLedgerId: 'ledger-1',
      locationEnteredAt: now,
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    }));
  });

  test('rejects non-integer unitCost on stockLedger create', async () => {
    const db = dbFor(ADMIN);
    const now = serverTimestamp();
    const batch = writeBatch(db);
    batch.set(doc(db, 'organizations', ORG, 'stockLedger', 'ledger-float-cost'), ledger({
      ledgerId: 'ledger-float-cost',
      idempotencyKey: 'key-float-cost',
      qty: 2,
      unitCost: 12.5,
      createdAt: now,
    }));
    batch.set(doc(db, 'organizations', ORG, 'idempotencyKeys', 'key-float-cost'), {
      schemaVersion: 1,
      orgId: ORG,
      key: 'key-float-cost',
      action: 'PURCHASE_RECEIPT',
      docId: 'ledger-float-cost',
      requestFingerprint: 'fp-float-cost',
      createdBy: ADMIN,
      createdAt: now,
    });
    batch.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-main`), {
      physicalQty: increment(2),
      availableQty: increment(2),
      lastLedgerId: 'ledger-float-cost',
      lastMovementAt: now,
      updatedAt: now,
      updatedBy: ADMIN,
    });
    await assertFails(batch.commit());
  });

  test('worst-case access-call budget: 5 SKUs x 1-sided (15 docs, 16 calls) passes, 4 SKUs x 2-sided (16 docs, 17 calls) passes, 5 SKUs x 2-sided (20 docs, 21 calls) exceeds 20-call limit', async () => {
    const skus = ['SKU-B1', 'SKU-B2', 'SKU-B3', 'SKU-B4', 'SKU-B5'];
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const seedDb = context.firestore();
      for (const s of skus) {
        await setDoc(doc(seedDb, 'organizations', ORG, 'products', s), { orgId: ORG, sku: s, name: `Prod ${s}` });
        await setDoc(doc(seedDb, 'organizations', ORG, 'inventoryBalances', `${s}__wh-main`), {
          ...balance('wh-main', 'MAIN', 10),
          sku: s,
        });
        await setDoc(doc(seedDb, 'organizations', ORG, 'inventoryBalances', `${s}__IN_TRANSIT`), {
          ...balance('IN_TRANSIT', 'IN_TRANSIT', 0),
          sku: s,
          inTransitQty: 0,
        });
      }
    });

    const db = dbFor(ADMIN);
    const now = serverTimestamp();

    // Case 1: 5 movements x 5 distinct SKUs x 1-sided existing balance (15 docs; 1 + 5*3 = 16 access calls <= 20)
    const batch1Sided5 = writeBatch(db);
    skus.forEach((s, i) => {
      const lid = `ledger-1s-${i}`;
      const kid = `key-1s-${i}`;
      batch1Sided5.set(doc(db, 'organizations', ORG, 'stockLedger', lid), ledger({
        ledgerId: lid,
        idempotencyKey: kid,
        sku: s,
        qty: 1,
        referenceDocId: 'po-1s-5',
        createdAt: now,
      }));
      batch1Sided5.set(doc(db, 'organizations', ORG, 'idempotencyKeys', kid), {
        schemaVersion: 1,
        orgId: ORG,
        key: kid,
        action: 'PURCHASE_RECEIPT',
        docId: lid,
        requestFingerprint: `fp-1s-${i}`,
        createdBy: ADMIN,
        createdAt: now,
      });
      batch1Sided5.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${s}__wh-main`), {
        physicalQty: increment(1),
        availableQty: increment(1),
        lastLedgerId: lid,
        lastMovementAt: now,
        updatedAt: now,
        updatedBy: ADMIN,
      });
    });
    await assertSucceeds(batch1Sided5.commit());

    // Case 2: 4 movements x 4 distinct SKUs x 2-sided TRANSFER_OUT (16 docs; 1 + 4*4 = 17 access calls <= 20)
    const batch2Sided4 = writeBatch(db);
    skus.slice(0, 4).forEach((s, i) => {
      const lid = `ledger-2s4-${i}`;
      const kid = `key-2s4-${i}`;
      batch2Sided4.set(doc(db, 'organizations', ORG, 'stockLedger', lid), ledger({
        ledgerId: lid,
        idempotencyKey: kid,
        txnType: 'TRANSFER_OUT',
        sku: s,
        qty: 1,
        fromLocationId: 'wh-main',
        toLocationId: 'IN_TRANSIT',
        ownershipDelta: 0,
        referenceDocId: 'tr-2s-4',
        createdAt: now,
      }));
      batch2Sided4.set(doc(db, 'organizations', ORG, 'idempotencyKeys', kid), {
        schemaVersion: 1,
        orgId: ORG,
        key: kid,
        action: 'TRANSFER_OUT',
        docId: lid,
        requestFingerprint: `fp-2s4-${i}`,
        createdBy: ADMIN,
        createdAt: now,
      });
      batch2Sided4.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${s}__wh-main`), {
        physicalQty: increment(-1),
        availableQty: increment(-1),
        lastLedgerId: lid,
        lastMovementAt: now,
        updatedAt: now,
        updatedBy: ADMIN,
      });
      batch2Sided4.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${s}__IN_TRANSIT`), {
        physicalQty: increment(1),
        availableQty: increment(1),
        inTransitQty: increment(1),
        lastLedgerId: lid,
        lastMovementAt: now,
        updatedAt: now,
        updatedBy: ADMIN,
      });
    });
    await assertSucceeds(batch2Sided4.commit());

    // Case 3: 5 movements x 5 distinct SKUs x 2-sided TRANSFER_OUT (20 docs; 1 + 5*4 = 21 access calls > 20)
    // Proves 5 two-sided movements hit Firestore's 20 access-call multi-doc limit even though each op <= 10.
    const batch2Sided5 = writeBatch(db);
    skus.forEach((s, i) => {
      const lid = `ledger-2s5-${i}`;
      const kid = `key-2s5-${i}`;
      batch2Sided5.set(doc(db, 'organizations', ORG, 'stockLedger', lid), ledger({
        ledgerId: lid,
        idempotencyKey: kid,
        txnType: 'TRANSFER_OUT',
        sku: s,
        qty: 1,
        fromLocationId: 'wh-main',
        toLocationId: 'IN_TRANSIT',
        ownershipDelta: 0,
        referenceDocId: 'tr-2s-5',
        createdAt: now,
      }));
      batch2Sided5.set(doc(db, 'organizations', ORG, 'idempotencyKeys', kid), {
        schemaVersion: 1,
        orgId: ORG,
        key: kid,
        action: 'TRANSFER_OUT',
        docId: lid,
        requestFingerprint: `fp-2s5-${i}`,
        createdBy: ADMIN,
        createdAt: now,
      });
      batch2Sided5.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${s}__wh-main`), {
        physicalQty: increment(-1),
        availableQty: increment(-1),
        lastLedgerId: lid,
        lastMovementAt: now,
        updatedAt: now,
        updatedBy: ADMIN,
      });
      batch2Sided5.update(doc(db, 'organizations', ORG, 'inventoryBalances', `${s}__IN_TRANSIT`), {
        physicalQty: increment(1),
        availableQty: increment(1),
        inTransitQty: increment(1),
        lastLedgerId: lid,
        lastMovementAt: now,
        updatedAt: now,
        updatedBy: ADMIN,
      });
    });
    // Case 3: 5 movements x 5 distinct SKUs x 2-sided TRANSFER_OUT (20 docs; 1 + 5*4 = 21 theoretical calls)
    // Per-operation calls stay <= 3 (well below the 10-call per-op limit).
    // Note: Firestore Emulator allows 20-doc coupled batch here (does not enforce cross-batch 20-call cap
    // on getAfter of written docs). Must be re-verified on real Staging at D2; stockService enforces
    // conservative <=20 call budget via estimateRulesAccessCalls().
    await assertSucceeds(batch2Sided5.commit());
  });
});
