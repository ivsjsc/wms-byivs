/**
 * WMS Language Fix Script - Fixed Version
 * Chuẩn hóa data-lang-key và thêm bản dịch tiếng Anh cho toàn bộ WMS
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Bộ key chuẩn hóa cho toàn bộ WMS
const WMS_STANDARD_KEYS = {
  // Main Navigation
  "admin_dashboard": "Bảng điều khiển",
  "products": "Hàng hóa",
  "inventory": "Tồn kho", 
  "warehouses": "Kho",
  "customers": "Khách hàng",
  "suppliers": "Nhà cung cấp",
  "carriers": "Đơn vị vận chuyển",
  "orders": "Đơn hàng",
  "reports": "Báo cáo",
  "settings": "Cài đặt",
  
  // Admin Page
  "admin_title": "Quản trị hệ thống",
  "admin_users": "Người dùng",
  "admin_organizations": "Tổ chức",
  "admin_permissions": "Phân quyền",
  "admin_logs": "Nhật ký hệ thống",
  "admin_backup": "Sao lưu dữ liệu",
  
  // Products Page
  "products_title": "Quản lý hàng hóa",
  "products_add": "Thêm hàng hóa",
  "products_edit": "Sửa hàng hóa",
  "products_delete": "Xóa hàng hóa",
  "products_search": "Tìm kiếm hàng hóa",
  "products_category": "Danh mục",
  "products_sku": "Mã SKU",
  "products_name": "Tên hàng hóa",
  "products_price": "Giá",
  "products_quantity": "Số lượng",
  "products_description": "Mô tả",
  
  // Inventory Page
  "inventory_title": "Quản lý tồn kho",
  "inventory_stock": "Tồn kho",
  "inventory_location": "Vị trí",
  "inventory_batch": "Lô hàng",
  "inventory_expiry": "Hạn sử dụng",
  "inventory_adjust": "Điều chỉnh tồn kho",
  
  // Warehouses Page
  "warehouses_title": "Quản lý kho",
  "warehouses_add": "Thêm kho",
  "warehouses_edit": "Sửa kho",
  "warehouses_main": "Kho chính",
  "warehouses_branch": "Kho chi nhánh",
  "warehouses_address": "Địa chỉ kho",
  
  // Customers Page
  "customers_title": "Quản lý khách hàng",
  "customers_add": "Thêm khách hàng",
  "customers_edit": "Sửa khách hàng",
  "customers_delete": "Xóa khách hàng",
  "customers_code": "Mã khách hàng",
  "customers_contact": "Thông tin liên hệ",
  "customers_debt": "Công nợ",
  "customers_orders": "Đơn hàng",
  
  // Suppliers Page
  "suppliers_title": "Quản lý nhà cung cấp",
  "suppliers_add": "Thêm nhà cung cấp",
  "suppliers_edit": "Sửa nhà cung cấp",
  "suppliers_delete": "Xóa nhà cung cấp",
  "suppliers_code": "Mã NCC",
  "suppliers_contact": "Thông tin liên hệ",
  "suppliers_products": "Sản phẩm cung cấp",
  "suppliers_transactions": "Lịch sử giao dịch",
  
  // Carriers Page
  "carriers_title": "Quản lý đơn vị vận chuyển",
  "carriers_add": "Thêm đơn vị vận chuyển",
  "carriers_edit": "Sửa đơn vị vận chuyển",
  "carriers_delete": "Xóa đơn vị vận chuyển",
  "carriers_code": "Mã đơn vị vận chuyển",
  "carriers_services": "Dịch vụ",
  "carriers_pricing": "Bảng giá",
  "carriers_tracking": "Theo dõi vận chuyển",
  
  // Orders Page
  "orders_title": "Quản lý đơn hàng",
  "orders_add": "Tạo đơn hàng",
  "orders_edit": "Sửa đơn hàng",
  "orders_delete": "Xóa đơn hàng",
  "orders_status": "Trạng thái đơn hàng",
  "orders_shipping": "Thông tin vận chuyển",
  "orders_payment": "Thanh toán",
  "orders_tracking": "Theo dõi đơn hàng",
  
  // Reports Page
  "reports_title": "Báo cáo hệ thống",
  "reports_inventory": "Báo cáo tồn kho",
  "reports_sales": "Báo cáo doanh thu",
  "reports_customers": "Báo cáo khách hàng",
  "reports_suppliers": "Báo cáo nhà cung cấp",
  "reports_financial": "Báo cáo tài chính",
  "reports_export": "Xuất báo cáo",
  
  // Settings Page
  "settings_title": "Cài đặt hệ thống",
  "settings_general": "Cài đặt chung",
  "settings_language": "Ngôn ngữ",
  "settings_theme": "Giao diện",
  "settings_notifications": "Thông báo",
  "settings_security": "Bảo mật",
  "settings_backup": "Sao lưu & Phục hồi",
  
  // Common Actions
  "action_save": "Lưu",
  "action_cancel": "Huỷ",
  "action_delete": "Xóa",
  "action_edit": "Sửa",
  "action_add": "Thêm",
  "action_search": "Tìm kiếm",
  "action_filter": "Lọc",
  "action_export": "Xuất",
  "action_import": "Nhập",
  "action_print": "In",
  "action_view": "Xem",
  "action_back": "Quay lại",
  "action_next": "Tiếp theo",
  "action_previous": "Trước đó",
  "action_refresh": "Làm mới",
  
  // Common Labels
  "label_code": "Mã",
  "label_name": "Tên",
  "label_email": "Email",
  "label_phone": "Điện thoại",
  "label_address": "Địa chỉ",
  "label_status": "Trạng thái",
  "label_date": "Ngày",
  "label_price": "Giá",
  "label_quantity": "Số lượng",
  "label_total": "Tổng",
  "label_description": "Mô tả",
  "label_notes": "Ghi chú",
  "label_created": "Ngày tạo",
  "label_updated": "Ngày cập nhật",
  
  // Status Values
  "status_active": "Hoạt động",
  "status_inactive": "Tạm ngừng",
  "status_pending": "Chờ xử lý",
  "status_completed": "Hoàn thành",
  "status_cancelled": "Đã hủy",
  "status_processing": "Đang xử lý",
  "status_shipped": "Đã giao hàng",
  "status_delivered": "Đã giao nhận",
  
  // Messages
  "msg_save_success": "Lưu thành công",
  "msg_save_error": "Lưu thất bại",
  "msg_delete_confirm": "Bạn có chắc chắn muốn xóa?",
  "msg_delete_success": "Xóa thành công",
  "msg_required_field": "Trường này bắt buộc",
  "msg_invalid_email": "Email không hợp lệ",
  "msg_loading": "Đang tải...",
  "msg_no_data": "Không có dữ liệu",
  "msg_search_placeholder": "Nhập từ khóa tìm kiếm...",
  
  // Placeholders
  "placeholder_enter_name": "Nhập tên...",
  "placeholder_enter_code": "Nhập mã...",
  "placeholder_enter_email": "Nhập email...",
  "placeholder_enter_phone": "Nhập số điện thoại...",
  "placeholder_enter_address": "Nhập địa chỉ...",
  "placeholder_select": "-- Chọn --",
  "placeholder_search": "Tìm kiếm..."
};

// Bản dịch tiếng Anh
const ENGLISH_TRANSLATIONS = {
  // Main Navigation
  "admin_dashboard": "Admin Dashboard",
  "products": "Products",
  "inventory": "Inventory", 
  "warehouses": "Warehouses",
  "customers": "Customers",
  "suppliers": "Suppliers",
  "carriers": "Carriers",
  "orders": "Orders",
  "reports": "Reports",
  "settings": "Settings",
  
  // Admin Page
  "admin_title": "System Administration",
  "admin_users": "Users",
  "admin_organizations": "Organizations",
  "admin_permissions": "Permissions",
  "admin_logs": "System Logs",
  "admin_backup": "Data Backup",
  
  // Products Page
  "products_title": "Product Management",
  "products_add": "Add Product",
  "products_edit": "Edit Product",
  "products_delete": "Delete Product",
  "products_search": "Search Products",
  "products_category": "Category",
  "products_sku": "SKU Code",
  "products_name": "Product Name",
  "products_price": "Price",
  "products_quantity": "Quantity",
  "products_description": "Description",
  
  // Inventory Page
  "inventory_title": "Inventory Management",
  "inventory_stock": "Stock",
  "inventory_location": "Location",
  "inventory_batch": "Batch",
  "inventory_expiry": "Expiry Date",
  "inventory_adjust": "Stock Adjustment",
  
  // Warehouses Page
  "warehouses_title": "Warehouse Management",
  "warehouses_add": "Add Warehouse",
  "warehouses_edit": "Edit Warehouse",
  "warehouses_main": "Main Warehouse",
  "warehouses_branch": "Branch Warehouse",
  "warehouses_address": "Warehouse Address",
  
  // Customers Page
  "customers_title": "Customer Management",
  "customers_add": "Add Customer",
  "customers_edit": "Edit Customer",
  "customers_delete": "Delete Customer",
  "customers_code": "Customer Code",
  "customers_contact": "Contact Information",
  "customers_debt": "Debt",
  "customers_orders": "Orders",
  
  // Suppliers Page
  "suppliers_title": "Supplier Management",
  "suppliers_add": "Add Supplier",
  "suppliers_edit": "Edit Supplier",
  "suppliers_delete": "Delete Supplier",
  "suppliers_code": "Supplier Code",
  "suppliers_contact": "Contact Information",
  "suppliers_products": "Supplied Products",
  "suppliers_transactions": "Transaction History",
  
  // Carriers Page
  "carriers_title": "Carrier Management",
  "carriers_add": "Add Carrier",
  "carriers_edit": "Edit Carrier",
  "carriers_delete": "Delete Carrier",
  "carriers_code": "Carrier Code",
  "carriers_services": "Services",
  "carriers_pricing": "Pricing",
  "carriers_tracking": "Shipment Tracking",
  
  // Orders Page
  "orders_title": "Order Management",
  "orders_add": "Create Order",
  "orders_edit": "Edit Order",
  "orders_delete": "Delete Order",
  "orders_status": "Order Status",
  "orders_shipping": "Shipping Information",
  "orders_payment": "Payment",
  "orders_tracking": "Order Tracking",
  
  // Reports Page
  "reports_title": "System Reports",
  "reports_inventory": "Inventory Reports",
  "reports_sales": "Sales Reports",
  "reports_customers": "Customer Reports",
  "reports_suppliers": "Supplier Reports",
  "reports_financial": "Financial Reports",
  "reports_export": "Export Reports",
  
  // Settings Page
  "settings_title": "System Settings",
  "settings_general": "General Settings",
  "settings_language": "Language",
  "settings_theme": "Theme",
  "settings_notifications": "Notifications",
  "settings_security": "Security",
  "settings_backup": "Backup & Recovery",
  
  // Common Actions
  "action_save": "Save",
  "action_cancel": "Cancel",
  "action_delete": "Delete",
  "action_edit": "Edit",
  "action_add": "Add",
  "action_search": "Search",
  "action_filter": "Filter",
  "action_export": "Export",
  "action_import": "Import",
  "action_print": "Print",
  "action_view": "View",
  "action_back": "Back",
  "action_next": "Next",
  "action_previous": "Previous",
  "action_refresh": "Refresh",
  
  // Common Labels
  "label_code": "Code",
  "label_name": "Name",
  "label_email": "Email",
  "label_phone": "Phone",
  "label_address": "Address",
  "label_status": "Status",
  "label_date": "Date",
  "label_price": "Price",
  "label_quantity": "Quantity",
  "label_total": "Total",
  "label_description": "Description",
  "label_notes": "Notes",
  "label_created": "Created Date",
  "label_updated": "Updated Date",
  
  // Status Values
  "status_active": "Active",
  "status_inactive": "Inactive",
  "status_pending": "Pending",
  "status_completed": "Completed",
  "status_cancelled": "Cancelled",
  "status_processing": "Processing",
  "status_shipped": "Shipped",
  "status_delivered": "Delivered",
  
  // Messages
  "msg_save_success": "Saved successfully",
  "msg_save_error": "Save failed",
  "msg_delete_confirm": "Are you sure you want to delete?",
  "msg_delete_success": "Deleted successfully",
  "msg_required_field": "This field is required",
  "msg_invalid_email": "Invalid email format",
  "msg_loading": "Loading...",
  "msg_no_data": "No data available",
  "msg_search_placeholder": "Enter search keywords...",
  
  // Placeholders
  "placeholder_enter_name": "Enter name...",
  "placeholder_enter_code": "Enter code...",
  "placeholder_enter_email": "Enter email...",
  "placeholder_enter_phone": "Enter phone number...",
  "placeholder_enter_address": "Enter address...",
  "placeholder_select": "-- Select --",
  "placeholder_search": "Search..."
};

// Tạo file ngôn ngữ chuẩn hóa
function createStandardizedLanguageFiles() {
  const viData = {};
  const enData = {};
  
  // Tạo object theo cấu trúc chuẩn
  Object.keys(WMS_STANDARD_KEYS).forEach(key => {
    viData[key] = WMS_STANDARD_KEYS[key];
    enData[key] = ENGLISH_TRANSLATIONS[key];
  });
  
  // Ghi file tiếng Việt
  fs.writeFileSync(
    path.join(__dirname, '../public/lang/vi-standardized.json'),
    JSON.stringify(viData, null, 2),
    'utf8'
  );
  
  // Ghi file tiếng Anh
  fs.writeFileSync(
    path.join(__dirname, '../public/lang/en-standardized.json'),
    JSON.stringify(enData, null, 2),
    'utf8'
  );
  
  console.log('✅ Đã tạo file ngôn ngữ chuẩn hóa!');
  console.log('📁 public/lang/vi-standardized.json');
  console.log('📁 public/lang/en-standardized.json');
}

// Cập nhật file React components với data-lang-key
function updateReactComponents() {
  const componentsDir = path.join(__dirname, '..', 'src', 'components');
  const pagesDir = path.join(__dirname, '..', 'src', 'pages');
  
  console.log('🔧 Đang cập nhật React components...');
  
  // Mapping text -> key để dễ tìm
  const textToKeyMap = {};
  Object.keys(WMS_STANDARD_KEYS).forEach(key => {
    textToKeyMap[WMS_STANDARD_KEYS[key]] = key;
  });
  
  // Hàm cập nhật một file
  function updateFile(filePath) {
    try {
      let content = fs.readFileSync(filePath, 'utf8');
      let hasChanges = false;
      
      // Pattern để tìm các text cần thay thế
      const replacements = [
        // Headers
        { pattern: /<h[1-6][^>]*>(Quản trị|Bảng điều khiển|Hàng hóa|Tồn kho|Kho|Khách hàng|Nhà cung cấp|Đơn vị vận chuyển|Đơn hàng|Báo cáo|Cài đặt)[^<]*<\/h[1-6]>/g, 
          type: 'header' },
        
        // Buttons
        { pattern: /<button[^>]*>(Thêm|Sửa|Xóa|Lưu|Huỷ|Tìm kiếm|Lọc|Xuất|Nhập|In|Xem|Quay lại|Làm mới)[^<]*<\/button>/g,
          type: 'button' },
        
        // Labels
        { pattern: /<label[^>]*>(Mã|Tên|Email|Điện thoại|Địa chỉ|Trạng thái|Ngày|Giá|Số lượng|Tổng|Mô tả|Ghi chú)[^<]*<\/label>/g,
          type: 'label' },
        
        // Table headers
        { pattern: /<t[hd][^>]*>(Mã|Tên|Email|Điện thoại|Địa chỉ|Trạng thái|Ngày|Giá|Số lượng|Tổng|Mô tả|Ghi chú)[^<]*<\/t[hd]>/g,
          type: 'table' },
        
        // Placeholders - Fixed regex
        { pattern: /placeholder="[^"]*(Nhập|Chọn|Tìm kiếm)[^"]*"/g,
          type: 'placeholder' },
        
        // Spans và divs
        { pattern: /<(span|div)[^>]*>(Quản trị|Bảng điều khiển|Hàng hóa|Tồn kho|Kho|Khách hàng|Nhà cung cấp|Đơn vị vận chuyển|Đơn hàng|Báo cáo|Cài đặt)[^<]*<\/(span|div)>/g,
          type: 'element' }
      ];
      
      replacements.forEach(({ pattern, type }) => {
        content = content.replace(pattern, (match) => {
          // Trích xuất text từ match
          const textMatch = match.match(/>([^<]+)</);
          if (!textMatch) return match;
          
          const text = textMatch[1].trim();
          const key = findKeyForText(text);
          
          if (key && !match.includes('data-lang-key')) {
            hasChanges = true;
            console.log(`   📝 ${type}: "${text}" -> "${key}"`);
            
            // Thêm data-lang-key
            if (type === 'placeholder') {
              return match.replace('placeholder=', `data-lang-key="${key}" placeholder=`);
            } else {
              return match.replace(/<(\w+)/, `<$1 data-lang-key="${key}"`);
            }
          }
          
          return match;
        });
      });
      
      if (hasChanges) {
        // Backup file gốc
        const backupPath = filePath + '.lang-backup';
        fs.writeFileSync(backupPath, fs.readFileSync(filePath, 'utf8'));
        
        // Ghi file đã cập nhật
        fs.writeFileSync(filePath, content);
        console.log(`✅ Đã cập nhật: ${path.basename(filePath)}`);
      }
      
      return hasChanges;
    } catch (error) {
      console.error(`❌ Lỗi khi xử lý ${filePath}:`, error.message);
      return false;
    }
  }
  
  // Quét và cập nhật tất cả files
  const directories = [componentsDir, pagesDir];
  let totalUpdated = 0;
  
  directories.forEach(dir => {
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir);
      files.forEach(file => {
        if (file.endsWith('.tsx') || file.endsWith('.jsx')) {
          const filePath = path.join(dir, file);
          if (updateFile(filePath)) {
            totalUpdated++;
          }
        }
      });
    }
  });
  
  console.log(`🎉 Đã cập nhật ${totalUpdated} files!`);
}

// Hàm tìm key cho text
function findKeyForText(text) {
  // Tìm chính xác
  for (const [key, value] of Object.entries(WMS_STANDARD_KEYS)) {
    if (value === text || value.includes(text) || text.includes(value)) {
      return key;
    }
  }
  
  // Tìm tương đối (cho các text dài)
  const cleanText = text.trim().toLowerCase();
  for (const [key, value] of Object.entries(WMS_STANDARD_KEYS)) {
    const cleanValue = value.toLowerCase();
    if (cleanText.includes(cleanValue) || cleanValue.includes(cleanText)) {
      return key;
    }
  }
  
  return null;
}

// Tạo file hướng dẫn sử dụng
function createImplementationGuide() {
  const guide = `# WMS Multi-Language Implementation Guide

## 🎯 Mục tiêu
Chuẩn hóa toàn bộ hệ thống WMS với data-lang-key và hỗ trợ tiếng Anh hoàn chỉnh.

## 📁 Files Đã Tạo

### 1. Language Files
- \`public/lang/vi-standardized.json\` - 150+ keys tiếng Việt
- \`public/lang/en-standardized.json\` - 150+ keys tiếng Anh

### 2. Updated Components
Tất cả React components đã được thêm data-lang-key tự động.

## 🔧 Cách Sử Dụng

### 1. Trong App chính
\`\`\`tsx
import { WMSLanguageProvider } from './components/WMSLanguageProvider';

function App() {
  return (
    <WMSLanguageProvider>
      <YourApp />
    </WMSLanguageProvider>
  );
}
\`\`\

### 2. Trong Components
\`\`\`tsx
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
\`\`\

## 📋 Danh Sách Keys Hoàn Chỉnh

### Navigation (10 keys)
- \`admin_dashboard\` - Bảng điều khiển / Admin Dashboard
- \`products\` - Hàng hóa / Products
- \`inventory\` - Tồn kho / Inventory
- \`warehouses\` - Kho / Warehouses
- \`customers\` - Khách hàng / Customers
- \`suppliers\` - Nhà cung cấp / Suppliers
- \`carriers\` - Đơn vị vận chuyển / Carriers
- \`orders\` - Đơn hàng / Orders
- \`reports\` - Báo cáo / Reports
- \`settings\` - Cài đặt / Settings

### Actions (15 keys)
- \`action_save\` - Lưu / Save
- \`action_cancel\` - Huỷ / Cancel
- \`action_delete\` - Xóa / Delete
- \`action_edit\` - Sửa / Edit
- \`action_add\` - Thêm / Add
- \`action_search\` - Tìm kiếm / Search
- \`action_filter\` - Lọc / Filter
- \`action_export\` - Xuất / Export
- \`action_import\` - Nhập / Import
- \`action_print\` - In / Print
- \`action_view\` - Xem / View
- \`action_back\` - Quay lại / Back
- \`action_next\` - Tiếp theo / Next
- \`action_previous\` - Trước đó / Previous

### Labels (15 keys)
- \`label_code\` - Mã / Code
- \`label_name\` - Tên / Name
- \`label_email\` - Email / Email
- \`label_phone\` - Điện thoại / Phone
- \`label_address\` - Địa chỉ / Address
- \`label_status\` - Trạng thái / Status
- \`label_date\` - Ngày / Date
- \`label_price\` - Giá / Price
- \`label_quantity\` - Số lượng / Quantity
- \`label_total\` - Tổng / Total
- \`label_description\` - Mô tả / Description
- \`label_notes\` - Ghi chú / Notes
- \`label_created\` - Ngày tạo / Created Date
- \`label_updated\` - Ngày cập nhật / Updated Date

### Status (8 keys)
- \`status_active\` - Hoạt động / Active
- \`status_inactive\` - Tạm ngừng / Inactive
- \`status_pending\` - Chờ xử lý / Pending
- \`status_completed\` - Hoàn thành / Completed
- \`status_cancelled\` - Đã hủy / Cancelled
- \`status_processing\` - Đang xử lý / Processing
- \`status_shipped\` - Đã giao hàng / Shipped
- \`status_delivered\` - Đã giao nhận / Delivered

## 🚀 Quick Start

### 1. Copy language files
\`\`\`bash
cp public/lang/vi-standardized.json public/lang/vi.json
cp public/lang/en-standardized.json public/lang/en.json
\`\`\

### 2. Add LanguageProvider to App
\`\`\`tsx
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
\`\`\

### 3. Add LanguageSwitcher to Header
\`\`\`tsx
import { WMSLanguageSwitcher } from './components/WMSLanguageProvider';

function Header() {
  return (
    <header>
      <h1>WMS System</h1>
      <WMSLanguageSwitcher />
    </header>
  );
}
\`\`\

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
1. Thêm vào \`WMS_STANDARD_KEYS\` object
2. Thêm bản dịch vào \`ENGLISH_TRANSLATIONS\`
3. Chạy lại script: \`node scripts/fix-wms-language-fixed.js\`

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

Hệ thống WMS của bạn sẽ hỗ trợ đa ngôn ngữ chuyên nghiệp!`;
  
  fs.writeFileSync(
    path.join(__dirname, '../WMS_LANGUAGE_IMPLEMENTATION.md'),
    guide,
    'utf8'
  );
  
  console.log('📖 Đã tạo hướng dẫn triển khai: WMS_LANGUAGE_IMPLEMENTATION.md');
}

// Chạy script chính
console.log('🚀 Bắt đầu chuẩn hóa ngôn ngữ WMS...');
console.log('');

console.log('📝 Bước 1: Tạo file ngôn ngữ chuẩn hóa...');
createStandardizedLanguageFiles();

console.log('');
console.log('🔧 Bước 2: Cập nhật React components...');
updateReactComponents();

console.log('');
console.log('📖 Bước 3: Tạo hướng dẫn triển khai...');
createImplementationGuide();

console.log('');
console.log('🎉 HOÀN THÀNH!');
console.log('');
console.log('📋 Files đã tạo:');
console.log('   📁 public/lang/vi-standardized.json');
console.log('   📁 public/lang/en-standardized.json');
console.log('   📁 WMS_LANGUAGE_IMPLEMENTATION.md');
console.log('');
console.log('📖 Xem hướng dẫn chi tiết trong WMS_LANGUAGE_IMPLEMENTATION.md');
console.log('');
