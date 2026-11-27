import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  collection,
  query,
  where,
  getDocs,
  arrayUnion,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  GoogleAuthProvider,
  firebaseConfig,
  initializeApp,
  deleteApp,
  getAuth,
  signInWithPopup,
  signInWithCredential,
  signOut as fbSignOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCustomToken,
  functions,
  type User,
} from './firebase';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { isNativePlatform } from './platform';

export type Role = 'owner' | 'admin' | 'ketoankho' | 'thukho' | 'nhanviensale' | 'khach3pl';

export interface OrgMembership {
  orgId: string;
  orgName: string;
  role: Role;
  permissions: string[];
  /**
   * Optional whitelist of page keys (see lib/pagePermissions.ts) the user may
   * access. `undefined` falls back to the role default in PAGE_REGISTRY so old
   * accounts keep working. Owner/admin bypass this check entirely.
   */
  allowedPages?: string[];
}

const LAST_ORG_KEY = 'wms.lastOrgId';

// --------------- Synthetic email helpers ---------------
const SUB_EMAIL_DOMAIN = 'sub.wms-byivs.app';
const SUB_EMAIL_SEP = '--';

function syntheticEmail(username: string, orgId: string): string {
  return `${username.toLowerCase()}${SUB_EMAIL_SEP}${orgId}@${SUB_EMAIL_DOMAIN}`;
}

function isSubAccountEmail(email: string): boolean {
  return email.endsWith(`@${SUB_EMAIL_DOMAIN}`);
}

function parseSubAccountEmail(email: string): { username: string; orgId: string } | null {
  if (!isSubAccountEmail(email)) return null;
  const local = email.replace(`@${SUB_EMAIL_DOMAIN}`, '');
  const sepIdx = local.indexOf(SUB_EMAIL_SEP);
  if (sepIdx < 0) return null;
  return {
    username: local.substring(0, sepIdx),
    orgId: local.substring(sepIdx + SUB_EMAIL_SEP.length),
  };
}

// --------------- Persistence helpers ---------------
export function getLastOrgId(): string | null {
  return localStorage.getItem(LAST_ORG_KEY);
}

export function setLastOrgId(orgId: string) {
  localStorage.setItem(LAST_ORG_KEY, orgId);
}

function defaultOwnerOrgId(uid: string): string {
  return `org-${uid.slice(0, 10)}`;
}

// --------------- Google login ---------------
export async function loginWithGoogle(): Promise<{ uid: string; email: string }> {
  let u: User;

  if (isNativePlatform()) {
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) {
      throw new Error('Không lấy được mã xác thực Google (idToken). Vui lòng thử lại.');
    }
    const credential = GoogleAuthProvider.credential(idToken);
    const cred = await signInWithCredential(auth, credential);
    u = cred.user;
  } else {
    const cred = await signInWithPopup(auth, googleProvider);
    u = cred.user;
  }

  if (!u.email) throw new Error('Tài khoản Google không có email.');

  await ensureOwnerOrganization(u);
  return { uid: u.uid, email: u.email };
}

// --------------- Sub-account membership loader ---------------
async function loadSubAccountMemberships(u: User): Promise<OrgMembership[]> {
  const parsed = parseSubAccountEmail(u.email!);
  if (!parsed) return [];
  const { orgId } = parsed;

  try {
    const orgRef = doc(db, 'organizations', orgId);
    const userRef = doc(db, 'organizations', orgId, 'users', u.uid);
    const [orgSnap, userSnap] = await Promise.all([getDoc(orgRef), getDoc(userRef)]);

    if (!orgSnap.exists() || !userSnap.exists()) return [];

    const userData = userSnap.data();
    const membership: OrgMembership = {
      orgId,
      orgName: orgSnap.data().name ?? orgId,
      role: userData.role as Role,
      permissions: userData.permissions ?? [],
      allowedPages: Array.isArray(userData.allowedPages) ? userData.allowedPages : undefined,
    };

    // Sub-account user writes their own userIndex (rules: uid() == userId)
    try {
      await setDoc(doc(db, 'userIndex', u.uid), {
        uid: u.uid,
        email: u.email,
        orgs: arrayUnion(orgId),
        updatedAt: serverTimestamp(),
      }, { merge: true });
    } catch (e) {
      console.warn('userIndex write failed for sub-account (non-critical)', e);
    }

    setLastOrgId(orgId);
    return [membership];
  } catch (e) {
    console.error('loadSubAccountMemberships failed', e);
    return [];
  }
}

