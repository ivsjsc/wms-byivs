import { createHash, pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2/options';
initializeApp();
setGlobalOptions({ region: 'asia-southeast1', maxInstances: 10 });
const db = getFirestore();
const roles = ['owner', 'admin', 'ketoankho', 'thukho', 'nhanviensale', 'khach3pl'];
function assertString(value, field, max = 128) {
    if (typeof value !== 'string') {
        throw new HttpsError('invalid-argument', `${field} không hợp lệ.`);
    }
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > max || !/^[a-zA-Z0-9_.@-]+$/.test(trimmed)) {
        throw new HttpsError('invalid-argument', `${field} không hợp lệ.`);
    }
    return trimmed;
}
function assertDisplayText(value, field, max = 128) {
    if (typeof value !== 'string') {
        throw new HttpsError('invalid-argument', `${field} không hợp lệ.`);
    }
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > max || /[\x00-\x1F\x7F]/.test(trimmed)) {
        throw new HttpsError('invalid-argument', `${field} không hợp lệ.`);
    }
    return trimmed;
}
function assertRole(value) {
    if (typeof value !== 'string' || !roles.includes(value)) {
        throw new HttpsError('invalid-argument', 'Vai trò không hợp lệ.');
    }
    return value;
}
function hashPassword(password) {
    if (password.length < 8 || password.length > 128) {
        throw new HttpsError('invalid-argument', 'Mật khẩu phải có 8-128 ký tự.');
    }
    const salt = randomBytes(16).toString('base64url');
    const hash = pbkdf2Sync(password, salt, 310000, 32, 'sha256').toString('base64url');
    return `pbkdf2_sha256$310000$${salt}$${hash}`;
}
function verifyPassword(password, stored) {
    if (typeof stored !== 'string')
        return false;
    const [algo, roundsRaw, salt, expected] = stored.split('$');
    const rounds = Number(roundsRaw);
    if (algo !== 'pbkdf2_sha256' || !Number.isInteger(rounds) || !salt || !expected)
        return false;
    const actual = pbkdf2Sync(password, salt, rounds, 32, 'sha256').toString('base64url');
    const a = Buffer.from(actual);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
}
function subUid(orgId, username) {
    const digest = createHash('sha256').update(`${orgId}:${username}`).digest('hex').slice(0, 24);
    return `sub_${digest}`;
}
async function requireOrgAdmin(orgId, uid) {
    const snap = await db.doc(`organizations/${orgId}/users/${uid}`).get();
    const role = snap.get('role');
    if (role !== 'owner' && role !== 'admin') {
        throw new HttpsError('permission-denied', 'Cần quyền owner/admin.');
    }
}
// Added timestamp to force content hash change
const DEPLOYMENT_VERSION = 'v1.0.1-' + Date.now();
export const createSubAccount = onCall({
    cors: true,
    invoker: 'public',
}, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Vui lòng đăng nhập.');
    }
    // Force redeployment by adding unique timestamp
    console.log('Deployment timestamp:', Date.now());
    try {
        const orgId = assertString(request.data?.orgId, 'orgId');
        const username = assertString(request.data?.username, 'username').toLowerCase();
        if (typeof request.data?.password !== 'string') {
            throw new HttpsError('invalid-argument', 'password không hợp lệ.');
        }
        const password = request.data.password;
        const role = assertRole(request.data?.role);
        const warehouseAccess = Array.isArray(request.data?.warehouseAccess)
            ? request.data.warehouseAccess.map((id) => assertString(id, 'warehouseAccess', 128))
            : [];
        // Log deployment version for debugging
        console.log('createSubAccount version:', DEPLOYMENT_VERSION);
        // Validate admin permissions
        await requireOrgAdmin(orgId, request.auth.uid);
        // Check if username already exists
        const existingSubAccount = await db.doc(`organizations/${orgId}/subAccounts/${username}`).get();
        if (existingSubAccount.exists) {
            throw new HttpsError('already-exists', `Tài khoản "${username}" đã tồn tại trong tổ chức này.`);
        }
        const uid = subUid(orgId, username);
        // Create sub-account in multiple collections
        await Promise.all([
            // subAccounts collection
            db.doc(`organizations/${orgId}/subAccounts/${username}`).set({
                username,
                uid,
                role,
                warehouseAccess,
                active: true,
                createdBy: request.auth.uid,
                createdAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp(),
            }, { merge: true }),
            // subAccountSecrets collection (password hash)
            db.doc(`subAccountSecrets/${orgId}_${username}`).set({
                orgId,
                username,
                passwordHash: hashPassword(password),
                updatedAt: FieldValue.serverTimestamp(),
            }, { merge: true }),
            // users collection
            db.doc(`organizations/${orgId}/users/${uid}`).set({
                username,
                role,
                permissions: [],
                warehouseAccess,
                accountType: 'subAccount',
                createdBy: request.auth.uid,
                createdAt: FieldValue.serverTimestamp(),
            }, { merge: true }),
            // userIndex collection
            db.doc(`userIndex/${uid}`).set({
                uid,
                username,
                orgs: [orgId],
                updatedAt: FieldValue.serverTimestamp(),
            }, { merge: true })
        ]);
        return { uid, success: true, message: 'Tạo tài khoản thành công.' };
    }
    catch (error) {
        console.error('createSubAccount error:', error);
        // Detailed error logging
        if (error instanceof HttpsError) {
            console.error('HTTP Error details:', {
                code: error.code,
                message: error.message,
                details: error.details
            });
            throw error;
        }
        // Handle specific error cases
        if (error.message?.includes('permission-denied')) {
            throw new HttpsError('permission-denied', 'Không có quyền tạo tài khoản. Vui lòng liên hệ admin.');
        }
        if (error.message?.includes('user-not-found')) {
            throw new HttpsError('not-found', 'Không tìm thấy người dùng. Vui lòng kiểm tra lại thông tin.');
        }
        throw new HttpsError('internal', 'Không thể tạo tài khoản. Vui lòng thử lại.');
    }
});
export const createUserProfile = onCall({
    cors: true,
    invoker: 'public',
}, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Vui lòng đăng nhập.');
    }
    try {
        // Force redeployment by adding unique timestamp
        console.log('createUserProfile deployment timestamp:', Date.now());
        // Enforce caller identity — never trust client-supplied uid
        const uid = request.auth.uid;
        if (request.data?.uid !== undefined && request.data.uid !== uid) {
            throw new HttpsError('permission-denied', 'Không được phép tạo hồ sơ cho người dùng khác.');
        }
        if (uid.startsWith('sub_') || request.auth.token.accountType === 'subAccount') {
            throw new HttpsError('permission-denied', 'Tài khoản phụ không có quyền tạo tổ chức chủ sở hữu.');
        }
        // Block privilege escalation: client must never supply role/permissions, and existing non-owner staff cannot self-promote
        if (request.data?.role !== undefined || request.data?.permissions !== undefined) {
            throw new HttpsError('permission-denied', 'Không được phép tự chỉ định vai trò hoặc quyền hạn.');
        }
        const existingClaimRole = typeof request.auth.token.role === 'string'
            ? request.auth.token.role.toLowerCase()
            : null;
        if (existingClaimRole && existingClaimRole !== 'owner') {
            throw new HttpsError('permission-denied', 'Tài khoản nhân viên không có quyền nâng cấp lên chủ sở hữu.');
        }
        const displayName = assertDisplayText(request.data?.displayName, 'displayName', 128);
        const organization = request.data?.organization ? assertDisplayText(request.data.organization, 'organization', 128) : null;
        // Log deployment version for debugging
        console.log('createUserProfile version:', DEPLOYMENT_VERSION);
        // Create default organization for new users
        const orgId = `org-${uid.slice(0, 10)}`;
        const orgName = organization || `${displayName} – Kho`;
        // Prevent hijacking an existing organization owned by another user
        const existingOrg = await db.doc(`organizations/${orgId}`).get();
        if (existingOrg.exists && existingOrg.get('ownerUid') !== uid) {
            throw new HttpsError('permission-denied', 'Tổ chức đã tồn tại và thuộc về người dùng khác.');
        }
        // Create organization document
        await db.doc(`organizations/${orgId}`).set({
            orgId,
            name: orgName,
            ownerUid: uid,
            createdAt: FieldValue.serverTimestamp(),
            featureFlags: { lot: true, serial: true, hsCode: false },
        }, { merge: true });
        // Create user document in organization
        await db.doc(`organizations/${orgId}/users/${uid}`).set({
            email: request.auth.token.email || '',
            displayName: displayName,
            role: 'owner',
            permissions: ['*'],
            orgs: [orgId],
            createdAt: FieldValue.serverTimestamp(),
        }, { merge: true });
        // Update user index
        await db.doc(`userIndex/${uid}`).set({
            uid: uid,
            email: request.auth.token.email || '',
            orgs: [orgId],
            updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });
        // Set custom claims
        await getAuth().setCustomUserClaims(uid, {
            orgId: orgId,
            role: 'owner',
            accountType: 'owner',
        });
        return {
            success: true,
            orgId,
            message: 'Tạo hồ sơ người dùng thành công.'
        };
    }
    catch (error) {
        console.error('createUserProfile error:', error);
        // Re-throw HttpsError as-is, wrap other errors
        if (error instanceof HttpsError) {
            throw error;
        }
        throw new HttpsError('internal', 'Không thể tạo hồ sơ người dùng. Vui lòng thử lại.');
    }
});
export const issueSubAccountToken = onCall({
    cors: true,
    invoker: 'public',
}, async (request) => {
    const orgId = assertString(request.data?.orgId, 'orgId');
    const username = assertString(request.data?.username, 'username').toLowerCase();
    if (typeof request.data?.password !== 'string' || !request.data.password) {
        throw new HttpsError('invalid-argument', 'password không hợp lệ.');
    }
    const password = request.data.password;
    // Distinguish "no such organization" from "wrong credentials" so the client
    // can render the correct user-facing message ("Mã tổ chức không hợp lệ" vs
    // "Tên đăng nhập hoặc mật khẩu không đúng"). This prevents users from
    // wasting time retyping passwords when the actual problem is a typo'd orgId.
    const orgSnap = await db.doc(`organizations/${orgId}`).get();
    if (!orgSnap.exists) {
        throw new HttpsError('not-found', 'Mã tổ chức không hợp lệ.');
    }
    // Log deployment version for debugging
    console.log('issueSubAccountToken version:', DEPLOYMENT_VERSION);
    const snap = await db.doc(`organizations/${orgId}/subAccounts/${username}`).get();
    const secret = await db.doc(`subAccountSecrets/${orgId}_${username}`).get();
    const passwordHash = secret.get('passwordHash') || snap.get('passwordHash');
    if (!snap.exists || snap.get('active') === false || !verifyPassword(password, passwordHash)) {
        throw new HttpsError('unauthenticated', 'Username hoặc mật khẩu không đúng.');
    }
    const uid = String(snap.get('uid') || subUid(orgId, username));
    const role = assertRole(snap.get('role'));
    const warehouseAccess = Array.isArray(snap.get('warehouseAccess')) ? snap.get('warehouseAccess') : [];
    const token = await getAuth().createCustomToken(uid, {
        orgId,
        role,
        warehouseAccess,
        accountType: 'subAccount',
    });
    await snap.ref.update({
        lastLoginAt: FieldValue.serverTimestamp(),
    });
    return { token, orgId, role };
});
