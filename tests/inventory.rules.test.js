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