// --------------- Ensure owner org ---------------
export async function ensureOwnerOrganization(u: User): Promise<OrgMembership[]> {
  if (!u.email) return [];

  // Sub-account users: load membership directly, don't create owner org
  if (isSubAccountEmail(u.email)) {
    return await loadSubAccountMemberships(u);
  }

  const orgId = defaultOwnerOrgId(u.uid);
  const orgRef = doc(db, 'organizations', orgId);
  const userRef = doc(db, 'organizations', orgId, 'users', u.uid);
  let ownerMembership: OrgMembership | null = null;

  try {
    const orgSnap = await getDoc(orgRef);
    const orgName = u.displayName ? `${u.displayName} – Kho` : 'Kho của tôi';
    if (!orgSnap.exists()) {
      await setDoc(orgRef, {
        orgId,
        name: orgName,
        ownerUid: u.uid,
        createdAt: serverTimestamp(),
        featureFlags: { lot: true, serial: true, hsCode: false },
      });
    } else if (orgSnap.data().ownerUid !== u.uid) {
      return await listMemberships(u.uid).catch(() => []);
    }

    await setDoc(userRef, {
      orgId,
      uid: u.uid,
      email: u.email,
      displayName: u.displayName ?? '',
      role: 'owner',
      permissions: ['*'],
      orgs: [orgId],
      repairedAt: serverTimestamp(),
    }, { merge: true });
    await setDoc(doc(db, 'userIndex', u.uid), {
      uid: u.uid,
      email: u.email,
      orgs: arrayUnion(orgId),
      updatedAt: serverTimestamp(),
    }, { merge: true });

    ownerMembership = {
      orgId,
      role: 'owner',
      permissions: ['*'],
      orgName: orgSnap.exists() ? (orgSnap.data().name ?? orgName) : orgName,
    };
    setLastOrgId(orgId);
  } catch (e) {
    console.warn('owner org repair failed, falling back to indexed memberships', e);
  }

  const memberships = await listMemberships(u.uid).catch(() => []);
  const merged = ownerMembership
    ? [ownerMembership, ...memberships.filter((m) => m.orgId !== ownerMembership!.orgId)]
    : memberships;
  const last = getLastOrgId();
  const target = merged.find((m) => m.orgId === last) ?? merged[0];
  if (target) setLastOrgId(target.orgId);
  return merged;
}

// --------------- List memberships ---------------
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
          allowedPages: Array.isArray(member.allowedPages) ? member.allowedPages : undefined,
        });
        continue;
      }

      const current = auth.currentUser;
      if (orgSnap.data().ownerUid === uid && current?.email) {
        await setDoc(userRef, {
          orgId,
          uid,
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

// --------------- Email login (client-side) ---------------
export async function loginWithEmail(
  email: string,
  password: string
): Promise<void> {
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (e: any) {
    // Translate Firebase error codes to Vietnamese
    if (e?.code === 'auth/user-not-found' || e?.code === 'auth/wrong-password' || e?.code === 'auth/invalid-credential') {
      throw new Error('Email hoặc mật khẩu không đúng.');
    }
    if (e?.code === 'auth/invalid-email') {
      throw new Error('Email không hợp lệ.');
    }
    if (e?.code === 'auth/too-many-requests') {
      throw new Error('Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau.');
    }
    throw e;
  }
}

// --------------- Sub-account login (via Firebase Function) ---------------

/** Probe `organizations/{orgId}` to give a fast, friendly "Mã tổ chức không hợp lệ" error
 *  before sending credentials to the callable. Reads only — no mutation. */
export async function organizationExists(orgId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'organizations', orgId));
    return snap.exists();
  } catch (e: any) {
    // Some rule sets disallow unauthenticated reads of organization metadata.
    // In that case we can't verify locally; let the callable be the authority.
    console.warn('organizationExists probe failed (will rely on callable):', e?.code ?? e);
    return true;
  }
}

