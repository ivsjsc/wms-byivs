import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  getInventoryBalance,
  normalizeIntDelta,
  postReversal,
  postStockMovement,
  releaseReservation,
  reserveStock,
  StockServiceError,
} from '../../../src/lib/stockService.ts';
import {
  confirmInTransitReceipt,
  dispatchInTransitTransfer,
} from '../../../src/lib/distributionService.ts';
import { assertLedgerReconcilesWithBalances, createQaTestEnv, seedOrgWithRoles } from '../helpers/qa-env.mjs';

const ORG = 'org-inv-qa';
const SKU = 'NU-RB012-WHT-38-A';

describe('Phase 4 — Inventory Business Logic QA Suite', () => {
  let testEnv;

  before(async () => {
    testEnv = await createQaTestEnv('wms-qa-inventory');
  });

  after(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrgWithRoles(testEnv, ORG, 'uid-owner');
  });

  it('QA-INV-01..09: Core inventory lifecycle (receive 100, issue 20, reserve 10, release 10, transfer 30 A->B, confirm receipt, damage, adjustment) + invariant check', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    const mgrDb = testEnv.authenticatedContext('uid-wh-mgr').firestore();

    // 1. Receive 100 units into wh-a
    await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 100,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      unitCost: 300000, referenceDocType: 'PO', referenceDocId: 'po-100',
      reason: 'Receive 100 units', idempotencyKey: 'inv-recv-100', createdBy: 'uid-admin',
    });
    let balA = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(balA.physicalQty, 100);
    assert.equal(balA.availableQty, 100);

    // 2. Issue 20 units from wh-a -> physical 80
    await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'SALES_ISSUE', sku: SKU, qty: 20,
      fromLocationId: 'wh-a', toLocationId: null, ownershipDelta: -1,
      referenceDocType: 'SO', referenceDocId: 'so-20',
      reason: 'Issue 20 units', idempotencyKey: 'inv-issue-20', createdBy: 'uid-admin',
    });
    balA = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(balA.physicalQty, 80);
    assert.equal(balA.availableQty, 80);

    // 3. Reserve 10 units -> physical 80, reserved 10, available 70
    await reserveStock(adminDb, ORG, SKU, 'wh-a', 10, 'ord-res-10', 'uid-admin');
    balA = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(balA.physicalQty, 80);
    assert.equal(balA.reservedQty, 10);
    assert.equal(balA.availableQty, 70);

    // 4. Release 10 reserved units -> physical 80, reserved 0, available 80
    await releaseReservation(adminDb, ORG, SKU, 'wh-a', 10, 'ord-res-10', 'uid-admin');
    balA = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(balA.physicalQty, 80);
    assert.equal(balA.reservedQty, 0);
    assert.equal(balA.availableQty, 80);

    // 5. Transfer 30 units from wh-a to wh-b via IN_TRANSIT
    await dispatchInTransitTransfer(adminDb, {
      orgId: ORG, transferId: 'tr-30', transferNo: 'TR-030', type: 'WAREHOUSE_TRANSFER',
      fromLocationId: 'wh-a', toLocationId: 'wh-b',
      items: [{ sku: SKU, sentQty: 30 }], createdBy: 'uid-admin',
    });
    balA = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    const balTransit = await getInventoryBalance(adminDb, ORG, SKU, 'IN_TRANSIT');
    assert.equal(balA.physicalQty, 50);
    assert.equal(balTransit.physicalQty, 30);
    assert.equal(balTransit.inTransitQty, 30);

    // 6. Confirm transfer receipt at wh-b -> wh-b = 30, IN_TRANSIT = 0
    await confirmInTransitReceipt(adminDb, {
      orgId: ORG, transferId: 'tr-30',
      receivedItems: [{ sku: SKU, receivedQty: 30 }], receivedBy: 'uid-admin',
    });
    const balB = await getInventoryBalance(adminDb, ORG, SKU, 'wh-b');
    const balTransitAfter = await getInventoryBalance(adminDb, ORG, SKU, 'IN_TRANSIT');
    assert.equal(balB.physicalQty, 30);
    assert.equal(balTransitAfter.physicalQty, 0);

    // 7. Handle damaged stock (5 units moved from wh-a to DAMAGED)
    await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'DAMAGE', sku: SKU, qty: 5,
      fromLocationId: 'wh-a', toLocationId: 'DAMAGED', ownershipDelta: 0,
      referenceDocType: 'QC', referenceDocId: 'dmg-5',
      reason: 'Damaged in warehouse A', idempotencyKey: 'inv-dmg-5', createdBy: 'uid-admin',
    });
    const balDmg = await getInventoryBalance(adminDb, ORG, SKU, 'DAMAGED');
    assert.equal(balDmg.physicalQty, 5);

    // 8. Handle inventory adjustment (+2 units with dual control: staff creates, wh-mgr approves)
    await postStockMovement(mgrDb, {
      orgId: ORG, txnType: 'STOCK_ADJUSTMENT', sku: SKU, qty: 2,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      referenceDocType: 'ADJ', referenceDocId: 'adj-2',
      reason: 'Cycle count surplus', idempotencyKey: 'inv-adj-2',
      createdBy: 'uid-wh-staff', approvedBy: 'uid-wh-mgr',
    });
    balA = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(balA.physicalQty, 47); // 50 - 5 + 2

    // Total Owned = wh-a (47) + wh-b (30) + DAMAGED (5) = 82 (100 - 20 + 2)
    assert.equal(balA.physicalQty + balB.physicalQty + balDmg.physicalQty, 82);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });

  it('QA-INV-10: Attempt negative inventory & -0/float quantities are rejected', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 10,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      referenceDocType: 'PO', referenceDocId: 'po-10',
      reason: 'Seed 10', idempotencyKey: 'inv-neg-seed', createdBy: 'uid-admin',
    });

    await assert.rejects(
      () => postStockMovement(adminDb, {
        orgId: ORG, txnType: 'SALES_ISSUE', sku: SKU, qty: 11,
        fromLocationId: 'wh-a', toLocationId: null, ownershipDelta: -1,
        referenceDocType: 'SO', referenceDocId: 'so-11',
        reason: 'Oversell', idempotencyKey: 'inv-neg-fail', createdBy: 'uid-admin',
      }),
      (err) => err instanceof StockServiceError && err.code === 'NEGATIVE_STOCK',
    );

    assert.equal(Object.is(normalizeIntDelta(-0), 0), true);
    assert.throws(() => normalizeIntDelta(1.5), /safe integer/);
  });

  it('QA-INV-11: Duplicate inventory movement (same idempotencyKey) is idempotent & conflict is rejected', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    const req = {
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 25,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      referenceDocType: 'PO', referenceDocId: 'po-dup',
      reason: 'Dup check', idempotencyKey: 'inv-dup-key', createdBy: 'uid-admin',
    };
    const firstId = await postStockMovement(adminDb, req);
    const secondId = await postStockMovement(adminDb, req);
    assert.equal(secondId, firstId);

    // Same idempotencyKey with different qty -> IDEMPOTENCY_CONFLICT
    await assert.rejects(
      () => postStockMovement(adminDb, { ...req, qty: 99 }),
      (err) => err instanceof StockServiceError && err.code === 'IDEMPOTENCY_CONFLICT',
    );
    const balA = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(balA.physicalQty, 25);
  });

  it('QA-INV-12: Unauthorized stock adjustment (WAREHOUSE_STAFF self-approving) is rejected', async () => {
    const staffDb = testEnv.authenticatedContext('uid-wh-staff').firestore();
    await assert.rejects(
      () => postStockMovement(staffDb, {
        orgId: ORG, txnType: 'STOCK_ADJUSTMENT', sku: SKU, qty: 10,
        fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
        referenceDocType: 'ADJ', referenceDocId: 'adj-unauth',
        reason: 'Self adjust', idempotencyKey: 'inv-unauth-adj',
        createdBy: 'uid-wh-staff', approvedBy: 'uid-wh-staff',
      }),
    );
  });

  it('QA-INV-13: Cancel transfer via REVERSAL restores origin warehouse balance', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    const ownerDb = testEnv.authenticatedContext('uid-owner').firestore();
    await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 50,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      referenceDocType: 'PO', referenceDocId: 'po-rev',
      reason: 'Seed', idempotencyKey: 'inv-rev-seed', createdBy: 'uid-admin',
    });
    const outLedgerId = await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'TRANSFER_OUT', sku: SKU, qty: 20,
      fromLocationId: 'wh-a', toLocationId: 'IN_TRANSIT', ownershipDelta: 0,
      referenceDocType: 'TRANSFER', referenceDocId: 'tr-cancel',
      reason: 'Transfer out', idempotencyKey: 'inv-rev-out', createdBy: 'uid-admin',
    });
    await postReversal(ownerDb, ORG, outLedgerId, 'Transfer cancelled', 'uid-admin', 'uid-owner');
    const balA = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    const balTransit = await getInventoryBalance(adminDb, ORG, SKU, 'IN_TRANSIT');
    assert.equal(balA.physicalQty, 50);
    assert.equal(balTransit.physicalQty, 0);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });
});
