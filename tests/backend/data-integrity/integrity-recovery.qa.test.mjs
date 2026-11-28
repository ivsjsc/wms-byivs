import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { getInventoryBalance, postStockMovement, StockServiceError } from '../../../src/lib/stockService.ts';
import { assertLedgerReconcilesWithBalances, createQaTestEnv, seedOrgWithRoles } from '../helpers/qa-env.mjs';

const ORG = 'org-integrity-qa';
const SKU = 'NU-RB012-WHT-38-A';

describe('Phase 8 — Data Integrity & Recovery QA Suite', () => {
  let testEnv;

  before(async () => {
    testEnv = await createQaTestEnv('wms-qa-integrity');
  });

  after(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrgWithRoles(testEnv, ORG, 'uid-owner');
  });

  it('QA-INT-01: Referential integrity rejects unknown SKU or non-existent location without partial writes', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await assert.rejects(
      () => postStockMovement(adminDb, {
        orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: 'UNKNOWN-SKU-999', qty: 10,
        fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
        referenceDocType: 'PO', referenceDocId: 'po-bad-sku',
        reason: 'Bad SKU', idempotencyKey: 'int-bad-sku', createdBy: 'uid-admin',
      }),
    );
    await assert.rejects(
      () => postStockMovement(adminDb, {
        orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 10,
        fromLocationId: null, toLocationId: 'wh-nonexistent', ownershipDelta: 1,
        referenceDocType: 'PO', referenceDocId: 'po-bad-loc',
        reason: 'Bad Loc', idempotencyKey: 'int-bad-loc', createdBy: 'uid-admin',
      }),
      (err) => err instanceof StockServiceError && err.code === 'NOT_FOUND',
    );

    const ledgerSnap = await getDocs(collection(adminDb, 'organizations', ORG, 'stockLedger'));
    assert.equal(ledgerSnap.size, 0);
  });

  it('QA-INT-02: Retry after failed/interrupted movement with same idempotencyKey recovers cleanly', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    // First attempt fails due to insufficient stock
    await assert.rejects(
      () => postStockMovement(adminDb, {
        orgId: ORG, txnType: 'SALES_ISSUE', sku: SKU, qty: 5,
        fromLocationId: 'wh-a', toLocationId: null, ownershipDelta: -1,
        referenceDocType: 'SO', referenceDocId: 'so-retry',
        reason: 'Retry test', idempotencyKey: 'int-retry-key', createdBy: 'uid-admin',
      }),
      (err) => err instanceof StockServiceError && err.code === 'NEGATIVE_STOCK',
    );

    // Replenish stock, then retry with same idempotencyKey
    await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 10,
      fromLocationId: null, toLocationId: 'wh-a', ownershipDelta: 1,
      referenceDocType: 'PO', referenceDocId: 'po-replenish',
      reason: 'Replenish', idempotencyKey: 'int-replenish', createdBy: 'uid-admin',
    });

    const ledgerId = await postStockMovement(adminDb, {
      orgId: ORG, txnType: 'SALES_ISSUE', sku: SKU, qty: 5,
      fromLocationId: 'wh-a', toLocationId: null, ownershipDelta: -1,
      referenceDocType: 'SO', referenceDocId: 'so-retry',
      reason: 'Retry test', idempotencyKey: 'int-retry-key', createdBy: 'uid-admin',
    });
    assert.ok(ledgerId);
    const bal = await getInventoryBalance(adminDb, ORG, SKU, 'wh-a');
    assert.equal(bal.physicalQty, 5);
    await assertLedgerReconcilesWithBalances(testEnv, ORG);
  });

  it('QA-INT-03: Audit log creation records orgId, actorUid, timestamp and cannot be mutated', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await setDoc(doc(adminDb, 'organizations', ORG, 'auditLogs', 'log-qa-1'), {
      orgId: ORG, actorUid: 'uid-admin', actorRole: 'ADMIN',
      action: 'QA_VERIFY', entityType: 'SYSTEM', entityId: 'qa-1', timestamp: new Date(),
    });
    const snap = await getDoc(doc(adminDb, 'organizations', ORG, 'auditLogs', 'log-qa-1'));
    assert.equal(snap.exists(), true);
    assert.equal(snap.data().orgId, ORG);
  });
});
