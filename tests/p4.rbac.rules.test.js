import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rules = fs.readFileSync(path.join(__dirname, '../DRAFT_firestore.rules'), 'utf8');

const ORG_A = 'org-rbac-a';
const ORG_B = 'org-rbac-b';
const SKU = 'NU-RB012-WHT-38-A';

const USERS = {
  OWNER: 'uid-owner',
  ADMIN: 'uid-admin',
  WAREHOUSE_MANAGER: 'uid-wh-mgr',
  WAREHOUSE_STAFF: 'uid-wh-staff',
  SALES_MANAGER: 'uid-sales-mgr',
  SALES_STAFF: 'uid-sales-staff',
  STORE_MANAGER: 'uid-store-mgr',
  ACCOUNTANT: 'uid-accountant',
  AUDITOR: 'uid-auditor',
  ORG_B_OWNER: 'uid-org-b-owner',
};

let testEnv;

function dbFor(uid) {
  return testEnv.authenticatedContext(uid).firestore();
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'wms-p4-rbac-test',
    firestore: { rules },
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'organizations', ORG_A), { orgId: ORG_A, ownerUid: USERS.OWNER, name: 'Org A' });
    await setDoc(doc(db, 'organizations', ORG_B), { orgId: ORG_B, ownerUid: USERS.ORG_B_OWNER, name: 'Org B' });

    const roleDocs = [
      [USERS.OWNER, { role: 'OWNER' }],
      [USERS.ADMIN, { role: 'ADMIN' }],
      [USERS.WAREHOUSE_MANAGER, { role: 'WAREHOUSE_MANAGER' }],
      [USERS.WAREHOUSE_STAFF, { role: 'WAREHOUSE_STAFF', warehouseAccess: ['wh-main'] }],
      [USERS.SALES_MANAGER, { role: 'SALES_MANAGER' }],
      [USERS.SALES_STAFF, { role: 'SALES_STAFF' }],
      [USERS.STORE_MANAGER, { role: 'STORE_MANAGER', storeIds: ['store-a'] }],
      [USERS.ACCOUNTANT, { role: 'ACCOUNTANT' }],
      [USERS.AUDITOR, { role: 'AUDITOR' }],
    ];
    for (const [uid, extra] of roleDocs) {
      await setDoc(doc(db, 'organizations', ORG_A, 'users', uid), { uid, orgId: ORG_A, ...extra });
    }
    await setDoc(doc(db, 'organizations', ORG_B, 'users', USERS.ORG_B_OWNER), {
      uid: USERS.ORG_B_OWNER, orgId: ORG_B, role: 'OWNER',
    });

    await setDoc(doc(db, 'organizations', ORG_A, 'products', SKU), { orgId: ORG_A, sku: SKU, name: 'Reebok A' });
    await setDoc(doc(db, 'organizations', ORG_A, 'productCosts', SKU), { orgId: ORG_A, sku: SKU, costPrice: 500000 });
    await setDoc(doc(db, 'organizations', ORG_A, 'auditLogs', 'log-1'), {
      orgId: ORG_A, actorUid: USERS.ADMIN, action: 'INIT', timestamp: new Date(),
    });
    await setDoc(doc(db, 'organizations', ORG_A, 'arLedger', 'ar-1'), {
      orgId: ORG_A, amount: 1000000, createdBy: USERS.ACCOUNTANT,
    });
    await setDoc(doc(db, 'organizations', ORG_A, 'cashReceipts', 'rcpt-1'), {
      orgId: ORG_A, amount: 500000, createdBy: USERS.ACCOUNTANT,
    });
    await setDoc(doc(db, 'organizations', ORG_A, 'reconciliations', 'rec-locked'), {
      orgId: ORG_A, storeId: 'store-a', status: 'LOCKED',
    });
    await setDoc(doc(db, 'organizations', ORG_A, 'reconciliations', 'rec-other-store'), {
      orgId: ORG_A, storeId: 'store-b', status: 'COUNTED',
    });
  });
});

