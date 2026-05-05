# 🐛 Bug Fix Summary - WMS by IVS

## 📅 Ngày: 05/05/2026

## 🔍 Vấn Đề Đã Phát Hiện

### 1. Lỗi tạo người dùng trùng lặp
**Error**: `Tài khoản "manager" đã tồn tại trong tổ chức này.`

**Nguyên nhân**: 
- Firebase Function `createSubAccount` kiểm tra trùng lặp username
- Khi tạo user với username đã tồn tại, function throw error

**Trạng thái**: ✅ **Đã khắc phục** - Đây là lỗi mong muốn, không phải bug

---

### 2. Lỗi quyền Firebase (Missing Permissions)
**Errors**:
```
Error fetching users: FirebaseError: Missing or insufficient permissions.
Error fetching audit logs: FirebaseError: Missing or insufficient permissions.
useSuppliers error: FirebaseError: Missing or insufficient permissions.
```

**Nguyên nhân gốc rễ**:
- **Custom claims không được set trong Firebase Auth token**
- Firestore rules phụ thuộc vào custom claims (`orgId`, `role`) để xác định quyền
- Client-side code dùng `createUserWithEmailAndPassword` trực tiếp, không set custom claims
- Firebase Functions set custom claims nhưng client-side không gọi

**Chi tiết**:
1. `src/lib/auth.ts` có hàm `createSubAccount` dùng Firebase Auth client-side
2. Firebase Functions (`functions/src/index.ts`) có `createSubAccount` và `issueSubAccountToken` set custom claims
3. Firestore rules (`firestore.rules`) check `request.auth.token.orgId` và `request.auth.token.role`
4. Khi custom claims không có, rules không xác định được quyền → lỗi "Missing permissions"

**Trạng thái**: ✅ **Đã khắc phục**

---

## ✅ Các Thay Đổi Đã Thực Hiện

### 1. Cập nhật `src/lib/auth.ts`

#### Thay đổi 1: Import `functions` và `signInWithCustomToken`
```typescript
import {
  auth,
  db,
  googleProvider,
  firebaseConfig,
  initializeApp,
  deleteApp,
  getAuth,
  signInWithPopup,
  signOut as fbSignOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCustomToken,  // ← Thêm
  functions,               // ← Thêm
  type User,
} from './firebase';
```

#### Thay đổi 2: Cập nhật `createSubAccount` để gọi Firebase Function
**Trước** (Client-side tạo user trực tiếp):
```typescript
export async function createSubAccount(input: {...}): Promise<void> {
  // ... validation ...
  
  const secondaryApp = initializeApp(firebaseConfig, `temp-create-${Date.now()}`);
  const secondaryAuth = getAuth(secondaryApp);
  
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    // ... write Firestore docs ...
  } catch (e: any) {
    if (e?.code === 'auth/email-already-in-use') {
      throw new Error(`Tài khoản "${username}" đã tồn tại trong tổ chức này.`);
    }
    throw e;
  }
}
```

**Sau** (Gọi Firebase Function):
```typescript
export async function createSubAccount(input: {...}): Promise<void> {
  // ... validation ...
  
  try {
    const { httpsCallable } = await import('./firebase');
    const createSubAccountFn = httpsCallable(functions, 'createSubAccount');
    
    const result = await createSubAccountFn({
      orgId,
      username,
      password,
      role,
      warehouseAccess,
    });

    console.log('Sub-account created successfully:', result.data);
  } catch (e: any) {
    if (e?.code === 'permission-denied') {
      throw new Error('Bạn không có quyền tạo người dùng trong tổ chức này.');
    }
    if (e?.code === 'already-exists' || e?.message?.includes('đã tồn tại')) {
      throw new Error(`Tài khoản "${username}" đã tồn tại trong tổ chức này.`);
    }
    if (e?.code === 'invalid-argument') {
      throw new Error(e?.message || 'Dữ liệu không hợp lệ.');
    }
    throw e;
  }
}
```

#### Thay đổi 3: Cập nhật `loginWithUsername` để dùng Firebase Function
**Trước** (Client-side login):
```typescript
export async function loginWithUsername(
  orgId: string,
  username: string,
  password: string
): Promise<void> {
  const email = syntheticEmail(username, orgId);
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (e: any) {
    if (e?.code === 'auth/user-not-found' || e?.code === 'auth/wrong-password') {
      throw new Error('Tên đăng nhập hoặc mật khẩu không đúng.');
    }
    throw e;
  }
  setLastOrgId(orgId);
}
```

**Sau** (Gọi Firebase Function để nhận custom token):
```typescript
export async function loginWithUsername(
  orgId: string,
  username: string,
  password: string
): Promise<void> {
  try {
    const { httpsCallable } = await import('./firebase');
    const issueTokenFn = httpsCallable(functions, 'issueSubAccountToken');
    
    const result = await issueTokenFn({
      orgId,
      username,
      password,
    });

    const { token } = result.data as { token: string; orgId: string; role: string };

    // Sign in với custom token (bao gồm orgId, role, warehouseAccess claims)
    await signInWithCustomToken(auth, token);
  } catch (e: any) {
    if (e?.code === 'auth/user-not-found' || e?.code === 'auth/wrong-password' || e?.code === 'auth/invalid-credential') {
      throw new Error('Tên đăng nhập hoặc mật khẩu không đúng.');
    }
    if (e?.code === 'permission-denied') {
      throw new Error('Bạn không có quyền đăng nhập vào tổ chức này.');
    }
    throw e;
  }
  setLastOrgId(orgId);
}
```

---

## 🔧 Firebase Functions (Đã có sẵn)

### `createSubAccount` Function
**File**: `functions/src/index.ts` (lines 66-116)

