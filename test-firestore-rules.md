# Firestore Rules Testing Guide

## ✅ Deploy Status
- Firestore rules đã được deploy thành công
- Custom claims đã được fix (loại bỏ `.hasAny()` không hợp lệ)
- Validation đã được tối ưu

## 🧪 Test Cases Manual

### 1. SKU Validation Tests
```javascript
// Test invalid SKU formats - NÊN BỊ LỖI
await setDoc('organizations/org123/products/invalid@sku', {
  name: 'Test Product',
  sku: 'invalid@sku',
  updatedAt: serverTimestamp()
}); // ❌ Should fail

// Test missing required fields - NÊN BỊ LỖI  
await setDoc('organizations/org123/products/VALID-SKU', {
  name: 'Test Product',
  // Missing sku field
  updatedAt: serverTimestamp()
}); // ❌ Should fail
```

### 2. Transaction Validation Tests
```javascript
// Test invalid transaction type - NÊN BỊ LỖI
await addDoc('organizations/org123/transactions', {
  type: 'INVALID_TYPE', // Không hợp lệ
  orgId: 'org123',
  warehouseId: 'WH001', 
  items: [{ sku: 'TEST001', quantity: 10 }],
  createdAt: serverTimestamp()
}); // ❌ Should fail
```

### 3. Inventory ID Format Tests
```javascript
// Test invalid inventory ID format - NÊN BỊ LỖI
await setDoc('organizations/org123/inventory/invalid-format', {
  orgId: 'org123',
  quantity: 100,
  updatedAt: serverTimestamp()
}); // ❌ Should fail

// Test valid inventory ID format - NÊN THÀNH CÔNG (với auth)
await setDoc('organizations/org123/inventory/SKU001-WH001-LOC1', {
  orgId: 'org123', 
  quantity: 100,
  updatedAt: serverTimestamp()
}); // ✅ Should work with proper auth
```

### 4. Warehouse Access Tests
```javascript
// Test warehouse access patterns
const validWarehouseIds = ['WH001', 'WH-002', 'KHO-TB'];
const invalidWarehouseIds = ['', 'invalid@warehouse'];

// Rules check: warehouseId in request.auth.token.warehouseAccess
// Custom token từ functions chứa: { warehouseAccess: ['WH001', 'KHO-TB'] }
```

## 🔍 Key Validation Rules

### SKU Format
- Regex: `^[a-zA-Z0-9_\\-.@]+$`
- Max length: 128 characters
- Required fields: `name`, `sku`

### Transaction Types
- Allowed: `['IN', 'OUT', 'ADJ', 'TRF']`
- Required fields: `type`, `orgId`, `warehouseId`, `items`

### Inventory ID Format  
- Regex: `^[^-]+-[^-]+-[^-]+$` (sku-warehouse-location)
- Example: `DT-001-KHO-TB`

### Email Validation
- Regex: `^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$`

## 🚀 Next Steps

1. **Test với real user tokens** trong Firebase Console
2. **Verify warehouse access** với sub-accounts
3. **Test edge cases** cho validation
4. **Monitor logs** cho security issues

## 📋 Current Rules Status

✅ **Perfect:**
- Default deny all
- Role-based access control  
- Data validation
- Timestamp validation
- Immutable audit logs
- Warehouse-specific access

⚠️ **Warnings:**
- Unused functions: `isThukho`, `isKetoankho`, `isNhanvienSale` (OK, để reserved)

🔒 **Security Level:** HIGH
