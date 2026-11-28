import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { doc, getDoc } from 'firebase/firestore';
import {
  cancelReservedOrder,
  completeOrderAndPostAr,
  computeDashboardKpis,
  confirmAndReserveOrder,
  createOrder,
  processCustomerReturnToQc,
  recordCashReceipt,
  shipReservedOrder,
} from '../../../src/lib/commercialService.ts';
import { getInventoryBalance, postStockMovement, StockServiceError } from '../../../src/lib/stockService.ts';
import { assertLedgerReconcilesWithBalances, createQaTestEnv, seedOrgWithRoles } from '../helpers/qa-env.mjs';

const ORG = 'org-orders-qa';
const SKU = 'NU-RB012-WHT-38-A';

describe('Phase 5 — Sales & Orders Workflow QA Suite', () => {
  let testEnv;

  before(async () => {
    testEnv = await createQaTestEnv('wms-qa-orders');
  });

  after(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrgWithRoles(testEnv, ORG, 'uid-owner');
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 100,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      unitCost: 300000, referenceDocType: 'PO', referenceDocId: 'po-ord-seed',
      reason: 'Seed 100', idempotencyKey: 'ord-seed-100', createdBy: 'uid-admin',
    });
  });

  it('QA-ORD-01: Full order workflow (20 pairs × 450,000 VND = 9M rev, 6M COGS, 3M GP, 5M collected, 4M AR)', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    const order = await createOrder(adminDb, {
      orgId: ORG, orderId: 'ord-20', orderNo: 'SO-0020', channel: 'WHOLESALE',
      customerId: 'cust-1', priceTier: 'L1', warehouseId: 'wh-a',
      items: [{ sku: SKU, qty: 20, unitPrice: 450000, discount: 0, lineTotal: 9000000, unitCostSnapshot: 300000 }],
      createdBy: 'uid-admin',
    });
    assert.equal(order.totalAmount, 9000000);
    assert.equal(order.cogsTotal, 6000000);
    assert.equal(order.grossProfit, 3000000);

    await confirmAndReserveOrder(adminDb, { orgId: ORG, orderId: 'ord-20', actorUid: 'uid-admin' });
    let bal = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(bal.reservedQty, 20);
    assert.equal(bal.availableQty, 80);

    await shipReservedOrder(adminDb, { orgId: ORG, orderId: 'ord-20', actorUid: 'uid-admin' });
    bal = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(bal.physicalQty, 80);
    assert.equal(bal.reservedQty, 0);
    assert.equal(bal.availableQty, 80);

    const ar = await completeOrderAndPostAr(adminDb, { orgId: ORG, orderId: 'ord-20', actorUid: 'uid-admin' });
    assert.equal(ar.amount, 9000000);

    await recordCashReceipt(adminDb, {
      orgId: ORG, receiptId: 'rcpt-5m', orderId: 'ord-20', counterpartyId: 'cust-1',
      method: 'BANK_TRANSFER', amount: 5000000, createdBy: 'uid-admin',
    });

    const ordSnap = await getDoc(doc(adminDb, 'organizations', ORG, 'orders', 'ord-20'));
    const kpis = computeDashboardKpis({
      balances: [bal],
      orders: [ordSnap.data()],
      arEntries: [{ amount: ar.amount, sourceType: 'ORDER_SALE' }],
      cashReceipts: [{ amount: 5000000 }],
    });
    assert.equal(kpis.revenue, 9000000);
    assert.equal(kpis.cogs, 6000000);
    assert.equal(kpis.grossProfit, 3000000);
    assert.equal(kpis.cashCollected, 5000000);
    assert.equal(kpis.arBalance, 4000000);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });

  it('QA-ORD-02: Order cancellation releases reserved stock cleanly', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await createOrder(adminDb, {
      orgId: ORG, orderId: 'ord-cancel', orderNo: 'SO-CANCEL', channel: 'WHOLESALE',
      customerId: 'cust-1', priceTier: 'L1', warehouseId: 'wh-a',
      items: [{ sku: SKU, qty: 15, unitPrice: 450000, discount: 0, lineTotal: 6750000, unitCostSnapshot: 300000 }],
      createdBy: 'uid-admin',
    });
    await confirmAndReserveOrder(adminDb, { orgId: ORG, orderId: 'ord-cancel', actorUid: 'uid-admin' });
    await cancelReservedOrder(adminDb, { orgId: ORG, orderId: 'ord-cancel', actorUid: 'uid-admin' });

    const bal = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(bal.physicalQty, 100);
    assert.equal(bal.reservedQty, 0);
    assert.equal(bal.availableQty, 100);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });

  it('QA-ORD-03: Livestream guard blocks reservation unless sizeConfirmed and addressConfirmed are true', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await createOrder(adminDb, {
      orgId: ORG, orderId: 'ord-live', orderNo: 'SO-LIVE', channel: 'LIVESTREAM',
      customerId: 'cust-1', priceTier: 'RETAIL', warehouseId: 'wh-a',
      items: [{ sku: SKU, qty: 2, unitPrice: 550000, discount: 0, lineTotal: 1100000, unitCostSnapshot: 300000 }],
      sizeConfirmed: true, addressConfirmed: false, createdBy: 'uid-admin',
    });
    await assert.rejects(
      () => confirmAndReserveOrder(adminDb, { orgId: ORG, orderId: 'ord-live', actorUid: 'uid-admin' }),
      (err) => err instanceof StockServiceError && err.code === 'INVALID_REQUEST',
    );
  });

  it('QA-ORD-04: Customer return routes stock to QC with ownershipDelta = +1', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await processCustomerReturnToQc(adminDb, {
      orgId: ORG, returnId: 'ret-1', orderId: 'ord-20', sku: SKU, qty: 3, unitCost: 300000, createdBy: 'uid-admin',
    });
    const qcBal = await getInventoryBalance(adminDb, ORG, SKU, 'QC');
    assert.equal(qcBal.physicalQty, 3);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });
});