export async function loginWithUsername(
  orgId: string,
  username: string,
  password: string
): Promise<void> {
  const trimmedOrgId = orgId.trim();
  const trimmedUsername = username.trim().toLowerCase();

  if (!trimmedOrgId) {
    throw new Error('Vui lòng nhập Mã tổ chức.');
  }
  if (!/^[a-zA-Z0-9_.@-]+$/.test(trimmedOrgId)) {
    throw new Error('Mã tổ chức không hợp lệ. Chỉ chứa chữ, số, dấu . _ @ -');
  }
  if (!trimmedUsername || !/^[a-zA-Z0-9_.@-]+$/.test(trimmedUsername)) {
    throw new Error('Tên đăng nhập không hợp lệ.');
  }
  if (!password) {
    throw new Error('Vui lòng nhập mật khẩu.');
  }

  // Fast-path validation against the org doc. This gives a clean message instead
  // of the function returning generic "unauthenticated" for a typo'd orgId.
  const orgOk = await organizationExists(trimmedOrgId);
  if (!orgOk) {
    throw new Error('Mã tổ chức không hợp lệ.');
  }

  try {
    // Call Firebase Function to get custom token with claims
    const { httpsCallable } = await import('./firebase');
    const issueTokenFn = httpsCallable(functions, 'issueSubAccountToken');

    const result = await issueTokenFn({
      orgId: trimmedOrgId,
      username: trimmedUsername,
      password,
    });

    const { token } = result.data as { token: string; orgId: string; role: string };

    // Sign in with custom token (includes orgId, role, warehouseAccess claims)
    await signInWithCustomToken(auth, token);
  } catch (e: any) {
    console.error('loginWithUsername failed:', { code: e?.code, message: e?.message });

    // Function explicitly told us the org doesn't exist.
    if (e?.code === 'functions/not-found' || e?.code === 'not-found') {
      throw new Error('Mã tổ chức không hợp lệ.');
    }
    // Translate Firebase error codes to Vietnamese
    if (
      e?.code === 'auth/user-not-found' ||
      e?.code === 'auth/wrong-password' ||
      e?.code === 'auth/invalid-credential' ||
      e?.code === 'functions/unauthenticated' ||
      e?.code === 'unauthenticated'
    ) {
      throw new Error('Tên đăng nhập hoặc mật khẩu không đúng.');
    }
    if (e?.code === 'functions/permission-denied' || e?.code === 'permission-denied') {
      throw new Error('Bạn không có quyền đăng nhập vào tổ chức này.');
    }
    if (e?.code === 'functions/internal' || e?.code === 'internal' || e?.name === 'TypeError') {
      throw new Error('Không kết nối được đến máy chủ. Vui lòng thử lại sau.');
    }
    throw e;
  }
  setLastOrgId(trimmedOrgId);
}

