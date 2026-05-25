# Báo Cáo Sửa Lỗi Hệ Thống WMS

## 📋 Tóm Tắt Vấn Đề

Người dùng báo cáo 3 vấn đề chính:
1. **Không tạo được SKU mới** - Lỗi "Lưu thất bại"
2. **Danh sách hàng hóa hiển thị 0 SKU** - Không hiển thị dữ liệu mẫu
3. **Tồn kho không hiển thị dữ liệu** - Mặc dù có 11 phiếu nhập/xuất

---

## 🔍 Nguyên Nhân Đã Xác Định

### 1. Lỗi Tạo Sản Phẩm Mới (CRITICAL)

**Vị trí:** `src/pages/Products.tsx` dòng 377-423

**Nguyên nhân:** 
- Firestore rules (dòng 73-79 trong `firestore.rules`) yêu cầu field `sku` phải có trong `request.resource.data`
- Hàm `save()` trong ProductDrawer KHÔNG bao gồm field `sku` trong object `data` được lưu
- Điều này khiến Firestore rules validation FAIL → lỗi "permission denied"

**Firestore Rules Validation:**
```javascript
function hasValidProductData(orgId) {
  return incoming().orgId == orgId
    && incoming().sku is string        // ← REQUIRED nhưng không được gửi!
    && isValidSku(incoming().sku)
    && incoming().name is string
    && incoming().name.size() >= 2
    && incoming().name.size() <= 200;
}
```

**Code cũ (SAI):**
```typescript
const data = {
  orgId,
  name: form.name,          // ✓ Có
  barcode: form.barcode,
  // ... các field khác
  // ❌ THIẾU: sku: form.sku
};
```

**Giải pháp:**
- Thêm `sku: form.sku` vào object `data`
- Cải thiện error handling để hiển thị lỗi chi tiết thay vì "Lưu thất bại." chung chung

**Code mới (ĐÚNG):**
```typescript
const data = {
  orgId,
  sku: form.sku,  // ✅ REQUIRED by Firestore rules
  name: form.name,
  barcode: form.barcode,
  // ... các field khác
};

// Improved error handling
catch (e: any) {
  console.error('Product save error:', e);
  const errorMsg = e?.message || e?.code || 'Unknown error';
  alert(`Lưu thất bại: ${errorMsg}`);
}
```

---

### 2. Lỗi Cập Nhật Tồn Kho (HIGH)

**Vị trí:** `src/features/transactions/TransactionForm.tsx` dòng 243-252

**Nguyên nhân:**
- Khi tạo phiếu nhập/xuất, inventory record được tạo/update KHÔNG có field `orgId`
- Firestore rules cho inventory collection yêu cầu `incoming().orgId == orgId`
- Điều này có thể gây lỗi khi cập nhật tồn kho từ transactions

**Firestore Rules cho Inventory:**
```javascript
match /inventory/{inventoryId} {
  allow create: if canManageStock(orgId) 
    && hasValidInventoryData(orgId)  // ← requires orgId
    && isValidInventoryId(inventoryId);
}

function hasValidInventoryData(orgId) {
  return incoming().orgId == orgId    // ← REQUIRED
    && incoming().quantity is number;
}
```

**Giải pháp:**
- Thêm `orgId: currentOrgId` vào inventory payload trong TransactionForm

**Code đã sửa:**
```typescript
const payload: any = {
  orgId: currentOrgId,  // ✅ REQUIRED by Firestore rules
  sku: it.sku,
  name: it.name,
  warehouse: info.warehouse,
  // ... other fields
};
```

---

### 3. Vấn Đề Hiển Thị Dữ Liệu MẪU (MEDIUM)

**Nguyên nhân có thể:**
1. Dữ liệu mẫu trong Firestore có thể đã bị xóa hoặc corrupt
2. User đang login vào organization khác với organization có dữ liệu mẫu
3. Firestore rules chặn read access do thiếu membership

**Kiểm tra:**
- Products page lắng nghe: `organizations/{orgId}/products`
- Inventory page lắng nghe: `organizations/{orgId}/inventory`
- Nếu `currentOrgId` null hoặc sai → không có data

**Giải pháp đề xuất:**
- Kiểm tra trong Firebase Console xem collection `organizations/{orgId}/products` có data không
- Verify user thuộc organization nào và organization đó có dữ liệu không
- Nếu cần, chạy lại seed data script

---

