import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  signOut as fbSignOut,
} from './firebase';

export type Role = 'owner' | 'admin' | 'ketoankho' | 'thukho' | 'nhanviensale' | 'khach3pl';

export interface OrgMembership {
  orgId: string;
  orgName: string;
  role: Role;
  permissions: string[];
}

const LAST_ORG_KEY = 'wms.lastOrgId';

export function getLastOrgId(): string | null {
  return localStorage.getItem(LAST_ORG_KEY);
}

export function setLastOrgId(orgId: string) {
  localStorage.setItem(LAST_ORG_KEY, orgId);
}

export async function loginWithGoogle(): Promise<{ uid: string; email: string }> {
  const cred = await signInWithPopup(auth, googleProvider);
  const u = cred.user;
  if (!u.email) throw new Error('Tài khoản Google không có email.');

  // Look up existing memberships
  const memberships = await listMemberships(u.uid);
  if (memberships.length === 0) {
    // Auto-provision org for new owner
    const orgId = `org-${u.uid.slice(0, 10)}`;
    await setDoc(doc(db, 'organizations', orgId), {
      orgId,
      name: u.displayName ? `${u.displayName} – Kho` : 'Kho của tôi',
      ownerUid: u.uid,
      createdAt: serverTimestamp(),
      featureFlags: { lot: true, serial: true, hsCode: false },
    });
    await setDoc(doc(db, 'organizations', orgId, 'users', u.uid), {
      email: u.email,
      displayName: u.displayName ?? '',
      role: 'owner',
      permissions: ['*'],
      orgs: [orgId],
      createdAt: serverTimestamp(),
    });
    setLastOrgId(orgId);
  } else {
    // Restore last org if it still belongs to user, otherwise pick first
    const last = getLastOrgId();
    const target = memberships.find((m) => m.orgId === last) ?? memberships[0];
    setLastOrgId(target.orgId);
  }

  return { uid: u.uid, email: u.email };
}

export async function listMemberships(uid: string): Promise<OrgMembership[]> {
  // Note: in production a callable function should index user→orgs. For now we read user's known orgs via /users root index.
  const idxRef = doc(db, 'userIndex', uid);
  const idx = await getDoc(idxRef);
  const orgIds: string[] = (idx.exists() && (idx.data().orgs as string[])) || [];
  const out: OrgMembership[] = [];
  for (const orgId of orgIds) {
    const orgSnap = await getDoc(doc(db, 'organizations', orgId));
    const userSnap = await getDoc(doc(db, 'organizations', orgId, 'users', uid));
    if (orgSnap.exists() && userSnap.exists()) {
      const u = userSnap.data();
      out.push({
        orgId,
        orgName: orgSnap.data().name ?? orgId,
        role: u.role,
        permissions: u.permissions ?? [],
      });
    }
  }
  return out;
}

export async function loginWithUsername(
  orgId: string,
  username: string,
  password: string
): Promise<void> {
  // Sub-account flow: read /organizations/{orgId}/subAccounts/{username}, verify hash via Cloud Function.
  // Temporary client check (must be replaced by Cloud Function calling admin.auth().createCustomToken):
  const subRef = doc(db, 'organizations', orgId, 'subAccounts', username);
  const snap = await getDoc(subRef);
  if (!snap.exists()) throw new Error('Tài khoản nội bộ không tồn tại.');
  const sub = snap.data();
  // Hash check is done server-side. Client receives a custom token via callable function.
  // For now, throw helpful error if Cloud Function endpoint isn't configured:
  void password;
  void sub;
  throw new Error(
    'Đăng nhập username yêu cầu Cloud Function `issueSubAccountToken`. Hãy triển khai functions trong /functions để cấp custom token an toàn.'
  );
}

export async function logout(): Promise<void> {
  await fbSignOut(auth);
}

export async function getOrgRole(orgId: string, uid: string): Promise<Role | null> {
  const snap = await getDoc(doc(db, 'organizations', orgId, 'users', uid));
  if (!snap.exists()) return null;
  return (snap.data().role as Role) ?? null;
}

export async function findOrgsByEmail(email: string): Promise<string[]> {
  const q = query(collection(db, 'userIndex'), where('email', '==', email));
  const snap = await getDocs(q);
  const ids: string[] = [];
  snap.forEach((d) => {
    const data = d.data();
    if (Array.isArray(data.orgs)) ids.push(...(data.orgs as string[]));
  });
  return [...new Set(ids)];
}
