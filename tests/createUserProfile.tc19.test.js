/**
 * TC19 — Privilege Escalation & Identity Spoofing Tests for createUserProfile
 * Runs against Firebase Auth + Firestore Emulators (localhost:9099 / localhost:8080).
 */
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Point Admin SDK to Firestore emulator & local Auth stub BEFORE importing functions
process.env.GCLOUD_PROJECT = 'wms-test-project';
process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || 'localhost:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:19099';

const { createUserProfile } = await import('../functions/lib/index.js');

const isEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

(isEmulator ? describe : describe.skip)('TC19: createUserProfile privilege escalation guard', () => {
  let db;
  let authStubServer;

  beforeAll(async () => {
    authStubServer = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ localId: 'ok' }));
    });
    await new Promise((resolve) => authStubServer.listen(19099, '127.0.0.1', resolve));

    if (getApps().length === 0) {
      initializeApp({ projectId: 'wms-test-project' });
    }
    db = getFirestore();
  });

  afterAll(async () => {
    if (authStubServer) {
      await new Promise((resolve) => authStubServer.close(resolve));
    }
  });

  test('TC19a: Rejects unauthenticated caller', async () => {
    await expect(
      createUserProfile.run({
        auth: undefined,
        data: { uid: 'victim-uid', displayName: 'Attacker' },
      })
    ).rejects.toMatchObject({ code: 'unauthenticated' });
  });

  test('TC19b: Blocks caller passing a different target uid (identity spoofing)', async () => {
    await expect(
      createUserProfile.run({
        auth: {
          uid: 'attacker-uid-12345',
          token: { email: 'attacker@test.com' },
        },
        data: {
          uid: 'victim-uid-99999',
          displayName: 'Attacker',
          organization: 'Hijacked Org',
        },
      })
    ).rejects.toMatchObject({ code: 'permission-denied' });
  });

  test('TC19c: Blocks sub-account from minting an owner organization/claims', async () => {
    await expect(
      createUserProfile.run({
        auth: {
          uid: 'sub_abcdef1234567890abcdef12',
          token: { email: 'staff@sub.wms-byivs.app', accountType: 'subAccount', role: 'thukho' },
        },
        data: {
          uid: 'sub_abcdef1234567890abcdef12',
          displayName: 'Rogue Staff',
        },
      })
    ).rejects.toMatchObject({ code: 'permission-denied' });
  });

  test('TC19d: Blocks hijacking an existing org owned by another user', async () => {
    const callerUid = 'newuser1234567890';
    const orgId = `org-${callerUid.slice(0, 10)}`;
    await db.doc(`organizations/${orgId}`).set({
      orgId,
      name: 'Existing Victim Org',
      ownerUid: 'other-owner-uid',
    });

    await expect(
      createUserProfile.run({
        auth: {
          uid: callerUid,
          token: { email: 'hijacker@test.com' },
        },
        data: {
          uid: callerUid,
          displayName: 'Hijacker',
        },
      })
    ).rejects.toMatchObject({ code: 'permission-denied' });
  });

  test('TC19e: Allows legitimate new user to create their own org & profile', async () => {
    const callerUid = 'legituser987654321';
    const res = await createUserProfile.run({
      auth: {
        uid: callerUid,
        token: { email: 'legit@test.com' },
      },
      data: {
        uid: callerUid,
        displayName: 'LegitOwner',
        organization: 'LegitWarehouse',
      },
    });

    expect(res.success).toBe(true);
    expect(res.orgId).toBe(`org-${callerUid.slice(0, 10)}`);
    const orgSnap = await db.doc(`organizations/${res.orgId}`).get();
    expect(orgSnap.exists).toBe(true);
    expect(orgSnap.get('ownerUid')).toBe(callerUid);
  });

  test('TC19f: Blocks regular user calling createUserProfile with role=OWNER (privilege escalation)', async () => {
    // Case 1: Regular user explicitly supplies role='OWNER' in request payload
    await expect(
      createUserProfile.run({
        auth: {
          uid: 'regularuser111222333',
          token: { email: 'regular@test.com' },
        },
        data: {
          uid: 'regularuser111222333',
          displayName: 'Escalator',
          role: 'OWNER',
        },
      })
    ).rejects.toMatchObject({ code: 'permission-denied' });

    // Case 2: Existing non-owner staff (e.g. SALES_STAFF) attempts to self-promote via createUserProfile
    await expect(
      createUserProfile.run({
        auth: {
          uid: 'staffuser444555666',
          token: { email: 'sales@test.com', role: 'SALES_STAFF', orgId: 'org-existing' },
        },
        data: {
          uid: 'staffuser444555666',
          displayName: 'Sales Escalator',
        },
      })
    ).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
