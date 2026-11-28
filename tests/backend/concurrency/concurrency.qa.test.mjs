import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  MAX_MOVEMENTS_PER_TXN,
  MAX_RULES_ACCESS_CALLS,
  estimateRulesAccessCalls,
  getInventoryBalance,
  postChunkedStockMovements,
  postStockMovement,
  reserveStock,
} from '../../../src/lib/stockService.ts';
import { confirmAndLockReconciliation, createReconciliation, dispatchConsignment } from '../../../src/lib/distributionService.ts';
import { assertLedgerReconcilesWithBalances, createQaTestEnv, seedOrgWithRoles } from '../helpers/qa-env.mjs';

const ORG = 'org-conc-qa';
const SKU = 'NU-RB012-WHT-38-A';

describe('Phase 7 — Concurrency, Transactions & Rules Budget QA Suite', () => {
  let testEnv;

  before(async () => {
    testEnv = await createQaTestEnv('wms-qa-concurrency');
  });

  after(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrgWithRoles(testEnv, ORG, 'uid-owner');
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 10,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      unitCost: 300000, referenceDocType: 'PO', referenceDocId: 'po-conc',
      reason: 'Seed 10', idempotencyKey: 'conc-seed-10', createdBy: 'uid-admin',
    });
  });

  it('QA-CONC-01: Two staff issuing the same remaining 10 units concurrently — at most 1 succeeds, zero negative stock', async () => {
    const staffDb = testEnv.authenticatedContext('uid-wh-staff').firestore();
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();

    const results = await Promise.allSettled([
      postStockMovement(staffDb, {
        orgId: ORG, txnType: 'SALES_ISSUE', sku: SKU, qty: 10,
        fromLocationId: 'wh-a', toLocationId: null, ownershipDelta: -1,
        referenceDocType: 'SO', referenceDocId: 'so-c1',
        reason: 'Concurrent issue 1', idempotencyKey: 'conc-iss-1', createdBy: 'uid-wh-staff',
      }),
      postStockMovement(adminDb, {
        orgId: ORG, txnType: 'SALES_ISSUE', sku: SKU, qty: 10,
        fromLocationId: 'wh-a', toLocationId: null, ownershipDelta: -1,
        referenceDocType: 'SO', referenceDocId: 'so-c2',
        reason: 'Concurrent issue 2', idempotencyKey: 'conc-iss-2', createdBy: 'uid-admin',
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    assert.equal(fulfilled.length, 1);
    assert.equal(rejected.length, 1);

    const bal = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(bal.physicalQty, 0);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });

  it('QA-CONC-02: Two users reserving the same 10 units concurrently — no over-reservation', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    const mgrDb = testEnv.authenticatedContext('uid-wh-mgr').firestore();

    const results = await Promise.allSettled([
      reserveStock(adminDb, ORG, SKU, 'wh-a', 8, 'ord-c1', 'uid-admin'),
      reserveStock(mgrDb, ORG, SKU, 'wh-a', 8, 'ord-c2', 'uid-wh-mgr'),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    assert.equal(fulfilled.length, 1);

    const bal = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(bal.reservedQty, 8);
    assert.equal(bal.availableQty, 2);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });

  it('QA-CONC-03: Concurrent reconciliation approval allows only one lock and zero duplicate AR', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    const mgrDb = testEnv.authenticatedContext('uid-wh-mgr').firestore();
    await dispatchConsignment(adminDb, {
      orgId: ORG, transferId: 'tr-c-rec', transferNo: 'TR-CR',
      fromLocationId: 'wh-a', storeLocationId: 'loc-store-a',
      items: [{ sku: SKU, qty: 10 }], createdBy: 'uid-admin',
    });
    await createReconciliation(mgrDb, {
      orgId: ORG, recId: 'rec-conc', storeId: 'store-a', locationId: 'loc-store-a',
      periodStart: '2026-11-21', periodEnd: '2026-11-27',
      lines: [{ sku: SKU, openingQty: 0, receivedQty: 10, actualClosingQty: 6, declaredSoldQty: 4, unitPrice: 450000 }],
      createdBy: 'uid-wh-mgr',
    });

    const results = await Promise.allSettled([
      confirmAndLockReconciliation(adminDb, { orgId: ORG, recId: 'rec-conc', actorUid: 'uid-wh-mgr', approvedBy: 'uid-admin' }),
      confirmAndLockReconciliation(mgrDb, { orgId: ORG, recId: 'rec-conc', actorUid: 'uid-wh-mgr', approvedBy: 'uid-admin' }),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    assert.equal(fulfilled.length, 1);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });

  it('QA-CONC-04: ADR-001 Rules budget headroom (MAX_MOVEMENTS_PER_TXN=4, MAX_RULES_ACCESS_CALLS=18) splits large batches safely', async () => {
    assert.equal(MAX_MOVEMENTS_PER_TXN, 4);
    assert.equal(MAX_RULES_ACCESS_CALLS, 18);

    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    const movements = Array.from({ length: 6 }, (_, i) => ({
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 1,
      fromLocationId: null, toLocationId: i % 2 === 0 ? 'wh-a' : 'wh-b', ownershipDelta: 1,
      referenceDocType: 'PO', referenceDocId: 'po-chunk-all',
      reason: `Chunk ${i}`, idempotencyKey: `chunk-k-${i}`, createdBy: 'uid-admin',
    }));
    const est = estimateRulesAccessCalls(movements.map((m) => ({ requests: [m] })));
    assert.ok(est > MAX_RULES_ACCESS_CALLS);

    const ledgerIds = await postChunkedStockMovements(adminDb, movements);
    assert.equal(ledgerIds.length, 6);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });
});
