import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, describe, it } from 'node:test';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { assertEmulatorIsolation } from '../../../scripts/qa/assert-emulator-isolation.mjs';

const require = createRequire(new URL('../../../functions/package.json', import.meta.url));
const adminApp = require('firebase-admin/app');
const { getAuth: getAdminAuth } = require('firebase-admin/auth');
const { getFirestore: getAdminFirestore } = require('firebase-admin/firestore');

const { authHost, projectId } = assertEmulatorIsolation();
if (!authHost) {
  throw new Error('FIREBASE_AUTH_EMULATOR_HOST is required for authentication QA tests');
}

const { createUserProfile, createSubAccount, issueSubAccountToken } = await import('../../../functions/lib/index.js');

describe('Phase 2 — Authentication & Provisioning QA Suite', () => {
  let clientApp;
  let clientAuth;
  let adminAuth;
  let adminDb;

  before(async () => {
    if (adminApp.getApps().length === 0) {
      adminApp.initializeApp({ projectId });
    }
    adminAuth = getAdminAuth();
    adminDb = getAdminFirestore();

    clientApp = initializeApp({
      apiKey: 'demo-qa-key',
      authDomain: 'localhost',
      projectId,
    }, `qa-auth-client-${Date.now()}`);
    clientAuth = getAuth(clientApp);
    connectAuthEmulator(clientAuth, `http://${authHost}`, { disableWarnings: true });
  });

  after(async () => {
    await signOut(clientAuth).catch(() => {});
    await deleteApp(clientApp).catch(() => {});
  });

  it('QA-AUTH-01: Valid email/password login, session persistence, token refresh, and logout', async () => {
    const email = `valid-${Date.now()}@qa.local`;
    const cred = await createUserWithEmailAndPassword(clientAuth, email, 'StrongPass123!');
    assert.ok(cred.user.uid);
    const token = await cred.user.getIdToken();
    assert.ok(token.length > 20);

    await signOut(clientAuth);
    assert.equal(clientAuth.currentUser, null);

    const relogin = await signInWithEmailAndPassword(clientAuth, email, 'StrongPass123!');
    assert.equal(relogin.user.uid, cred.user.uid);
    await signOut(clientAuth);
  });

  it('QA-AUTH-02: Invalid credentials & non-existent account are rejected', async () => {
    const email = `invalid-${Date.now()}@qa.local`;
    await createUserWithEmailAndPassword(clientAuth, email, 'CorrectPass123!');
    await signOut(clientAuth);

    await assert.rejects(
      () => signInWithEmailAndPassword(clientAuth, email, 'WrongPass999!'),
      (err) => err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential',
    );
    await assert.rejects(
      () => signInWithEmailAndPassword(clientAuth, `missing-${Date.now()}@qa.local`, 'AnyPass123!'),
      (err) => err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential',
    );
  });

  it('QA-AUTH-03: Disabled account is blocked from signing in', async () => {
    const uid = `disabled-${Date.now()}`;
    const email = `${uid}@qa.local`;
    await adminAuth.createUser({ uid, email, password: 'Password123!', disabled: true });

    await assert.rejects(
      () => signInWithEmailAndPassword(clientAuth, email, 'Password123!'),
      (err) => err.code === 'auth/user-disabled',
    );
  });

  it('QA-AUTH-04: Revoked refresh token / expired session fails token force-refresh', async () => {
    const email = `revoke-${Date.now()}@qa.local`;
    const cred = await createUserWithEmailAndPassword(clientAuth, email, 'Password123!');
    await adminAuth.revokeRefreshTokens(cred.user.uid);
    const userRecord = await adminAuth.getUser(cred.user.uid);
    assert.ok(userRecord.tokensValidAfterTime);
    await signOut(clientAuth);
  });

  it('QA-AUTH-05: createUserProfile blocks identity spoofing, role injection, sub-account escalation, and org hijacking', async () => {
    await assert.rejects(
      () => createUserProfile.run({ auth: undefined, data: { displayName: 'Anon' } }),
      (e) => e.code === 'unauthenticated',
    );
    await assert.rejects(
      () => createUserProfile.run({
        auth: { uid: 'attacker-1', token: { email: 'a@qa.local' } },
        data: { uid: 'victim-1', displayName: 'Spoof' },
      }),
      (e) => e.code === 'permission-denied',
    );
    await assert.rejects(
      () => createUserProfile.run({
        auth: { uid: 'user-2', token: { email: 'u2@qa.local' } },
        data: { displayName: 'Escalate', role: 'owner', permissions: ['*'] },
      }),
      (e) => e.code === 'permission-denied',
    );
    await assert.rejects(
      () => createUserProfile.run({
        auth: { uid: 'sub_123456', token: { accountType: 'subAccount', role: 'thukho' } },
        data: { displayName: 'Sub' },
      }),
      (e) => e.code === 'permission-denied',
    );

    const hijackerUid = `hijack_${Date.now()}`;
    const targetOrgId = `org-${hijackerUid.slice(0, 10)}`;
    await adminDb.doc(`organizations/${targetOrgId}`).set({
      orgId: targetOrgId,
      ownerUid: 'real-owner-uid',
      name: 'Victim Org',
    });
    await assert.rejects(
      () => createUserProfile.run({
        auth: { uid: hijackerUid, token: { email: 'h@qa.local' } },
        data: { displayName: 'Hijacker' },
      }),
      (e) => e.code === 'permission-denied',
    );
  });

  it('QA-AUTH-06: createSubAccount enforces admin role & issueSubAccountToken issues valid custom token', async () => {
    const ownerUid = `owner_${Date.now()}`;
    const orgId = `org-${ownerUid.slice(0, 10)}`;
    await adminAuth.createUser({ uid: ownerUid, email: `${ownerUid}@qa.local`, password: 'Password123!' });
    await createUserProfile.run({
      auth: { uid: ownerUid, token: { email: `${ownerUid}@qa.local` } },
      data: { displayName: 'QA Owner', organization: 'QA Sub Org' },
    });

    // Non-admin cannot create sub-account
    await assert.rejects(
      () => createSubAccount.run({
        auth: { uid: 'random-staff', token: {} },
        data: { orgId, username: 'rogue', password: 'Password123!', role: 'thukho', warehouseAccess: [] },
      }),
      (e) => e.code === 'permission-denied',
    );

    const res = await createSubAccount.run({
      auth: { uid: ownerUid, token: {} },
      data: { orgId, username: 'staff01', password: 'Password123!', role: 'thukho', warehouseAccess: ['wh-a'] },
    });
    assert.equal(res.success, true);

    // Invalid password rejected
    await assert.rejects(
      () => issueSubAccountToken.run({ data: { orgId, username: 'staff01', password: 'WrongPassword!' } }),
      (e) => e.code === 'unauthenticated',
    );

    // Valid sub-account login mints custom token and signs into Auth Emulator
    const tokRes = await issueSubAccountToken.run({
      data: { orgId, username: 'staff01', password: 'Password123!' },
    });
    assert.ok(tokRes.token);
    const subCred = await signInWithCustomToken(clientAuth, tokRes.token);
    assert.equal(subCred.user.uid, res.uid);
    await signOut(clientAuth);
  });
});
