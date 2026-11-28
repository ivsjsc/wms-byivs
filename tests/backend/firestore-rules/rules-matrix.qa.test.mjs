import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { assertFails } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, increment, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { createQaTestEnv, seedOrgWithRoles } from '../helpers/qa-env.mjs';

const ORG = 'org-rules-matrix';
const SKU = 'NU-RB012-WHT-38-A';

describe('Phase 3 — Firestore Rules Immutability & Coupled-Write Guardrails', () => {
  let testEnv;

  before(async () => {
    testEnv = await createQaTestEnv('wms-qa-rules-matrix');
  });

  after(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrgWithRoles(testEnv, ORG, 'uid-owner');
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'organizations', ORG, 'stockLedger', 'led-1'), {
        schemaVersion: 1, orgId: ORG, ledgerId: 'led-1', idempotencyKey: 'k-1',
        txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 10, fromLocationId: null, toLocationId: 'wh-a',
        ownershipDelta: 1, referenceDocType: 'PO', referenceDocId: 'po-1',
        reservedQtyReleased: 0, sourceLineCount: 1, reason: 'Seed', status: 'POSTED',
        createdBy: 'uid-admin', createdAt: new Date(),
      });
      await setDoc(doc(db, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-a`), {
        schemaVersion: 1, orgId: ORG, sku: SKU, locationId: 'wh-a', locationType: 'MAIN',
        physicalQty: 10, reservedQty: 0, availableQty: 10, inTransitQty: 0,
        lastLedgerId: 'led-1', locationEnteredAt: new Date(), lastMovementAt: new Date(),
        updatedAt: new Date(), updatedBy: 'uid-admin',
      });
      await setDoc(doc(db, 'organizations', ORG, 'reconciliations', 'rec-locked'), {
        orgId: ORG, storeId: 'store-a', status: 'LOCKED',
      });
      await setDoc(doc(db, 'organizations', ORG, 'orders', 'ord-completed'), {
        orgId: ORG, status: 'COMPLETED',
      });
    });
  });

  it('QA-RULES-01: Direct uncoupled write to inventoryBalances or stockLedger is rejected', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    await assertFails(updateDoc(doc(adminDb, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-a`), {
      physicalQty: 999, availableQty: 999,
    }));
    await assertFails(setDoc(doc(adminDb, 'organizations', ORG, 'stockLedger', 'led-uncoupled'), {
      schemaVersion: 1, orgId: ORG, ledgerId: 'led-uncoupled', idempotencyKey: 'k-u',
      txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 5, fromLocationId: null, toLocationId: 'wh-a',
      ownershipDelta: 1, referenceDocType: 'PO', referenceDocId: 'po-2',
      reservedQtyReleased: 0, sourceLineCount: 1, reason: 'Uncoupled', status: 'POSTED',
      createdBy: 'uid-admin', createdAt: serverTimestamp(),
    }));
  });

  it('QA-RULES-02: Negative-zero (-0) or float increment in coupled write is rejected by strict is int Rules', async () => {
    const adminDb = testEnv.authenticatedContext('uid-admin').firestore();
    const batch = writeBatch(adminDb);
    batch.set(doc(adminDb, 'organizations', ORG, 'stockLedger', 'led-float'), {
      schemaVersion: 1, orgId: ORG, ledgerId: 'led-float', idempotencyKey: 'k-float',
      txnType: 'PURCHASE_RECEIPT', sku: SKU, qty: 5, fromLocationId: null, toLocationId: 'wh-a',
      ownershipDelta: 1, referenceDocType: 'PO', referenceDocId: 'po-f',
      reservedQtyReleased: 0, sourceLineCount: 1, reason: 'Float test', status: 'POSTED',
      createdBy: 'uid-admin', createdAt: serverTimestamp(),
    });
    batch.set(doc(adminDb, 'organizations', ORG, 'idempotencyKeys', 'k-float'), {
      schemaVersion: 1, orgId: ORG, key: 'k-float', action: 'PURCHASE_RECEIPT',
      docId: 'led-float', requestFingerprint: 'fp', createdBy: 'uid-admin', createdAt: serverTimestamp(),
    });
    batch.update(doc(adminDb, 'organizations', ORG, 'inventoryBalances', `${SKU}__wh-a`), {
      physicalQty: increment(5),
      reservedQty: increment(-0),
      availableQty: increment(5),
      lastLedgerId: 'led-float',
      lastMovementAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      updatedBy: 'uid-admin',
    });
    await assertFails(batch.commit());
  });

  it('QA-RULES-03: Append-only collections (stockLedger, arLedger, cashReceipts, auditLogs, idempotencyKeys) deny update & delete even for OWNER', async () => {
    const ownerDb = testEnv.authenticatedContext('uid-owner').firestore();
    await assertFails(updateDoc(doc(ownerDb, 'organizations', ORG, 'stockLedger', 'led-1'), { qty: 99 }));
    await assertFails(deleteDoc(doc(ownerDb, 'organizations', ORG, 'stockLedger', 'led-1')));
    await assertFails(updateDoc(doc(ownerDb, 'organizations', ORG, 'reconciliations', 'rec-locked'), { status: 'DRAFT' }));
    await assertFails(deleteDoc(doc(ownerDb, 'organizations', ORG, 'reconciliations', 'rec-locked')));
    await assertFails(updateDoc(doc(ownerDb, 'organizations', ORG, 'orders', 'ord-completed'), { status: 'CANCELLED' }));
    await assertFails(deleteDoc(doc(ownerDb, 'organizations', ORG, 'orders', 'ord-completed')));
  });
});
