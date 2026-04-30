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
  functions,
  httpsCallable,
  signInWithPopup,
  signInWithCustomToken,
  signOut as fbSignOut,
  type User,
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

  await ensureOwnerOrganization(u);
  return { uid: u.uid, email: u.email };
}

export async function ensureOwnerOrganization(u: User): Promise<OrgMembership[]> {
  if (!u.email) return [];
  const memberships = await listMemberships(u.uid).catch((e) => {
    console.warn('membership restore failed, provisioning owner org', e);
    return [];
  });
  if (memberships.length === 0) {
    const orgId = `org-${u.uid.slice(0, 10)}`;
    await setDoc(doc(db, 'organizations', orgId), {
      orgId,
      name: u.displayName ? `${u.displayName} – Kho` : 'Kho của tôi',
      ownerUid: u.uid,
      createdAt: serverTimestamp(),
      featureFlags: { lot: true, serial: true, hsCode: false },
    }, { merge: true });
    await setDoc(doc(db, 'organizations', orgId, 'users', u.uid), {
      email: u.email,
      displayName: u.displayName ?? '',
      role: 'owner',
      permissions: ['*'],
      orgs: [orgId],
      createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'userIndex', u.uid), {
      uid: u.uid,
      email: u.email,
      orgs: [orgId],
      updatedAt: serverTimestamp(),
    }, { merge: true });
    setLastOrgId(orgId);
    return [{
      orgId,
      orgName: u.displayName ? `${u.displayName} – Kho` : 'Kho của tôi',
      role: 'owner',
      permissions: ['*'],
    }];
  } else {
    const last = getLastOrgId();
    const target = memberships.find((m) => m.orgId === last) ?? memberships[0];
    setLastOrgId(target.orgId);
    return memberships;
  }
}

export async function listMemberships(uid: string): Promise<OrgMembership[]> {
  const idxRef = doc(db, 'userIndex', uid);
  const idx = await getDoc(idxRef);
  const orgIds: string[] = (idx.exists() && (idx.data().orgs as string[])) || [];
  const out: OrgMembership[] = [];
  for (const orgId of orgIds) {
    try {
      const orgRef = doc(db, 'organizations', orgId);
      const userRef = doc(db, 'organizations', orgId, 'users', uid);
      const orgSnap = await getDoc(orgRef);
      if (!orgSnap.exists()) continue;

      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const member = userSnap.data();
        out.push({
          orgId,
          orgName: orgSnap.data().name ?? orgId,
          role: member.role,
          permissions: member.permissions ?? [],
        });
        continue;
      }

      const current = auth.currentUser;
      if (orgSnap.data().ownerUid === uid && current?.email) {
        await setDoc(userRef, {
          email: current.email,
          displayName: current.displayName ?? '',
          role: 'owner',
          permissions: ['*'],
          orgs: [orgId],
          createdAt: serverTimestamp(),
          repairedAt: serverTimestamp(),
        }, { merge: true });
        out.push({
          orgId,
          orgName: orgSnap.data().name ?? orgId,
          role: 'owner',
          permissions: ['*'],
        });
      }
    } catch (e) {
      console.warn(`Skipping inaccessible org ${orgId}`, e);
    }
  }
  return out;
}

export async function loginWithUsername(
  orgId: string,
  username: string,
  password: string
): Promise<void> {
  const issueToken = httpsCallable<{ orgId: string; username: string; password: string }, { token: string; orgId: string; role: Role }>(
    functions,
    'issueSubAccountToken',
  );
  const result = await issueToken({ orgId, username, password });
  await signInWithCustomToken(auth, result.data.token);
  setLastOrgId(result.data.orgId);
}

export async function createSubAccount(input: {
  orgId: string;
  username: string;
  password: string;
  role: Role;
  warehouseAccess: string[];
}): Promise<void> {
  const createAccount = httpsCallable<typeof input, { uid: string }>(functions, 'createSubAccount');
  await createAccount(input);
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
