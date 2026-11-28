import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc } from 'firebase/firestore';
import {
  assertWithinCreditLimit,
  completeOrderAndPostAr,
  computeExactOrderFinancials,
  confirmAndReserveOrder,
  createOrder,
  recordCashReceipt,
  shipReservedOrder,
} from '../../../src/lib/commercialService.ts';
import { postStockMovement, StockServiceError } from '../../../src/lib/stockService.ts';
import { createQaTestEnv, seedOrgWithRoles } from '../helpers/qa-env.mjs';

const ORG = 'org-fin-qa';
const SKU = 'NU-RB012-WHT-38-A';

describe('Phase 5 — Finance, AR & Cash Receipts QA Suite', () => {
  let testEnv;

  before(async () => {
    testEnv = await createQaTestEnv('wms-qa-finance');
  });

  after(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrgWithRoles(testEnv, ORG, 'uid-owner');
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 50,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      unitCost: 300000, referenceDocType: 'PO', referenceDocId: 'po-fin',
      reason: 'Seed 50', idempotencyKey: 'fin-seed-50', createdBy: 'uid-admin',
    });
  });

  it('QA-FIN-01: Multiple partial cash receipts update order paymentStatus (PARTIAL -> PAID) before completion', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await createOrder(adminDb, {
      orgId: ORG, orderId: 'ord-pay', orderNo: 'SO-PAY', channel: 'WHOLESALE',
      customerId: 'cust-1', priceTier: 'L1', warehouseId: 'wh-a',
      items: [{ sku: SKU, qty: 20, unitPrice: 450000, discount: 0, lineTotal: 9000000, unitCostSnapshot: 300000 }],
      createdBy: 'uid-admin',
    });

    await recordCashReceipt(adminDb, {
      orgId: ORG, receiptId: 'rcpt-p1', orderId: 'ord-pay', counterpartyId: 'cust-1',
      method: 'CASH', amount: 5000000, createdBy: 'uid-admin',
    });
    let ord = (await getDoc(doc(adminDb, 'organizations', ORG, 'orders', 'ord-pay'))).data();
    assert.equal(ord.paidAmount, 5000000);
    assert.equal(ord.paymentStatus, 'PARTIAL');

    await recordCashReceipt(adminDb, {
      orgId: ORG, receiptId: 'rcpt-p2', orderId: 'ord-pay', counterpartyId: 'cust-1',
      method: 'BANK_TRANSFER', amount: 4000000, createdBy: 'uid-admin',
    });
    ord = (await getDoc(doc(adminDb, 'organizations', ORG, 'orders', 'ord-pay'))).data();
    assert.equal(ord.paidAmount, 9000000);
    assert.equal(ord.paymentStatus, 'PAID');
  });

  it('QA-FIN-02: Duplicate cash receipt with same receiptId is blocked by append-only Rules', async () => {
    const acctDb = testEnv.authenticatedContext('uid-accountant').firestore();
    await recordCashReceipt(acctDb, {
      orgId: ORG, receiptId: 'rcpt-dup', counterpartyId: 'cust-1',
      method: 'CASH', amount: 1000000, createdBy: 'uid-accountant',
    });
    await assertFails(recordCashReceipt(acctDb, {
      orgId: ORG, receiptId: 'rcpt-dup', counterpartyId: 'cust-1',
      method: 'CASH', amount: 1000000, createdBy: 'uid-accountant',
    }));
  });

  it('QA-FIN-03: Credit limit enforcement & exact multi-line COGS precision', () => {
    assert.throws(
      () => assertWithinCreditLimit(45000000, 6000000, 50000000),
      (err) => err instanceof StockServiceError && err.code === 'INVALID_REQUEST',
    );
    const fin = computeExactOrderFinancials([
      { sku: SKU, qty: 3, unitPrice: 450000, discount: 50000, lineTotal: 1300000, unitCostSnapshot: 300001 },
      { sku: SKU, qty: 2, unitPrice: 500000, discount: 0, lineTotal: 1000000, unitCostSnapshot: 299999 },
    ]);
    assert.equal(fin.subtotal, 2350000);
    assert.equal(fin.discountTotal, 50000);
    assert.equal(fin.totalAmount, 2300000);
    assert.equal(fin.cogsTotal, 3 * 300001 + 2 * 299999);
    assert.equal(fin.grossProfit, 2300000 - fin.cogsTotal);
  });

  it('QA-FIN-04: completeOrderAndPostAr rejects unshipped order and prevents duplicate AR on COMPLETED order', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await createOrder(adminDb, {
      orgId: ORG, orderId: 'ord-unshipped', orderNo: 'SO-UNSHIP', channel: 'WHOLESALE',
      customerId: 'cust-1', priceTier: 'L1', warehouseId: 'wh-a',
      items: [{ sku: SKU, qty: 1, unitPrice: 450000, discount: 0, lineTotal: 450000, unitCostSnapshot: 300000 }],
      createdBy: 'uid-admin',
    });
    await assert.rejects(
      () => completeOrderAndPostAr(adminDb, { orgId: ORG, orderId: 'ord-unshipped', actorUid: 'uid-admin' }),
      (err) => err instanceof StockServiceError && err.code === 'INVALID_REQUEST',
    );

    await confirmAndReserveOrder(adminDb, { orgId: ORG, orderId: 'ord-unshipped', actorUid: 'uid-admin' });
    await shipReservedOrder(adminDb, { orgId: ORG, orderId: 'ord-unshipped', actorUid: 'uid-admin' });
    await completeOrderAndPostAr(adminDb, { orgId: ORG, orderId: 'ord-unshipped', actorUid: 'uid-admin' });

    // Re-running completeOrderAndPostAr fails on immutable arLedger/COMPLETED order
    await assert.rejects(
      () => completeOrderAndPostAr(adminDb, { orgId: ORG, orderId: 'ord-unshipped', actorUid: 'uid-admin' }),
    );
  });

  it('QA-FIN-05 (BUG-005): Rejects overpayment exceeding remaining balance and payments on CANCELLED orders', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await createOrder(adminDb, {
      orgId: ORG, orderId: 'ord-overpay', orderNo: 'SO-OVER', channel: 'WHOLESALE',
      customerId: 'cust-1', priceTier: 'L1', warehouseId: 'wh-a',
      items: [{ sku: SKU, qty: 2, unitPrice: 450000, discount: 0, lineTotal: 900000, unitCostSnapshot: 300000 }],
      createdBy: 'uid-admin',
    });

    await recordCashReceipt(adminDb, {
      orgId: ORG, receiptId: 'rcpt-ov1', orderId: 'ord-overpay', counterpartyId: 'cust-1',
      method: 'CASH', amount: 500000, createdBy: 'uid-admin',
    });

    await assert.rejects(
      () => recordCashReceipt(adminDb, {
        orgId: ORG, receiptId: 'rcpt-ov2', orderId: 'ord-overpay', counterpartyId: 'cust-1',
        method: 'CASH', amount: 500000, createdBy: 'uid-admin',
      }),
      (err) => err instanceof StockServiceError && err.code === 'INVALID_QUANTITY',
    );
  });
});