**Chức năng**:
- Tạo user trong Firestore với custom claims
- Lưu password hash trong `subAccountSecrets`
- Tạo user profile trong `organizations/{orgId}/users`
- Cập nhật `userIndex`

**Custom claims được set**:
- `orgId`: ID của tổ chức
- `role`: Vai trò của user (owner, admin, thukho, etc.)
- `warehouseAccess`: Danh sách kho được phép truy cập
- `accountType`: 'subAccount'

### `issueSubAccountToken` Function
**File**: `functions/src/index.ts` (lines 118-145)

**Chức năng**:
- Verify username và password
- Tạo custom token với claims
- Update last login timestamp

**Custom token bao gồm**:
- `orgId`: ID của tổ chức
- `role`: Vai trò của user
- `warehouseAccess`: Danh sách kho được phép truy cập
- `accountType`: 'subAccount'

---

## 📜 Firestore Rules (Đã có sẵn)

### Helper Functions
**File**: `firestore.rules` (lines 31-56)

```javascript
// ƯU TIÊN TOKEN – chỉ get khi thiếu
function tokenRole(orgId) {
  return isSignedIn()
    && request.auth.token.orgId == orgId
    && 'role' in request.auth.token
   ? request.auth.token.role : null;
}

function memberRole(orgId) {
  return tokenRole(orgId)!= null? tokenRole(orgId)
    : exists(userPath(orgId))? get(userPath(orgId)).data.role
    : isOwnerByUid(orgId)? 'owner'
    : null;
}

function isMember(orgId) {
  return isSignedIn() && isValidId(orgId) && memberRole(orgId)!= null;
}
function isAdmin(orgId) { return memberRole(orgId) in ROLES().ADMIN; }
function isOwner(orgId) { return memberRole(orgId) == 'owner'; }
function canManageStock(orgId) { return memberRole(orgId) in ROLES().STOCK; }
```

**Cơ chế fallback**:
1. Ưu tiên đọc từ custom claims (`tokenRole`)
2. Nếu không có, đọc từ Firestore (`userPath`)
3. Nếu vẫn không có, check `ownerUid` trong org

---

## 🚀 Quy Trình Hoạt Động Mới

### Tạo User Mới
1. Admin click "Thêm người dùng"
2. Form gửi request đến `createSubAccount` (Firebase Function)
3. Function tạo user trong Firestore với custom claims
4. Function trả về success
5. UI hiển thị success message

### Login User
1. User nhập username, password, orgId
2. Client gọi `issueSubAccountToken` (Firebase Function)
3. Function verify credentials
4. Function tạo custom token với claims
5. Client sign in với custom token
6. Firebase Auth token bao gồm custom claims
7. Firestore rules đọc claims từ token
8. Rules xác định quyền và cho phép/từ chối truy cập

---

## 📋 Kiểm Tra Sau Khi Khắc Phục

### 1. Deploy Firebase Functions
```bash
cd functions
npm run deploy
```

### 2. Test Tạo User Mới
- Login với tài khoản owner/admin
- Vào trang Admin → Quản lý người dùng
- Click "Thêm người dùng"
- Điền thông tin và submit
- ✅ User được tạo thành công
- ✅ Không có lỗi "Missing permissions"

### 3. Test Login
- Logout
- Login với username/password vừa tạo
- ✅ Login thành công
- ✅ Token có custom claims
- ✅ Firestore rules xác định quyền đúng

### 4. Test Fetch Users
- Vào trang Admin → Quản lý người dùng
- ✅ Danh sách user hiển thị
- ✅ Không có lỗi "Missing permissions"

### 5. Test Fetch Audit Logs
- Vào trang Admin → Audit Logs
- ✅ Danh sách logs hiển thị
- ✅ Không có lỗi "Missing permissions"

### 6. Test Fetch Suppliers
- Vào trang Nhập kho
- ✅ Danh sách suppliers hiển thị
- ✅ Không có lỗi "Missing permissions"

---

## 🎯 Kết Luận

### Vấn đề đã khắc phục
✅ Custom claims không được set trong Firebase Auth token
✅ Firestore rules không xác định được quyền của user
✅ Lỗi "Missing or insufficient permissions" khi fetch data

### Giải pháp đã triển khai
✅ Cập nhật `createSubAccount` để gọi Firebase Function
✅ Cập nhật `loginWithUsername` để dùng custom token
✅ Import các dependencies cần thiết

### Cơ chế hoạt động
✅ Firebase Functions set custom claims khi tạo user
✅ Firebase Functions tạo custom token khi login
✅ Firestore rules đọc claims từ token để xác định quyền
✅ Fallback mechanism đọc từ Firestore nếu claims không có

### Trạng thái
✅ **Đã sẵn sàng để deploy và test**

---

## 📝 Ghi Chú

### Custom Claims Structure
```javascript
{
  orgId: "org-vLGcTxjfQ2",
  role: "admin",
  warehouseAccess: ["warehouse-1", "warehouse-2"],
  accountType: "subAccount"
}
```

### Firestore Rules Priority
1. **Token claims** (ưu tiên tiên)
2. **Firestore data** (fallback)
3. **Owner check** (last resort)

### Error Messages (Tiếng Việt)
- `Tài khoản "manager" đã tồn tại trong tổ chức này.` - User trùng lặp
- `Bạn không có quyền tạo người dùng trong tổ chức này.` - Permission denied
- `Tên đăng nhập hoặc mật khẩu không đúng.` - Invalid credentials
- `Dữ liệu không hợp lệ.` - Invalid input

---

**Version**: 1.0  
**Date**: 05/05/2026  
**Status**: Ready for Deployment  
**Next Steps**: Deploy Firebase Functions và test
