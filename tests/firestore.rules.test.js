import * as firebase from '@firebase/rules-unit-testing';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load the Firestore rules
const firestoreRules = fs.readFileSync(
  path.join(__dirname, '../firestore.rules'),
  'utf8'
);

const isEmulatorRunning = process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_DATABASE_EMULATOR_HOST;

(isEmulatorRunning ? describe : describe.skip)('Firestore Security Rules', () => {
  let testEnv;

  beforeAll(async () => {
    try {
      testEnv = await firebase.initializeTestEnvironment({
        projectId: 'wms-test-project',
        firestore: {
          rules: firestoreRules,
        },
      });
    } catch (e) {
      console.warn('Firestore emulator not available for testing:', e.message);
    }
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

  describe('Organization Access', () => {
    test('1. Organization members can read their own org data', async () => {
      if (!testEnv) return;
      // Setup: Create an organization with a user
      const orgId = 'test-org-123';
      const ownerUid = 'user-owner-123';
      const memberUid = 'user-member-123';
      
      const ownerAuth = testEnv.authenticatedContext(ownerUid, {
        orgId,
        role: 'owner'
      });
      
      const memberAuth = testEnv.authenticatedContext(memberUid, {
        orgId,
        role: 'admin'
      });

      const ownerDb = testEnv.firestoreWithAuth(ownerAuth);
      const memberDb = testEnv.firestoreWithAuth(memberAuth);

      // Create organization
      await ownerDb.collection('organizations').doc(orgId).set({
        orgId,
        ownerUid,
        name: 'Test Organization',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Add member to users collection
      await ownerDb.collection('organizations').doc(orgId).collection('users').doc(memberUid).set({
        uid: memberUid,
        email: 'member@test.com',
        role: 'admin',
        orgId,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Test: Member can read organization data
      const orgDoc = await memberDb.collection('organizations').doc(orgId).get();
      expect(orgDoc.exists).toBe(true);
      expect(orgDoc.data().name).toBe('Test Organization');
    });

    test('2. Cannot create organization without orgId field', async () => {
      if (!testEnv) return;
      const ownerUid = 'user-owner-456';
      const ownerAuth = testEnv.authenticatedContext(ownerUid, {
        role: 'owner'
      });

      const ownerDb = testEnv.firestoreWithAuth(ownerAuth);

      // Try to create organization without orgId
      const orgRef = ownerDb.collection('organizations').doc('invalid-org');
      
      await firebase.assertFails(orgRef.set({
        ownerUid,
        name: 'Invalid Organization',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
        // Missing orgId field
      }));
    });

    test('3. Cannot update transaction with different orgId', async () => {
      if (!testEnv) return;
      const orgId = 'test-org-789';
      const adminUid = 'user-admin-789';
      
      const adminAuth = testEnv.authenticatedContext(adminUid, {
        orgId,
        role: 'admin'
      });

      const adminDb = testEnv.firestoreWithAuth(adminAuth);

      // Create organization and transaction
      await adminDb.collection('organizations').doc(orgId).set({
        orgId,
        ownerUid: adminUid,
        name: 'Test Organization',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      const txnRef = adminDb.collection('organizations').doc(orgId).collection('transactions').doc('txn-123');
      await txnRef.set({
        orgId,
        type: 'IN',
        warehouse: 'main',
        status: 'PENDING',
        items: [],
        total: 0,
        createdBy: adminUid,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Try to update with different orgId
      await firebase.assertFails(txnRef.update({
        orgId: 'different-org-id', // Different orgId
        status: 'LOCKED',
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }));
    });

    test('4. Cannot modify locked transaction fields except status and note', async () => {
      if (!testEnv) return;
      const orgId = 'test-org-locked';
      const adminUid = 'user-admin-locked';
      
      const adminAuth = testEnv.authenticatedContext(adminUid, {
        orgId,
        role: 'admin'
      });

      const adminDb = testEnv.firestoreWithAuth(adminAuth);

      // Create organization and locked transaction
      await adminDb.collection('organizations').doc(orgId).set({
        orgId,
        ownerUid: adminUid,
        name: 'Test Organization',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      const txnRef = adminDb.collection('organizations').doc(orgId).collection('transactions').doc('txn-locked');
      await txnRef.set({
        orgId,
        type: 'IN',
        warehouse: 'main',
        status: 'LOCKED', // Locked transaction
        items: [{ sku: 'TEST-001', qty: 10 }],
        total: 1000,
        createdBy: adminUid,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Try to modify locked transaction (should fail)
      await firebase.assertFails(txnRef.update({
        warehouse: 'different-warehouse', // Not allowed
        items: [{ sku: 'TEST-002', qty: 5 }], // Not allowed
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }));

      // But should be able to update status and note
      await firebase.assertSucceeds(txnRef.update({
        status: 'LOCKED',
        note: 'Updated note',
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }));
    });

    test('5. Non-members cannot access organization data', async () => {
      if (!testEnv) return;
      const orgId = 'test-org-private';
      const ownerUid = 'user-owner-private';
      const outsiderUid = 'user-outsider-999';
      
      const ownerAuth = testEnv.authenticatedContext(ownerUid, {
        orgId,
        role: 'owner'
      });
      
      const outsiderAuth = testEnv.authenticatedContext(outsiderUid); // No orgId in token

      const ownerDb = testEnv.firestoreWithAuth(ownerAuth);
      const outsiderDb = testEnv.firestoreWithAuth(outsiderAuth);

      // Create organization
      await ownerDb.collection('organizations').doc(orgId).set({
        orgId,
        ownerUid,
        name: 'Private Organization',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Try to access organization data as outsider (should fail)
      await firebase.assertFails(outsiderDb.collection('organizations').doc(orgId).get());
      
      // Try to access products as outsider (should fail)
      await firebase.assertFails(outsiderDb.collection('organizations').doc(orgId).collection('products').get());
      
      // Try to create transactions as outsider (should fail)
      await firebase.assertFails(outsiderDb.collection('organizations').doc(orgId).collection('transactions').add({
        orgId,
        type: 'IN',
        warehouse: 'main',
        items: [],
        total: 0
      }));
    });
  });

  describe('Role-Based Permissions', () => {
    test('Stock roles can manage products', async () => {
      if (!testEnv) return;
      const orgId = 'test-org-stock';
      const thukhoUid = 'user-thukho-123';
      
      const thukhoAuth = testEnv.authenticatedContext(thukhoUid, {
        orgId,
        role: 'thukho'
      });

      const thukhoDb = testEnv.firestoreWithAuth(thukhoAuth);

      // Create organization
      await thukhoDb.collection('organizations').doc(orgId).set({
        orgId,
        ownerUid: thukhoUid,
        name: 'Test Organization',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Should be able to create products
      await firebase.assertSucceeds(
        thukhoDb.collection('organizations').doc(orgId).collection('products').doc('PROD-001').set({
          orgId,
          sku: 'PROD-001',
          name: 'Test Product',
          unit: 'Cái',
          cost: 1000,
          price: 1500
        })
      );
    });

    test('Member role cannot manage products', async () => {
      if (!testEnv) return;
      const orgId = 'test-org-member';
      const memberUid = 'user-member-limited';
      
      const memberAuth = testEnv.authenticatedContext(memberUid, {
        orgId,
        role: 'member'
      });

      const memberDb = testEnv.firestoreWithAuth(memberAuth);

      // Create organization
      await memberDb.collection('organizations').doc(orgId).set({
        orgId,
        ownerUid: 'owner-123',
        name: 'Test Organization',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Should not be able to create products
      await firebase.assertFails(
        memberDb.collection('organizations').doc(orgId).collection('products').doc('PROD-002').set({
          orgId,
          sku: 'PROD-002',
          name: 'Test Product',
          unit: 'Cái',
          cost: 1000,
          price: 1500
        })
      );
    });
  });

  describe('Notification Security', () => {
    test('Users can only access their own notifications', async () => {
      if (!testEnv) return;
      const orgId = 'test-org-notif';
      const user1Uid = 'user-1-notif';
      const user2Uid = 'user-2-notif';
      
      const user1Auth = testEnv.authenticatedContext(user1Uid, {
        orgId,
        role: 'admin'
      });
      
      const user2Auth = testEnv.authenticatedContext(user2Uid, {
        orgId,
        role: 'member'
      });

      const user1Db = testEnv.firestoreWithAuth(user1Auth);
      const user2Db = testEnv.firestoreWithAuth(user2Auth);

      // Create organization
      await user1Db.collection('organizations').doc(orgId).set({
        orgId,
        ownerUid: user1Uid,
        name: 'Test Organization',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Create notification for user1
      await user1Db.collection('organizations').doc(orgId).collection('notifications').doc('notif-1').set({
        orgId,
        userId: user1Uid,
        title: 'Test Notification',
        message: 'This is for user1',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // User1 should be able to read their own notification
      await firebase.assertSucceeds(
        user1Db.collection('organizations').doc(orgId).collection('notifications').doc('notif-1').get()
      );

      // User2 should not be able to read user1's notification
      await firebase.assertFails(
        user2Db.collection('organizations').doc(orgId).collection('notifications').doc('notif-1').get()
      );
    });

    test('Cannot change notification userId', async () => {
      if (!testEnv) return;
      const orgId = 'test-org-notif-change';
      const userUid = 'user-notif-change';
      
      const userAuth = testEnv.authenticatedContext(userUid, {
        orgId,
        role: 'admin'
      });

      const userDb = testEnv.firestoreWithAuth(userAuth);

      // Create organization
      await userDb.collection('organizations').doc(orgId).set({
        orgId,
        ownerUid: userUid,
        name: 'Test Organization',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Create notification
      const notifRef = userDb.collection('organizations').doc(orgId).collection('notifications').doc('notif-change');
      await notifRef.set({
        orgId,
        userId: userUid,
        title: 'Test Notification',
        message: 'This is for user',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      // Try to change userId (should fail)
      await firebase.assertFails(notifRef.update({
        userId: 'different-user-123'
      }));
    });
  });
});