## ✅ Các File Đã Sửa

| File | Dòng | Thay Đổi | Mức Độ |
|------|------|----------|--------|
| `src/pages/Products.tsx` | 377-423 | Thêm `sku` field + improved error handling | 🔴 CRITICAL |
| `src/features/transactions/TransactionForm.tsx` | 243-252 | Thêm `orgId` field vào inventory payload | 🟡 HIGH |

---

## 🧪 Kiểm Tra Sau Khi Sửa

### Test 1: Tạo SKU Mới
1. Login vào WMS
2. Vào mục **Hàng hoá**
3. Click **Thêm SKU mới**
4. Nhập:
   - Mã SKU: `TEST-001`
   - Tên: `Sản phẩm test`
   - Giá vốn: `100000`
   - Giá bán: `150000`
5. Click **Tạo**
6. **Expected:** Tạo thành công, hiển thị trong danh sách

### Test 2: Kiểm Tra Tồn Kho
1. Tạo phiếu nhập mới cho SKU `TEST-001` với số lượng 50
2. Vào mục **Tồn kho**
3. **Expected:** Hiển thị 1 dòng với SKU `TEST-001`, qty = 50

### Test 3: Kiểm Tra Dữ Liệu Mẫu
1. Vào mục **Hàng hoá**
2. **Expected:** Hiển thị các SKU từ dữ liệu mẫu (nếu có)
3. Nếu vẫn 0 SKU → Kiểm tra Firebase Console

---

## 🔧 Hướng Dẫn Kiểm Tra Firebase Console

### Kiểm Tra Products Collection:
1. Vào Firebase Console → Firestore Database
2. Navigate: `organizations` → `{orgId}` → `products`
3. Xem có documents không
4. Kiểm tra 1 document xem có field `sku` không

### Kiểm Tra Inventory Collection:
1. Navigate: `organizations` → `{orgId}` → `inventory`
2. Xem có documents không
3. Kiểm tra 1 document xem có field `orgId` không

### Kiểm Tra Organization ID:
1. Trong app, mở Browser Console (F12)
2. Chạy: `firebase.auth().currentUser`
3. Kiểm tra `currentUser.uid`
4. Kiểm tra user thuộc organization nào trong collection `userIndex/{uid}`

---

## 📝 Lưu Ý Quan Trọng

### Firestore Rules Validation Requirements:

**Products:**
- ✅ `orgId` (string)
- ✅ `sku` (string, 1-50 chars, match `^[a-zA-Z0-9_\-.@]+$`)
- ✅ `name` (string, 2-200 chars)

**Inventory:**
- ✅ `orgId` (string)
- ✅ `quantity` (number)
- ✅ Document ID format: `{sku}-{warehouse}` hoặc `{sku}-{warehouse}-{lot}`

**Transactions:**
- ✅ `orgId` (string)
- ✅ `type` (string: 'IN', 'OUT', 'ADJ', 'TRF', 'STOCKTAKE')
- ✅ `items` (list, size > 0)

---

## 🚀 Deploy

Sau khi sửa xong, cần deploy lên Firebase:

```bash
# Build production
npm run build

# Deploy to Firebase
firebase deploy

# Or deploy only hosting
firebase deploy --only hosting
```

---

## 📊 Đánh Giá Rủi Ro

| Vấn Đề | Mức Độ Nghiêm Trọng | Ảnh Hưởng | Người Dùng Bị Ảnh Hưởng |
|--------|---------------------|-----------|-------------------------|
| Không tạo được SKU | 🔴 CRITICAL | Không thể thêm sản phẩm mới | ALL users |
| Tồn kho không update | 🟡 HIGH | Sai lệch số liệu tồn kho | ALL users |
| Không hiển thị data mẫu | 🟡 MEDIUM | Không thấy dữ liệu hiện có | Context-dependent |

---

## 🎯 Kết Luận

**Root Cause:** Firestore security rules validation fails do thiếu required fields trong write operations.

**Solution:** 
1. ✅ Thêm `sku` field vào product save operation
2. ✅ Thêm `orgId` field vào inventory update operation  
3. ✅ Improve error messaging để dễ debug

**Next Steps:**
- Test kỹ sau khi deploy
- Monitor Firebase Console logs cho permission errors
- Consider adding client-side validation before Firestore write
- Document required fields for all collections

---

*Report generated: 2026-05-26*
*Status: Fixes implemented, ready for testing*
