/**
 * Spark Plan Client-Side Onboarding & Privilege Escalation Rules Tests
 * Verifies that new owner onboarding works securely via DRAFT_firestore.rules
 * WITHOUT Cloud Functions deployed, and blocks all escalation vectors.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';

const PROJECT_ID = 'wms-spark-onboarding-test';
const RULES_PATH = path.resolve('DRAFT_firestore.rules');

let testEnv;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(RULES_PATH, 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

afterAll(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'organizations', 'org-victim'), {
      orgId: 'org-victim',
      name: 'Victim Org',
      ownerUid: 'victim-owner',
    });
    await setDoc(doc(db, 'organizations', 'org-victim', 'users', 'victim-owner'), {
      orgId: 'org-victim',
      uid: 'victim-owner',
      role: 'OWNER',
    });
    await setDoc(doc(db, 'organizations', 'org-victim', 'users', 'victim-admin'), {
      orgId: 'org-victim',
      uid: 'victim-admin',
      role: 'ADMIN',
    });
  });
});

describe('Spark Plan Client Onboarding & Escalation Guards (DRAFT_firestore.rules)', () => {
  test('allows legitimate new owner to bootstrap org + owner membership + userIndex without Functions', async () => {
    const uid = 'sparkowner123456';
    const orgId = `org-${uid.slice(0, 10)}`;
    const ctx = testEnv.authenticatedContext(uid, { email: 'spark@example.com' });
    const db = ctx.firestore();

    await assertSucceeds(
      setDoc(doc(db, 'organizations', orgId), {
        orgId,
        name: 'Spark Warehouse',
        ownerUid: uid,
        createdAt: serverTimestamp(),
      }),
    );

    await assertSucceeds(
      setDoc(doc(db, 'organizations', orgId, 'users', uid), {
        orgId,
        uid,
        email: 'spark@example.com',
        displayName: 'Spark Owner',
        role: 'owner',
        permissions: ['*'],
        orgs: [orgId],
      }),
    );

    await assertSucceeds(
      setDoc(doc(db, 'userIndex', uid), {
        uid,
        email: 'spark@example.com',
        orgs: [orgId],
      }),
    );

    const orgSnap = await getDoc(doc(db, 'organizations', orgId));
    expect(orgSnap.exists()).toBe(true);
    expect(orgSnap.data().ownerUid).toBe(uid);
  });

  test('blocks sub-account (@sub.wms-byivs.app or sub_*) from creating an owner organization', async () => {
    const subCtx = testEnv.authenticatedContext('sub_staff001', {
      email: 'staff--org-victim@sub.wms-byivs.app',
    });
    await assertFails(
      setDoc(doc(subCtx.firestore(), 'organizations', 'org-rogue-sub'), {
        orgId: 'org-rogue-sub',
        name: 'Rogue Org',
        ownerUid: 'sub_staff001',
      }),
    );
  });

  test('blocks outsider from creating owner/OWNER membership in an existing organization', async () => {
    const attacker = testEnv.authenticatedContext('attacker-001', { email: 'attacker@evil.com' });
    await assertFails(
      setDoc(doc(attacker.firestore(), 'organizations', 'org-victim', 'users', 'attacker-001'), {
        orgId: 'org-victim',
        uid: 'attacker-001',
        role: 'OWNER',
      }),
    );
    await assertFails(
      setDoc(doc(attacker.firestore(), 'organizations', 'org-victim', 'users', 'attacker-001'), {
        orgId: 'org-victim',
        uid: 'attacker-001',
        role: 'owner',
      }),
    );
  });

  test('blocks ADMIN from creating or promoting a user to lowercase "owner" or "OWNER"', async () => {
    const admin = testEnv.authenticatedContext('victim-admin', { email: 'admin@victim.com' });
    await assertFails(
      setDoc(doc(admin.firestore(), 'organizations', 'org-victim', 'users', 'new-puppet'), {
        orgId: 'org-victim',
        uid: 'new-puppet',
        role: 'owner',
      }),
    );
    await assertFails(
      setDoc(doc(admin.firestore(), 'organizations', 'org-victim', 'users', 'new-puppet'), {
        orgId: 'org-victim',
        uid: 'new-puppet',
        role: 'OWNER',
      }),
    );
  });

  test('blocks non-member from writing to another org userProfiles', async () => {
    const outsider = testEnv.authenticatedContext('outsider-999', { email: 'outsider@evil.com' });
    await assertFails(
      setDoc(doc(outsider.firestore(), 'organizations', 'org-victim', 'userProfiles', 'outsider-999'), {
        uid: 'outsider-999',
        role: 'OWNER',
      }),
    );
  });
});
