import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, getDocs, collection, setDoc, updateDoc } from 'firebase/firestore';
import { createQaTestEnv, seedOrgWithRoles } from '../helpers/qa-env.mjs';

const ORG_A = 'org-rbac-qa-a';
const ORG_B = 'org-rbac-qa-b';
const SKU = 'NU-RB012-WHT-38-A';

const ALL_ROLES = [
  ['OWNER', 'uid-owner'],
  ['ADMIN', 'uid-admin'],
  ['WAREHOUSE_MANAGER', 'uid-wh-mgr'],
  ['WAREHOUSE_STAFF', 'uid-wh-staff'],
  ['SALES_MANAGER', 'uid-sales-mgr'],
  ['SALES_STAFF', 'uid-sales-staff'],
  ['STORE_MANAGER', 'uid-store-mgr'],
  ['ACCOUNTANT', 'uid-accountant'],
  ['AUDITOR', 'uid-auditor'],
];

describe('Phase 3 — Authorization & Multi-Tenant Security QA Suite', () => {
  let testEnv;

  before(async () => {
    testEnv = await createQaTestEnv('wms-qa-rbac-tenant');
  });

  after(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrgWithRoles(testEnv, ORG_A, 'uid-owner');
    await seedOrgWithRoles(testEnv, ORG_B, 'uid-orgb-owner');
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'organizations', ORG_A, 'arLedger', 'ar-1'), {
        orgId: ORG_A, entryId: 'ar-1', amount: 1000000, createdBy: 'uid-accountant',
      });
      await setDoc(doc(db, 'organizations', ORG_A, 'cashReceipts', 'rcpt-1'), {
        orgId: ORG_A, receiptId: 'rcpt-1', amount: 500000, createdBy: 'uid-accountant',
      });
      await setDoc(doc(db, 'organizations', ORG_A, 'invoices', 'inv-1'), {
        orgId: ORG_A, invoiceId: 'inv-1', total: 1000000,
      });
      await setDoc(doc(db, 'organizations', ORG_A, 'orders', 'ord-1'), {
        orgId: ORG_A, orderId: 'ord-1', status: 'DRAFT', storeId: 'store-a',
      });
      await setDoc(doc(db, 'organizations', ORG_A, 'orders', 'ord-other'), {
        orgId: ORG_A, orderId: 'ord-other', status: 'DRAFT', storeId: 'store-b',
      });
    });
  });

  it('QA-RBAC-01: Unauthenticated and no-org users are denied all org reads & writes', async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const outsiderDb = testEnv.authenticatedContext('uid-no-org').firestore();

    await assertFails(getDoc(doc(unauthDb, 'organizations', ORG_A)));
    await assertFails(getDoc(doc(unauthDb, 'organizations', ORG_A, 'products', SKU)));
    await assertFails(getDoc(doc(outsiderDb, 'organizations', ORG_A)));
    await assertFails(getDoc(doc(outsiderDb, 'organizations', ORG_A, 'products', SKU)));
    await assertFails(setDoc(doc(outsiderDb, 'organizations', ORG_A, 'orders', 'ord-x'), {
      orgId: ORG_A, status: 'DRAFT',
    }));
  });

  it('QA-RBAC-02: Cross-organization isolation blocks Org B owner from reading/writing Org A', async () => {
    const orgBOwnerDb = testEnv.authenticatedContext('uid-orgb-owner').firestore();
    await assertFails(getDoc(doc(orgBOwnerDb, 'organizations', ORG_A)));
    await assertFails(getDoc(doc(orgBOwnerDb, 'organizations', ORG_A, 'products', SKU)));
    await assertFails(getDoc(doc(orgBOwnerDb, 'organizations', ORG_A, 'arLedger', 'ar-1')));
    await assertFails(setDoc(doc(orgBOwnerDb, 'organizations', ORG_A, 'orders', 'ord-hijack'), {
      orgId: ORG_A, status: 'DRAFT',
    }));
  });

  it('QA-RBAC-03: 9-role matrix on productCosts, arLedger, cashReceipts, and invoices', async () => {
    const costReaders = new Set(['OWNER', 'ADMIN', 'ACCOUNTANT', 'SALES_MANAGER']);
    const arReaders = new Set(['OWNER', 'ADMIN', 'ACCOUNTANT', 'SALES_MANAGER']);
    const cashReaders = new Set(['OWNER', 'ADMIN', 'ACCOUNTANT', 'SALES_MANAGER', 'SALES_STAFF']);

    for (const [role, uid] of ALL_ROLES) {
      const db = testEnv.authenticatedContext(uid).firestore();
      if (costReaders.has(role)) {
        await assertSucceeds(getDoc(doc(db, 'organizations', ORG_A, 'productCosts', SKU)));
      } else {
        await assertFails(getDoc(doc(db, 'organizations', ORG_A, 'productCosts', SKU)));
      }

      if (arReaders.has(role)) {
        await assertSucceeds(getDoc(doc(db, 'organizations', ORG_A, 'arLedger', 'ar-1')));
      } else {
        await assertFails(getDoc(doc(db, 'organizations', ORG_A, 'arLedger', 'ar-1')));
      }

      if (cashReaders.has(role)) {
        await assertSucceeds(getDoc(doc(db, 'organizations', ORG_A, 'cashReceipts', 'rcpt-1')));
        await assertSucceeds(getDoc(doc(db, 'organizations', ORG_A, 'invoices', 'inv-1')));
      } else {
        await assertFails(getDoc(doc(db, 'organizations', ORG_A, 'cashReceipts', 'rcpt-1')));
        await assertFails(getDoc(doc(db, 'organizations', ORG_A, 'invoices', 'inv-1')));
      }
    }
  });

  it('QA-RBAC-04: Privilege escalation via client-side users/{uid} role update or stale custom claims is blocked', async () => {
    const staffDb = testEnv.authenticatedContext('uid-wh-staff', { role: 'owner', orgId: ORG_A }).firestore();
    // Even with spoofed custom claim role=owner, Firestore Rules check users/{uid} doc (WAREHOUSE_STAFF)
    await assertFails(getDoc(doc(staffDb, 'organizations', ORG_A, 'productCosts', SKU)));
    await assertFails(updateDoc(doc(staffDb, 'organizations', ORG_A, 'users', 'uid-wh-staff'), {
      role: 'OWNER',
    }));
    await assertFails(setDoc(doc(staffDb, 'organizations', ORG_A, 'users', 'uid-wh-staff'), {
      orgId: ORG_A, uid: 'uid-wh-staff', role: 'OWNER',
    }));
    // Self-updating allowed profile fields is permitted
    await assertSucceeds(updateDoc(doc(staffDb, 'organizations', ORG_A, 'users', 'uid-wh-staff'), {
      displayName: 'Updated Staff Name',
    }));
  });

  it('QA-RBAC-05: STORE_MANAGER is scoped to assigned storeIds and cannot list all orders/stores', async () => {
    const storeDb = testEnv.authenticatedContext('uid-store-mgr').firestore();
    await assertSucceeds(getDoc(doc(storeDb, 'organizations', ORG_A, 'stores', 'store-a')));
    await assertSucceeds(getDoc(doc(storeDb, 'organizations', ORG_A, 'orders', 'ord-1')));
    await assertFails(getDoc(doc(storeDb, 'organizations', ORG_A, 'orders', 'ord-other')));
    await assertFails(getDocs(collection(storeDb, 'organizations', ORG_A, 'orders')));
    await assertFails(getDocs(collection(storeDb, 'organizations', ORG_A, 'stores')));
  });

  it('QA-RBAC-06: AUDITOR is strictly read-only (cannot create auditLogs, orders, or products)', async () => {
    const auditorDb = testEnv.authenticatedContext('uid-auditor').firestore();
    await assertSucceeds(getDoc(doc(auditorDb, 'organizations', ORG_A, 'products', SKU)));
    await assertFails(setDoc(doc(auditorDb, 'organizations', ORG_A, 'auditLogs', 'log-auditor'), {
      orgId: ORG_A, actorUid: 'uid-auditor', action: 'TEST',
    }));
    await assertFails(setDoc(doc(auditorDb, 'organizations', ORG_A, 'orders', 'ord-aud'), {
      orgId: ORG_A, status: 'DRAFT',
    }));
    await assertFails(deleteDoc(doc(auditorDb, 'organizations', ORG_A, 'products', SKU)));
  });

  it('QA-RBAC-07: subAccountSecrets is completely inaccessible from client SDKs', async () => {
    const ownerDb = testEnv.authenticatedContext('uid-owner').firestore();
    await assertFails(getDoc(doc(ownerDb, 'subAccountSecrets', `${ORG_A}_staff01`)));
    await assertFails(setDoc(doc(ownerDb, 'subAccountSecrets', `${ORG_A}_staff01`), { passwordHash: 'x' }));
  });
});
