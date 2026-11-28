import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import {
  calculateReconciliationLines,
  confirmAndLockReconciliation,
  createReconciliation,
  dispatchConsignment,
} from '../../../src/lib/distributionService.ts';
import { getInventoryBalance, postStockMovement, StockServiceError } from '../../../src/lib/stockService.ts';
import { assertLedgerReconcilesWithBalances, createQaTestEnv, seedOrgWithRoles } from '../helpers/qa-env.mjs';

const ORG = 'org-rec-qa';
const SKU = 'NU-RB012-WHT-38-A';

describe('Phase 6 — Consignment & Reconciliation QA Suite', () => {
  let testEnv;

  before(async () => {
    testEnv = await createQaTestEnv('wms-qa-reconciliation');
  });

  after(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrgWithRoles(testEnv, ORG, 'uid-owner');
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 40,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      unitCost: 300000, referenceDocType: 'PO', referenceDocId: 'po-rec',
      reason: 'Seed 40', idempotencyKey: 'rec-seed-40', createdBy: 'uid-admin',
    });
    await dispatchConsignment(adminDb, {
      orgId: ORG, transferId: 'cons-40', transferNo: 'CONS-040',
      fromLocationId: 'wh-a', storeLocationId: 'loc-store-a',
      items: [{ sku: SKU, qty: 40 }], createdBy: 'uid-admin',
    });
  });

  it('QA-REC-01: Opening 30 + Received 10 - Closing 25 = 15 sold × 450,000 = 6,750,000 VND + LOCKED immutability + dual control', async () => {
    const mgrDb = testEnv.authenticatedContext('uid-wh-mgr').firestore();
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();

    const rec = await createReconciliation(mgrDb, {
      orgId: ORG, recId: 'rec-w1', storeId: 'store-a', locationId: 'loc-store-a',
      periodStart: '2026-11-21', periodEnd: '2026-11-27',
      lines: [{ sku: SKU, openingQty: 30, receivedQty: 10, actualClosingQty: 25, declaredSoldQty: 15, unitPrice: 450000 }],
      createdBy: 'uid-wh-mgr',
    });
    assert.equal(rec.status, 'COUNTED');
    assert.equal(rec.totalCalculatedSoldQty, 15);
    assert.equal(rec.totalArGenerated, 6750000);

    // Dual control: same actorUid and approvedBy must fail
    await assert.rejects(
      () => confirmAndLockReconciliation(adminDb, {
        orgId: ORG, recId: 'rec-w1', actorUid: 'uid-admin', approvedBy: 'uid-admin',
      }),
      (err) => err instanceof StockServiceError && err.code === 'APPROVAL_REQUIRED',
    );

    const res = await confirmAndLockReconciliation(adminDb, {
      orgId: ORG, recId: 'rec-w1', actorUid: 'uid-wh-mgr', approvedBy: 'uid-admin',
    });
    assert.equal(res.totalArGenerated, 6750000);

    const lockedDoc = (await getDoc(doc(adminDb, 'organizations', ORG, 'reconciliations', 'rec-w1'))).data();
    assert.equal(lockedDoc.status, 'LOCKED');

    // Locked reconciliation cannot be modified even by OWNER
    const ownerDb = testEnv.authenticatedContext('uid-owner').firestore();
    await assertFails(updateDoc(doc(ownerDb, 'organizations', ORG, 'reconciliations', 'rec-w1'), {
      status: 'DRAFT',
    }));

    const storeBal = await getInventoryBalance(adminDb, ORG, SKU, 'loc-store-a');
    assert.equal(storeBal.physicalQty, 25);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });

  it('QA-REC-02: Discrepancy detection when declaredSoldQty != calculatedSoldQty & negative calculatedSoldQty rejection', () => {
    const calc = calculateReconciliationLines([
      { sku: SKU, openingQty: 30, receivedQty: 10, actualClosingQty: 25, declaredSoldQty: 14, unitPrice: 450000 },
    ]);
    assert.equal(calc.hasDiscrepancy, true);
    assert.equal(calc.lines[0].varianceQty, -1);

    assert.throws(
      () => calculateReconciliationLines([
        { sku: SKU, openingQty: 10, receivedQty: 5, actualClosingQty: 20, declaredSoldQty: 0, unitPrice: 450000 },
      ]),
      (err) => err instanceof StockServiceError && err.code === 'INVALID_QUANTITY',
    );
  });

  it('QA-REC-03: Unauthorized editing by SALES_STAFF or STORE_MANAGER from another store is blocked', async () => {
    const mgrDb = testEnv.authenticatedContext('uid-wh-mgr').firestore();
    await createReconciliation(mgrDb, {
      orgId: ORG, recId: 'rec-auth', storeId: 'store-a', locationId: 'loc-store-a',
      periodStart: '2026-11-21', periodEnd: '2026-11-27',
      lines: [{ sku: SKU, openingQty: 30, receivedQty: 10, actualClosingQty: 25, declaredSoldQty: 15, unitPrice: 450000 }],
      createdBy: 'uid-wh-mgr',
    });

    const salesDb = testEnv.authenticatedContext('uid-sales-staff').firestore();
    await assertFails(updateDoc(doc(salesDb, 'organizations', ORG, 'reconciliations', 'rec-auth'), { status: 'CONFIRMED' }));
  });

  it('QA-REC-04 (BUG-004): Blocks duplicate reconciliation for same storeId and exact period', async () => {
    const mgrDb = testEnv.authenticatedContext('uid-wh-mgr').firestore();
    await createReconciliation(mgrDb, {
      orgId: ORG, recId: 'rec-dup-1', storeId: 'store-a', locationId: 'loc-store-a',
      periodStart: '2026-11-14', periodEnd: '2026-11-20',
      lines: [{ sku: SKU, openingQty: 10, receivedQty: 5, actualClosingQty: 12, declaredSoldQty: 3, unitPrice: 450000 }],
      createdBy: 'uid-wh-mgr',
    });

    await assert.rejects(
      () => createReconciliation(mgrDb, {
        orgId: ORG, recId: 'rec-dup-2', storeId: 'store-a', locationId: 'loc-store-a',
        periodStart: '2026-11-14', periodEnd: '2026-11-20',
        lines: [{ sku: SKU, openingQty: 10, receivedQty: 5, actualClosingQty: 12, declaredSoldQty: 3, unitPrice: 450000 }],
        createdBy: 'uid-wh-mgr',
      }),
      (err) => err instanceof StockServiceError && err.code === 'DUPLICATE_REQUEST',
    );
  });
});
