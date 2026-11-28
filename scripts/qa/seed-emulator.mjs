import { createRequire } from 'node:module';
import { assertEmulatorIsolation } from './assert-emulator-isolation.mjs';

const require = createRequire(new URL('../../functions/package.json', import.meta.url));
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');

const { projectId } = assertEmulatorIsolation();
if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error('ISOLATION_ERROR: FIREBASE_AUTH_EMULATOR_HOST is required for seeding');
}

if (getApps().length === 0) {
  initializeApp({ projectId });
}

const db = getFirestore();
const auth = getAuth();

export const QA_ORG_A = 'org-qa-alpha';
export const QA_ORG_B = 'org-qa-beta';

async function upsertAuthUser(uid, email, displayName, password = 'QaPassword123!') {
  try {
    await auth.getUser(uid);
    await auth.updateUser(uid, { email, displayName, disabled: false });
  } catch {
    await auth.createUser({ uid, email, displayName, password, emailVerified: true });
  }
}

export async function seedDeterministicQaData() {
  const users = [
    ['uid-qa-owner', 'owner@qa.local', 'QA Owner', 'OWNER', {}],
    ['uid-qa-admin', 'admin@qa.local', 'QA Admin', 'ADMIN', {}],
    ['uid-qa-wh-mgr', 'whmgr@qa.local', 'QA WH Manager', 'WAREHOUSE_MANAGER', {}],
    ['uid-qa-wh-staff', 'whstaff@qa.local', 'QA WH Staff', 'WAREHOUSE_STAFF', { warehouseAccess: ['wh-a'] }],
    ['uid-qa-sales-mgr', 'salesmgr@qa.local', 'QA Sales Manager', 'SALES_MANAGER', {}],
    ['uid-qa-sales-staff', 'salesstaff@qa.local', 'QA Sales Staff', 'SALES_STAFF', {}],
    ['uid-qa-store-mgr', 'storemgr@qa.local', 'QA Store Manager', 'STORE_MANAGER', { storeIds: ['store-a'] }],
    ['uid-qa-accountant', 'accountant@qa.local', 'QA Accountant', 'ACCOUNTANT', {}],
    ['uid-qa-auditor', 'auditor@qa.local', 'QA Auditor', 'AUDITOR', {}],
  ];

  for (const [uid, email, name] of users) {
    await upsertAuthUser(uid, email, name);
  }
  await upsertAuthUser('uid-qa-orgb-owner', 'orgb@qa.local', 'QA Org B Owner');
  await upsertAuthUser('uid-qa-no-org', 'noorg@qa.local', 'QA No Org');

  await db.doc(`organizations/${QA_ORG_A}`).set({
    orgId: QA_ORG_A,
    name: 'QA Alpha Warehouse',
    ownerUid: 'uid-qa-owner',
    createdAt: FieldValue.serverTimestamp(),
  });
  await db.doc(`organizations/${QA_ORG_B}`).set({
    orgId: QA_ORG_B,
    name: 'QA Beta Warehouse',
    ownerUid: 'uid-qa-orgb-owner',
    createdAt: FieldValue.serverTimestamp(),
  });

  for (const [uid, email, displayName, role, extra] of users) {
    await db.doc(`organizations/${QA_ORG_A}/users/${uid}`).set({
      orgId: QA_ORG_A,
      uid,
      email,
      displayName,
      role,
      ...extra,
    });
    await db.doc(`userIndex/${uid}`).set({
      uid,
      email,
      orgs: [QA_ORG_A],
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await db.doc(`organizations/${QA_ORG_B}/users/uid-qa-orgb-owner`).set({
    orgId: QA_ORG_B,
    uid: 'uid-qa-orgb-owner',
    email: 'orgb@qa.local',
    displayName: 'QA Org B Owner',
    role: 'OWNER',
  });

  await db.doc(`organizations/${QA_ORG_A}/locations/wh-a`).set({
    orgId: QA_ORG_A, locationId: 'wh-a', code: 'WH-A', name: 'Warehouse A', type: 'MAIN', isActive: true,
  });
  await db.doc(`organizations/${QA_ORG_A}/locations/wh-b`).set({
    orgId: QA_ORG_A, locationId: 'wh-b', code: 'WH-B', name: 'Warehouse B', type: 'WHOLESALE', isActive: true,
  });
  await db.doc(`organizations/${QA_ORG_A}/locations/loc-store-a`).set({
    orgId: QA_ORG_A, locationId: 'loc-store-a', code: 'STORE-A', name: 'Store A', type: 'STORE', storeId: 'store-a', isActive: true,
  });
  await db.doc(`organizations/${QA_ORG_A}/stores/store-a`).set({
    orgId: QA_ORG_A, storeId: 'store-a', code: 'ST-A', name: 'Store A', contractType: 'CONSIGNMENT', locationId: 'loc-store-a', status: 'ACTIVE', creditLimit: 50000000,
  });

  await db.doc(`organizations/${QA_ORG_A}/products/NU-RB012-WHT-38-A`).set({
    orgId: QA_ORG_A,
    sku: 'NU-RB012-WHT-38-A',
    brand: 'Reebok',
    category: 'NU',
    modelCode: 'RB012',
    color: 'WHT',
    size: '38',
    grade: 'A',
    name: 'Reebok Classic White 38',
    unit: 'PAIR',
    wholesalePrices: { L1: 450000, L2: 470000, L3: 490000 },
    retailPrice: 550000,
    trackSerial: false,
    status: 'ACTIVE',
  });
  await db.doc(`organizations/${QA_ORG_A}/productCosts/NU-RB012-WHT-38-A`).set({
    orgId: QA_ORG_A,
    sku: 'NU-RB012-WHT-38-A',
    costPrice: 300000,
  });
  await db.doc(`organizations/${QA_ORG_A}/customers/cust-qa-1`).set({
    orgId: QA_ORG_A,
    customerId: 'cust-qa-1',
    name: 'QA Wholesale Customer',
    creditLimit: 50000000,
  });

  console.log(`Seeded deterministic QA data into ${projectId} (${QA_ORG_A}, ${QA_ORG_B})`);
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}`) {
  seedDeterministicQaData().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
