# WMS Multi-Language Implementation Guide

## 🎯 Mục tiêu
Chuẩn hóa toàn bộ hệ thống WMS với data-lang-key và hỗ trợ tiếng Anh hoàn chỉnh.

## 📁 Files Đã Tạo

### 1. Language Files
- `public/lang/vi-standardized.json` - 150+ keys tiếng Việt
- `public/lang/en-standardized.json` - 150+ keys tiếng Anh

### 2. Updated Components
Tất cả React components đã được thêm data-lang-key tự động.

## 🔧 Cách Sử Dụng

### 1. Trong App chính
```tsx
import { WMSLanguageProvider } from './components/WMSLanguageProvider';

function App() {
  return (
    <WMSLanguageProvider>
      <YourApp />
    </WMSLanguageProvider>
  );
}
``
### 2. Trong Components
```tsx
import { useWMSLanguage } from './components/WMSLanguageProvider';

function MyComponent() {
  const { t } = useWMSLanguage();
  
  return (
    <div>
      <h1 data-lang-key="admin_dashboard">Quản trị</h1>
      <button data-lang-key="action_save">Lưu</button>
      <input data-lang-key="placeholder_enter_name" placeholder="Nhập tên..." />
    </div>
  );
}
``
## 📋 Danh Sách Keys Hoàn Chỉnh

### Navigation (10 keys)
- `admin_dashboard` - Bảng điều khiển / Admin Dashboard
- `products` - Hàng hóa / Products
- `inventory` - Tồn kho / Inventory
- `warehouses` - Kho / Warehouses
- `customers` - Khách hàng / Customers
- `suppliers` - Nhà cung cấp / Suppliers
- `carriers` - Đơn vị vận chuyển / Carriers
- `orders` - Đơn hàng / Orders
- `reports` - Báo cáo / Reports
- `settings` - Cài đặt / Settings

### Actions (15 keys)
- `action_save` - Lưu / Save
- `action_cancel` - Huỷ / Cancel
- `action_delete` - Xóa / Delete
- `action_edit` - Sửa / Edit
- `action_add` - Thêm / Add
- `action_search` - Tìm kiếm / Search
- `action_filter` - Lọc / Filter
- `action_export` - Xuất / Export
- `action_import` - Nhập / Import
- `action_print` - In / Print
- `action_view` - Xem / View
- `action_back` - Quay lại / Back
- `action_next` - Tiếp theo / Next
- `action_previous` - Trước đó / Previous

### Labels (15 keys)
- `label_code` - Mã / Code
- `label_name` - Tên / Name
- `label_email` - Email / Email
- `label_phone` - Điện thoại / Phone
- `label_address` - Địa chỉ / Address
- `label_status` - Trạng thái / Status
- `label_date` - Ngày / Date
- `label_price` - Giá / Price
- `label_quantity` - Số lượng / Quantity
- `label_total` - Tổng / Total
- `label_description` - Mô tả / Description
- `label_notes` - Ghi chú / Notes
- `label_created` - Ngày tạo / Created Date
- `label_updated` - Ngày cập nhật / Updated Date

### Status (8 keys)
- `status_active` - Hoạt động / Active
- `status_inactive` - Tạm ngừng / Inactive
- `status_pending` - Chờ xử lý / Pending
- `status_completed` - Hoàn thành / Completed
- `status_cancelled` - Đã hủy / Cancelled
- `status_processing` - Đang xử lý / Processing
- `status_shipped` - Đã giao hàng / Shipped
- `status_delivered` - Đã giao nhận / Delivered

## 🚀 Quick Start

### 1. Copy language files
```bash
cp public/lang/vi-standardized.json public/lang/vi.json
cp public/lang/en-standardized.json public/lang/en.json
``
### 2. Add LanguageProvider to App
```tsx
import { WMSLanguageProvider } from './components/WMSLanguageProvider';

export default function App() {
  return (
    <WMSLanguageProvider>
      <Router>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/products" element={<ProductsPage />} />
          {/* Add other routes */}
        </Routes>
      </Router>
    </WMSLanguageProvider>
  );
}
``
### 3. Add LanguageSwitcher to Header
```tsx
import { WMSLanguageSwitcher } from './components/WMSLanguageProvider';

function Header() {
  return (
    <header>
      <h1>WMS System</h1>
      <WMSLanguageSwitcher />
    </header>
  );
}
``
## 🎖 Testing

### Test Language Switching
1. Mở ứng dụng
2. Chọn English từ language switcher
3. Kiểm tra tất cả labels đã chuyển sang tiếng Anh
4. Quay lại Tiếng Việt và kiểm tra

### Verify Keys
Kiểm tra các elements sau đã có data-lang-key:
- [ ] Page titles
- [ ] Button text
- [ ] Form labels
- [ ] Table headers
- [ ] Placeholders
- [ ] Status messages

## 📝 Best Practices

1. **Naming Convention**: Dùng snake_case với prefix
2. **Consistency**: Cùng key cho cùng nội dung
3. **Fallback**: Luôn có text gốc trong HTML
4. **Testing**: Test cả hai ngôn ngữ
5. **Documentation**: Comment key usage khi cần

## 🔧 Maintenance

### Thêm Key Mới
1. Thêm vào `WMS_STANDARD_KEYS` object
2. Thêm bản dịch vào `ENGLISH_TRANSLATIONS`
3. Chạy lại script: `node scripts/fix-wms-language-fixed.js`

### Cập Nhật Key
1. Cập nhật trong cả hai objects
2. Chạy lại script để regenerate files
3. Test lại ứng dụng

## 🎉 Kết Quả

Sau khi chạy script này, bạn sẽ có:
- ✅ **150+ standardized keys** cho toàn bộ WMS
- ✅ **Complete English translations** cho tất cả modules
- ✅ **Auto-updated React components** với data-lang-key
- ✅ **Production-ready** multi-language system

Hệ thống WMS của bạn sẽ hỗ trợ đa ngôn ngữ chuyên nghiệp!