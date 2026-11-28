import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firestoreRules = fs.readFileSync(
  path.join(__dirname, '../DRAFT_firestore.rules'),
  'utf8',
);

const isEmulatorRunning = Boolean(
  process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_DATABASE_EMULATOR_HOST,
);

(isEmulatorRunning ? describe : describe.skip)('Firestore Security Rules (v2)', () => {
  let testEnv;

  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: 'wms-test-project',
      firestore: {
        rules: firestoreRules,
        host: '127.0.0.1',
        port: 8080,
      },
    });
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    if (testEnv) {
      await testEnv.clearFirestore();
    }
  });

  async function seedOrgAndUser(orgId, uid, role) {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'organizations', orgId), {
        orgId,
        ownerUid: uid,
        name: 'Test Organization',
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'organizations', orgId, 'users', uid), {
        uid,
        email: `${uid}@test.com`,
        role,
        orgId,
        createdAt: serverTimestamp(),
      });
    });
  }

  describe('Organization Access', () => {
    test('1. Organization members can read their own org data', async () => {
      const orgId = 'test-org-123';
      const ownerUid = 'user-owner-123';
      const memberUid = 'user-member-123';

      await seedOrgAndUser(orgId, ownerUid, 'OWNER');
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'organizations', orgId, 'users', memberUid), {
          uid: memberUid,
          email: 'member@test.com',
          role: 'ADMIN',
          orgId,
          createdAt: serverTimestamp(),
        });
      });

      const memberDb = testEnv.authenticatedContext(memberUid).firestore();
      const orgDoc = await assertSucceeds(getDoc(doc(memberDb, 'organizations', orgId)));
      expect(orgDoc.exists()).toBe(true);
      expect(orgDoc.data().name).toBe('Test Organization');
    });

    test('2. Cannot create organization without orgId field', async () => {
      const ownerUid = 'user-owner-456';
      const ownerDb = testEnv.authenticatedContext(ownerUid).firestore();

      await assertFails(
        setDoc(doc(ownerDb, 'organizations', 'invalid-org'), {
          ownerUid,
          name: 'Invalid Organization',
          createdAt: serverTimestamp(),
        }),
      );
    });

    test('3. Cannot update transaction with different orgId', async () => {
      const orgId = 'test-org-789';
      const adminUid = 'user-admin-789';
      await seedOrgAndUser(orgId, adminUid, 'ADMIN');

      const adminDb = testEnv.authenticatedContext(adminUid).firestore();
      const txnRef = doc(adminDb, 'organizations', orgId, 'transactions', 'txn-123');
      await assertSucceeds(
        setDoc(txnRef, {
          orgId,
          type: 'IN',
          warehouse: 'main',
          status: 'PENDING',
          items: [],
          total: 0,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        }),
      );

      await assertFails(
        updateDoc(txnRef, {
          orgId: 'different-org-id',
          status: 'LOCKED',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    test('4. Cannot modify locked transaction fields except status and note', async () => {
      const orgId = 'test-org-locked';
      const adminUid = 'user-admin-locked';
      await seedOrgAndUser(orgId, adminUid, 'ADMIN');

      const adminDb = testEnv.authenticatedContext(adminUid).firestore();
      const txnRef = doc(adminDb, 'organizations', orgId, 'transactions', 'txn-locked');
      await assertSucceeds(
        setDoc(txnRef, {
          orgId,
          type: 'IN',
          warehouse: 'main',
          status: 'LOCKED',
          items: [{ sku: 'TEST-001', qty: 10 }],
          total: 1000,
          createdBy: adminUid,
          createdAt: serverTimestamp(),
        }),
      );

      await assertFails(
        updateDoc(txnRef, {
          warehouse: 'different-warehouse',
          items: [{ sku: 'TEST-002', qty: 5 }],
          updatedAt: serverTimestamp(),
        }),
      );

      // LOCKED transactions are immutable in hardened Rules
      await assertFails(
        updateDoc(txnRef, {
          status: 'LOCKED',
          note: 'Updated note',
          updatedAt: serverTimestamp(),
        }),
      );
    });

    test('5. Non-members cannot access organization data', async () => {
      const orgId = 'test-org-private';
      const ownerUid = 'user-owner-private';
      const outsiderUid = 'user-outsider-999';
      await seedOrgAndUser(orgId, ownerUid, 'OWNER');

      const outsiderDb = testEnv.authenticatedContext(outsiderUid).firestore();
      await assertFails(getDoc(doc(outsiderDb, 'organizations', orgId)));
      await assertFails(getDocs(collection(outsiderDb, 'organizations', orgId, 'products')));
      await assertFails(
        addDoc(collection(outsiderDb, 'organizations', orgId, 'transactions'), {
          orgId,
          type: 'IN',
          warehouse: 'main',
          items: [],
          total: 0,
        }),
      );
    });
  });

  describe('Role-Based Permissions', () => {
    test('Stock roles can manage products', async () => {
      const orgId = 'test-org-stock';
      const thukhoUid = 'user-thukho-123';
      await seedOrgAndUser(orgId, thukhoUid, 'WAREHOUSE_MANAGER');

      const thukhoDb = testEnv.authenticatedContext(thukhoUid).firestore();
      await assertSucceeds(
        setDoc(doc(thukhoDb, 'organizations', orgId, 'products', 'PROD-001'), {
          orgId,
          sku: 'PROD-001',
          name: 'Test Product',
          unit: 'Cái',
          price: 1500,
        }),
      );
    });

    test('Member role cannot manage products', async () => {
      const orgId = 'test-org-member';
      const memberUid = 'user-member-limited';
      await seedOrgAndUser(orgId, memberUid, 'AUDITOR');

      const memberDb = testEnv.authenticatedContext(memberUid).firestore();
      await assertFails(
        setDoc(doc(memberDb, 'organizations', orgId, 'products', 'PROD-002'), {
          orgId,
          sku: 'PROD-002',
          name: 'Test Product',
          unit: 'Cái',
          price: 1500,
        }),
      );
    });
  });

  describe('Notification Security', () => {
    test('Users can only access their own notifications', async () => {
      const orgId = 'test-org-notif';
      const user1Uid = 'user-1-notif';
      const user2Uid = 'user-2-notif';
      await seedOrgAndUser(orgId, user1Uid, 'ADMIN');
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'organizations', orgId, 'users', user2Uid), {
          uid: user2Uid,
          email: 'user2@test.com',
          role: 'AUDITOR',
          orgId,
          createdAt: serverTimestamp(),
        });
      });

      const user1Db = testEnv.authenticatedContext(user1Uid).firestore();
      const user2Db = testEnv.authenticatedContext(user2Uid).firestore();

      await assertSucceeds(
        setDoc(doc(user1Db, 'organizations', orgId, 'notifications', 'notif-1'), {
          orgId,
          userId: user1Uid,
          title: 'Test Notification',
          message: 'This is for user1',
          createdAt: serverTimestamp(),
        }),
      );

      await assertSucceeds(getDoc(doc(user1Db, 'organizations', orgId, 'notifications', 'notif-1')));
      await assertFails(getDoc(doc(user2Db, 'organizations', orgId, 'notifications', 'notif-1')));
    });

    test('Cannot change notification userId', async () => {
      const orgId = 'test-org-notif-change';
      const userUid = 'user-notif-change';
      await seedOrgAndUser(orgId, userUid, 'ADMIN');

      const userDb = testEnv.authenticatedContext(userUid).firestore();
      const notifRef = doc(userDb, 'organizations', orgId, 'notifications', 'notif-change');
      await assertSucceeds(
        setDoc(notifRef, {
          orgId,
          userId: userUid,
          title: 'Test Notification',
          message: 'This is for user',
          createdAt: serverTimestamp(),
        }),
      );

      await assertFails(
        updateDoc(notifRef, {
          userId: 'different-user-123',
        }),
      );
    });
  });
});
