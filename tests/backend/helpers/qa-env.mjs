import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { assertEmulatorIsolation } from '../../../scripts/qa/assert-emulator-isolation.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const RULES_PATH = path.resolve(__dirname, '../../../DRAFT_firestore.rules');
export const RULES_SOURCE = fs.readFileSync(RULES_PATH, 'utf8');

export async function createQaTestEnv(projectId) {
  assertEmulatorIsolation();
  if (!projectId || projectId === 'wms-byivs') {
    throw new Error(`Refusing unsafe projectId: ${projectId}`);
  }
  const [host, portStr] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
  return initializeTestEnvironment({
    projectId,
    firestore: {
      rules: RULES_SOURCE,
      host,
      port: Number(portStr),
    },
  });
}

export async function seedOrgWithRoles(testEnv, orgId, ownerUid = 'uid-owner') {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'organizations', orgId), {
      orgId,
      name: `QA Org ${orgId}`,
      ownerUid,
      createdAt: new Date(),
    });

    const roles = [
      [ownerUid, 'OWNER', {}],
      ['uid-admin', 'ADMIN', {}],
      ['uid-wh-mgr', 'WAREHOUSE_MANAGER', {}],
      ['uid-wh-staff', 'WAREHOUSE_STAFF', { warehouseAccess: ['wh-a'] }],
      ['uid-sales-mgr', 'SALES_MANAGER', {}],
      ['uid-sales-staff', 'SALES_STAFF', {}],
      ['uid-store-mgr', 'STORE_MANAGER', { storeIds: ['store-a'] }],
      ['uid-accountant', 'ACCOUNTANT', {}],
      ['uid-auditor', 'AUDITOR', {}],
    ];
    for (const [uid, role, extra] of roles) {
      await setDoc(doc(db, 'organizations', orgId, 'users', uid), {
        orgId,
        uid,
        role,
        ...extra,
      });
    }

    await setDoc(doc(db, 'organizations', orgId, 'locations', 'wh-a'), {
      orgId, locationId: 'wh-a', code: 'WH-A', name: 'Warehouse A', type: 'MAIN', isActive: true,
    });
    await setDoc(doc(db, 'organizations', orgId, 'locations', 'wh-b'), {
      orgId, locationId: 'wh-b', code: 'WH-B', name: 'Warehouse B', type: 'WHOLESALE', isActive: true,
    });
    await setDoc(doc(db, 'organizations', orgId, 'locations', 'loc-store-a'), {
      orgId, locationId: 'loc-store-a', code: 'STORE-A', name: 'Store A', type: 'STORE', storeId: 'store-a', isActive: true,
    });
    await setDoc(doc(db, 'organizations', orgId, 'stores', 'store-a'), {
      orgId, storeId: 'store-a', code: 'ST-A', name: 'Store A', contractType: 'CONSIGNMENT', locationId: 'loc-store-a', status: 'ACTIVE', creditLimit: 50000000,
    });
    await setDoc(doc(db, 'organizations', orgId, 'products', 'NU-RB012-WHT-38-A'), {
      orgId,
      sku: 'NU-RB012-WHT-38-A',
      brand: 'Reebok',
      category: 'NU',
      modelCode: 'RB012',
      color: 'WHT',
      size: '38',
      grade: 'A',
      name: 'Reebok Classic White 38',
      unit: 'PAIR',
      wholesalePrices: { L1: 450000, L2: 470000, L3: 490000 },
      retailPrice: 550000,
      trackSerial: false,
      status: 'ACTIVE',
    });
    await setDoc(doc(db, 'organizations', orgId, 'productCosts', 'NU-RB012-WHT-38-A'), {
      orgId, sku: 'NU-RB012-WHT-38-A', costPrice: 300000,
    });
    await setDoc(doc(db, 'organizations', orgId, 'customers', 'cust-1'), {
      orgId, customerId: 'cust-1', name: 'Customer 1', creditLimit: 50000000,
    });
  });
}

export async function assertLedgerReconcilesWithBalances(testEnv, orgId) {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const [ledgerSnap, balSnap, resSnap] = await Promise.all([
      getDocs(collection(db, 'organizations', orgId, 'stockLedger')),
      getDocs(collection(db, 'organizations', orgId, 'inventoryBalances')),
      getDocs(collection(db, 'organizations', orgId, 'stockReservations')),
    ]);

    const expectedPhysical = new Map();
    for (const d of ledgerSnap.docs) {
      const l = d.data();
      if (l.fromLocationId) {
        const k = `${l.sku}__${l.fromLocationId}`;
        expectedPhysical.set(k, (expectedPhysical.get(k) ?? 0) - l.qty);
      }
      if (l.toLocationId) {
        const k = `${l.sku}__${l.toLocationId}`;
        expectedPhysical.set(k, (expectedPhysical.get(k) ?? 0) + l.qty);
      }
    }

    const expectedReserved = new Map();
    for (const d of resSnap.docs) {
      const r = d.data();
      const k = `${r.sku}__${r.locationId}`;
      expectedReserved.set(k, (expectedReserved.get(k) ?? 0) + (r.qty - r.releasedQty));
    }

    for (const d of balSnap.docs) {
      const b = d.data();
      assert.equal(b.physicalQty, expectedPhysical.get(d.id) ?? 0, `Physical mismatch on ${d.id}`);
      assert.equal(b.reservedQty, expectedReserved.get(d.id) ?? 0, `Reserved mismatch on ${d.id}`);
      assert.equal(b.availableQty, b.physicalQty - b.reservedQty, `Available mismatch on ${d.id}`);
      assert.ok(b.physicalQty >= 0, `Negative physicalQty on ${d.id}`);
      assert.ok(b.reservedQty >= 0, `Negative reservedQty on ${d.id}`);
      assert.ok(b.availableQty >= 0, `Negative availableQty on ${d.id}`);
    }
  });
}