describe('P4 Hardening — 9-Role RBAC, Tenant Isolation & Audit Immutability (TC14, TC15)', () => {
  test('productCosts read matrix strictly enforces 4 allowed roles and denies the other 5 roles', async () => {
    const allowed = [USERS.OWNER, USERS.ADMIN, USERS.ACCOUNTANT, USERS.SALES_MANAGER];
    const denied = [USERS.WAREHOUSE_MANAGER, USERS.WAREHOUSE_STAFF, USERS.SALES_STAFF, USERS.STORE_MANAGER, USERS.AUDITOR];

    for (const uid of allowed) {
      await assertSucceeds(getDoc(doc(dbFor(uid), 'organizations', ORG_A, 'productCosts', SKU)));
    }
    for (const uid of denied) {
      await assertFails(getDoc(doc(dbFor(uid), 'organizations', ORG_A, 'productCosts', SKU)));
    }
  });

  test('auditLogs is append-only: non-auditors can create own log, AUDITOR cannot create, NOBODY (even OWNER) can update or delete', async () => {
    await assertSucceeds(setDoc(doc(dbFor(USERS.ADMIN), 'organizations', ORG_A, 'auditLogs', 'log-2'), {
      orgId: ORG_A, actorUid: USERS.ADMIN, action: 'TEST', timestamp: new Date(),
    }));
    await assertFails(setDoc(doc(dbFor(USERS.AUDITOR), 'organizations', ORG_A, 'auditLogs', 'log-auditor'), {
      orgId: ORG_A, actorUid: USERS.AUDITOR, action: 'FORBIDDEN', timestamp: new Date(),
    }));
    await assertFails(updateDoc(doc(dbFor(USERS.OWNER), 'organizations', ORG_A, 'auditLogs', 'log-1'), { action: 'TAMPERED' }));
    await assertFails(deleteDoc(doc(dbFor(USERS.OWNER), 'organizations', ORG_A, 'auditLogs', 'log-1')));
  });

  test('cross-tenant isolation: ORG_B owner cannot read or write any collection in ORG_A', async () => {
    const dbB = dbFor(USERS.ORG_B_OWNER);
    await assertFails(getDoc(doc(dbB, 'organizations', ORG_A, 'products', SKU)));
    await assertFails(getDoc(doc(dbB, 'organizations', ORG_A, 'productCosts', SKU)));
    await assertFails(getDoc(doc(dbB, 'organizations', ORG_A, 'auditLogs', 'log-1')));
    await assertFails(setDoc(doc(dbB, 'organizations', ORG_A, 'auditLogs', 'log-cross'), {
      orgId: ORG_A, actorUid: USERS.ORG_B_OWNER, action: 'HACK',
    }));
  });

  test('STORE_MANAGER store scoping on reconciliations + LOCKED reconciliation immutability', async () => {
    const dbStore = dbFor(USERS.STORE_MANAGER);
    await assertSucceeds(getDoc(doc(dbStore, 'organizations', ORG_A, 'reconciliations', 'rec-locked')));
    await assertFails(getDoc(doc(dbStore, 'organizations', ORG_A, 'reconciliations', 'rec-other-store')));
    // LOCKED reconciliation cannot be updated even by OWNER
    await assertFails(updateDoc(doc(dbFor(USERS.OWNER), 'organizations', ORG_A, 'reconciliations', 'rec-locked'), {
      orgId: ORG_A, status: 'DRAFT',
    }));
  });

  test('arLedger and cashReceipts are strictly append-only (update/delete denied even for OWNER)', async () => {
    await assertFails(updateDoc(doc(dbFor(USERS.OWNER), 'organizations', ORG_A, 'arLedger', 'ar-1'), { amount: 0 }));
    await assertFails(deleteDoc(doc(dbFor(USERS.OWNER), 'organizations', ORG_A, 'arLedger', 'ar-1')));
    await assertFails(updateDoc(doc(dbFor(USERS.OWNER), 'organizations', ORG_A, 'cashReceipts', 'rcpt-1'), { amount: 0 }));
    await assertFails(deleteDoc(doc(dbFor(USERS.OWNER), 'organizations', ORG_A, 'cashReceipts', 'rcpt-1')));
  });
});
