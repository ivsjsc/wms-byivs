import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, getDocs } from 'firebase/firestore';
import { postStockMovement } from '../../../src/lib/stockService.ts';
import { createQaTestEnv, seedOrgWithRoles } from '../helpers/qa-env.mjs';

const ORG = 'org-wh-qa';
const SKU = 'NU-RB012-WHT-38-A';

describe('Phase 4 — Warehouse Access Scoping QA Suite', () => {
  let testEnv;

  before(async () => {
    testEnv = await createQaTestEnv('wms-qa-warehouse');
  });

  after(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrgWithRoles(testEnv, ORG, 'uid-owner');
  });

  it('QA-WH-01: WAREHOUSE_STAFF can mutate assigned warehouse (wh-a) but is denied unassigned warehouse (wh-b) and list queries', async () => {
    const staffDb = testEnv.authenticatedContext('uid-wh-staff').firestore();
    await assertSucceeds(postStockMovement(staffDb, {
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 10,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      referenceDocType: 'PO', referenceDocId: 'po-wha',
      reason: 'Allowed wh-a', idempotencyKey: 'wh-a-ok', createdBy: 'uid-wh-staff',
    }));

    await assert.rejects(
      () => postStockMovement(staffDb, {
        orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 10,
        fromLocationId: null, toLocationId: 'wh-b', ownershipDelta: 1,
        referenceDocType: 'PO', referenceDocId: 'po-whb',
        reason: 'Denied wh-b', idempotencyKey: 'wh-b-deny', createdBy: 'uid-wh-staff',
      }),
      (err) => err?.code === 'permission-denied' || err?.code === 'CONTENTION_RETRY_EXHAUSTED',
    );

    await assertFails(getDocs(collection(staffDb, 'organizations', ORG, 'inventoryBalances')));
    await assertFails(getDocs(collection(staffDb, 'organizations', ORG, 'stockLedger')));
  });
});