// --------------- Sub-account creation (via Firebase Function) ---------------
export async function createSubAccount(input: {
  orgId: string;
  username: string;
  password: string;
  role: Role;
  warehouseAccess: string[];
}): Promise<void> {
  const { orgId, username, password, role, warehouseAccess } = input;

  // Match server-side bound in functions/src/index.ts (8-128 chars).
  if (password.length < 8 || password.length > 128) {
    throw new Error('Mật khẩu phải có 8-128 ký tự.');
  }
  // Match server-side username regex so users get a clean local error instead of opaque "invalid-argument".
  if (!/^[a-zA-Z0-9_.@-]+$/.test(username) || username.length < 3 || username.length > 32) {
    throw new Error('Username chỉ chứa chữ cái, số, dấu chấm/gạch (3-32 ký tự).');
  }

  try {
    // Call Firebase Function to create sub-account with custom claims
    const { httpsCallable } = await import('./firebase');
    const createSubAccountFn = httpsCallable(functions, 'createSubAccount');
    
    const result = await createSubAccountFn({
      orgId,
      username,
      password,
      role,
      warehouseAccess,
    });

    // The function will handle all the necessary writes and custom claims
    console.log('Sub-account created successfully:', result.data);
  } catch (e: any) {
    // Detailed log for ops/debugging — surfaces the real cause behind opaque "internal" errors
    console.error('createSubAccount failed:', {
      code: e?.code,
      message: e?.message,
      details: e?.details,
      raw: e,
    });

    // Handle Firebase Function errors
    if (e?.code === 'functions/permission-denied' || e?.code === 'permission-denied') {
      throw new Error('Bạn không có quyền tạo người dùng trong tổ chức này.');
    }
    if (e?.code === 'functions/already-exists' || e?.code === 'already-exists' || e?.message?.includes('đã tồn tại')) {
      throw new Error(`Tài khoản "${username}" đã tồn tại trong tổ chức này.`);
    }
    if (e?.code === 'functions/invalid-argument' || e?.code === 'invalid-argument') {
      throw new Error(e?.message || 'Dữ liệu không hợp lệ.');
    }
    if (e?.code === 'functions/unauthenticated' || e?.code === 'unauthenticated') {
      throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }
    // CORS / network failure shows up as "internal" with no useful details, or as a raw TypeError
    if (e?.code === 'functions/internal' || e?.code === 'internal' || e?.name === 'TypeError' || e?.message?.toLowerCase?.()?.includes?.('fetch')) {
      console.error('Network/CORS error details:', {
        code: e?.code,
        name: e?.name,
        message: e?.message,
        details: e?.details
      });
      throw new Error('Không kết nối được đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.');
    }
    throw e;
  }
}

// --------------- Logout ---------------
export async function logout(): Promise<void> {
  if (isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {});
  }
  await fbSignOut(auth);
}

// --------------- Update Username ---------------
export async function updateSubAccountUsername(
  orgId: string,
  oldUsername: string,
  newUsername: string
): Promise<void> {
  const secondaryApp = initializeApp(firebaseConfig, `temp-update-${Date.now()}`);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    // Get the current user's UID from subAccounts collection
    const subAccountRef = doc(db, 'organizations', orgId, 'subAccounts', oldUsername.toLowerCase());
    const subAccountSnap = await getDoc(subAccountRef);
    
    if (!subAccountSnap.exists()) {
      throw new Error('Tài khoản không tồn tại');
    }

    const subAccountData = subAccountSnap.data();
    const uid = subAccountData.uid;

    // Create new email with new username
    const newEmail = `${newUsername.toLowerCase()}--${orgId}@sub.wms-byivs.app`;
    const oldEmail = `${oldUsername.toLowerCase()}--${orgId}@sub.wms-byivs.app`;

    // Update the user in Firebase Auth (this is complex and may not be directly supported)
    // For now, we'll update the Firestore records and note that the auth email needs manual update
    
    // Update subAccounts collection (use setDoc+merge for safety)
    await setDoc(subAccountRef, {
      username: newUsername.toLowerCase(),
      email: newEmail,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    // Update users collection
    const userRef = doc(db, 'organizations', orgId, 'users', uid);
    await setDoc(userRef, {
      email: newEmail,
      displayName: newUsername,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    // Update user profile (create if missing — common when migrating from legacy data)
    const profileRef = doc(db, 'organizations', orgId, 'userProfiles', uid);
    await setDoc(profileRef, {
      id: uid,
      username: newUsername,
      email: newEmail,
      updatedAt: serverTimestamp(),
    }, { merge: true });

    console.warn('Username updated in Firestore. Firebase Auth email update requires manual intervention or additional Firebase Functions.');
  } catch (error) {
    console.error('Error updating username:', error);
    throw error;
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

// --------------- Utility ---------------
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
