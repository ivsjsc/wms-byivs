/**
 * Auto Language Key Generator for WMS
 * Tự động tạo data-lang-key và file ngôn ngữ theo cấu trúc chuẩn
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cấu trúc file ngôn ngữ chuẩn
const languageStructure = {
  vi: {},
  en: {}
};

// Danh sách các key phổ biến trong WMS
const wmsKeys = {
  // Navigation & Menu
  nav: {
    dashboard: "Bảng điều khiển",
    products: "Hàng hóa", 
    inventory: "Tồn kho",
    warehouse: "Kho",
    customer: "Khách hàng",
    report: "Báo cáo",
    admin: "Quản trị",
    settings: "Cài đặt",
    logout: "Đăng xuất"
  },
  
  // Actions
  actions: {
    add: "Thêm",
    edit: "Sửa",
    delete: "Xóa",
    save: "Lưu",
    cancel: "Huỷ",
    search: "Tìm kiếm",
    filter: "Lọc",
    export: "Xuất",
    import: "Nhập",
    print: "In",
    view: "Xem",
    back: "Quay lại"
  },
  
  // Forms
  forms: {
    required: "Bắt buộc",
    optional: "Tuỳ chọn",
    placeholder: "Nhập thông tin...",
    select: "Chọn...",
    loading: "Đang tải...",
    success: "Thành công",
    error: "Lỗi",
    warning: "Cảnh báo"
  },
  
  // Status
  status: {
    active: "Hoạt động",
    inactive: "Tạm ngừng",
    pending: "Chờ xử lý",
    completed: "Hoàn thành",
    cancelled: "Đã hủy",
    inProgress: "Đang thực hiện"
  },
  
  // Dashboard
  dashboard: {
    title: "Tổng quan",
    totalStock: "Tổng tồn kho",
    inboundToday: "Nhập hôm nay",
    outboundToday: "Xuất hôm nay",
    alerts: "Cảnh báo",
    recentTransactions: "Giao dịch gần đây",
    monthlyReport: "Báo cáo tháng"
  },
  
  // Products
  products: {
    title: "Hàng hóa",
    code: "Mã SKU",
    name: "Tên hàng",
    category: "Danh mục",
    price: "Giá",
    quantity: "Số lượng",
    description: "Mô tả",
    addNew: "Thêm hàng hóa mới",
    searchPlaceholder: "Tìm mã SKU, tên hàng..."
  },
  
  // Inventory
  inventory: {
    title: "Tồn kho",
    warehouse: "Kho",
    location: "Vị trí",
    lot: "Lô",
    expiry: "Hạn sử dụng",
    quantity: "Số lượng",
    available: "Có sẵn",
    reserved: "Đã giữ",
    totalValue: "Tổng giá trị"
  },
  
  // Suppliers
  suppliers: {
    title: "Nhà cung cấp",
    code: "Mã NCC",
    name: "Tên NCC",
    contact: "Liên hệ",
    phone: "Điện thoại",
    email: "Email",
    address: "Địa chỉ",
    taxCode: "Mã số thuế",
    addNew: "Thêm nhà cung cấp mới",
    rating: "Xếp hạng",
    status: "Trạng thái"
  },
  
  // Customers
  customers: {
    title: "Khách hàng",
    code: "Mã KH",
    name: "Tên khách hàng",
    contact: "Người liên hệ",
    phone: "Điện thoại",
    email: "Email",
    address: "Địa chỉ",
    debt: "Công nợ",
    addNew: "Thêm khách hàng mới"
  },
  
  // Transactions
  transactions: {
    title: "Giao dịch",
    code: "Mã phiếu",
    type: "Loại",
    date: "Ngày",
    partner: "Đối tác",
    warehouse: "Kho",
    products: "Sản phẩm",
    total: "Tổng tiền",
    status: "Trạng thái",
    createInbound: "Tạo phiếu nhập",
    createOutbound: "Tạo phiếu xuất",
    transfer: "Điều chuyển"
  },
  
  // Reports
  reports: {
    title: "Báo cáo",
    inventory: "Tồn kho",
    transactions: "Giao dịch",
    partners: "Đối tác",
    financial: "Tài chính",
    export: "Xuất báo cáo",
    dateRange: "Chọn khoảng thời gian",
    fromDate: "Từ ngày",
    toDate: "Đến ngày"
  },
  
  // Common
  common: {
    welcome: "Chào mừng",
    language: "Ngôn ngữ",
    theme: "Chủ đề",
    profile: "Hồ sơ",
    help: "Trợ giúp",
    about: "Về chúng tôi",
    version: "Phiên bản",
    copyright: "Bản quyền",
    allRights: "Mọi quyền được bảo lưu"
  }
};

// Tạo file ngôn ngữ theo cấu trúc chuẩn
function generateLanguageFiles() {
  // Tạo file tiếng Việt
  const viTranslations = {};
  const enTranslations = {};
  
  // Đi qua tất cả các key và tạo translations
  Object.keys(wmsKeys).forEach(category => {
    Object.keys(wmsKeys[category]).forEach(key => {
      const fullKey = `${category}.${key}`;
      viTranslations[fullKey] = wmsKeys[category][key];
      
      // Tạo bản tiếng Anh (có thể cải thiện sau)
      enTranslations[fullKey] = translateToEnglish(category, key, wmsKeys[category][key]);
    });
  });
  
  // Ghi file
  fs.writeFileSync(
    path.join(__dirname, '../public/lang/vi-generated.json'),
    JSON.stringify(viTranslations, null, 2),
    'utf8'
  );
  
  fs.writeFileSync(
    path.join(__dirname, '../public/lang/en-generated.json'),
    JSON.stringify(enTranslations, null, 2),
    'utf8'
  );
  
  console.log('✅ Đã tạo file ngôn ngữ thành công!');
  console.log('📁 public/lang/vi-generated.json');
  console.log('📁 public/lang/en-generated.json');
}

// Hàm dịch đơn giản (có thể cải thiện với API dịch)
function translateToEnglish(category, key, vietnameseText) {
  const translations = {
    // Navigation
    'nav.dashboard': 'Dashboard',
    'nav.products': 'Products',
    'nav.inventory': 'Inventory',
    'nav.warehouse': 'Warehouse',
    'nav.customer': 'Customer',
    'nav.report': 'Report',
    'nav.admin': 'Admin',
    'nav.settings': 'Settings',
    'nav.logout': 'Logout',
    
    // Actions
    'actions.add': 'Add',
    'actions.edit': 'Edit',
    'actions.delete': 'Delete',
    'actions.save': 'Save',
    'actions.cancel': 'Cancel',
    'actions.search': 'Search',
    'actions.filter': 'Filter',
    'actions.export': 'Export',
    'actions.import': 'Import',
    'actions.print': 'Print',
    'actions.view': 'View',
    'actions.back': 'Back',
    
    // Forms
    'forms.required': 'Required',
    'forms.optional': 'Optional',
    'forms.placeholder': 'Enter information...',
    'forms.select': 'Select...',
    'forms.loading': 'Loading...',
    'forms.success': 'Success',
    'forms.error': 'Error',
    'forms.warning': 'Warning',
    
    // Status
    'status.active': 'Active',
    'status.inactive': 'Inactive',
    'status.pending': 'Pending',
    'status.completed': 'Completed',
    'status.cancelled': 'Cancelled',
    'status.inProgress': 'In Progress',
    
    // Dashboard
    'dashboard.title': 'Dashboard',
    'dashboard.totalStock': 'Total Stock',
    'dashboard.inboundToday': 'Inbound Today',
    'dashboard.outboundToday': 'Outbound Today',
    'dashboard.alerts': 'Alerts',
    'dashboard.recentTransactions': 'Recent Transactions',
    'dashboard.monthlyReport': 'Monthly Report',
    
    // Products
    'products.title': 'Products',
    'products.code': 'SKU Code',
    'products.name': 'Product Name',
    'products.category': 'Category',
    'products.price': 'Price',
    'products.quantity': 'Quantity',
    'products.description': 'Description',
    'products.addNew': 'Add New Product',
    'products.searchPlaceholder': 'Search SKU, product name...',
    
    // Inventory
    'inventory.title': 'Inventory',
    'inventory.warehouse': 'Warehouse',
    'inventory.location': 'Location',
    'inventory.lot': 'Lot',
    'inventory.expiry': 'Expiry',
    'inventory.quantity': 'Quantity',
    'inventory.available': 'Available',
    'inventory.reserved': 'Reserved',
    'inventory.totalValue': 'Total Value',
    
    // Suppliers
    'suppliers.title': 'Suppliers',
    'suppliers.code': 'Supplier Code',
    'suppliers.name': 'Supplier Name',
    'suppliers.contact': 'Contact',
    'suppliers.phone': 'Phone',
    'suppliers.email': 'Email',
    'suppliers.address': 'Address',
    'suppliers.taxCode': 'Tax Code',
    'suppliers.addNew': 'Add New Supplier',
    'suppliers.rating': 'Rating',
    'suppliers.status': 'Status',
    
    // Customers
    'customers.title': 'Customers',
    'customers.code': 'Customer Code',
    'customers.name': 'Customer Name',
    'customers.contact': 'Contact Person',
    'customers.phone': 'Phone',
    'customers.email': 'Email',
    'customers.address': 'Address',
    'customers.debt': 'Debt',
    'customers.addNew': 'Add New Customer',
    
    // Transactions
    'transactions.title': 'Transactions',
    'transactions.code': 'Transaction Code',
    'transactions.type': 'Type',
    'transactions.date': 'Date',
    'transactions.partner': 'Partner',
    'transactions.warehouse': 'Warehouse',
    'transactions.products': 'Products',
    'transactions.total': 'Total',
    'transactions.status': 'Status',
    'transactions.createInbound': 'Create Inbound',
    'transactions.createOutbound': 'Create Outbound',
    'transactions.transfer': 'Transfer',
    
    // Reports
    'reports.title': 'Reports',
    'reports.inventory': 'Inventory',
    'reports.transactions': 'Transactions',
    'reports.partners': 'Partners',
    'reports.financial': 'Financial',
    'reports.export': 'Export Report',
    'reports.dateRange': 'Select Date Range',
    'reports.fromDate': 'From Date',
    'reports.toDate': 'To Date',
    
    // Common
    'common.welcome': 'Welcome',
    'common.language': 'Language',
    'common.theme': 'Theme',
    'common.profile': 'Profile',
    'common.help': 'Help',
    'common.about': 'About',
    'common.version': 'Version',
    'common.copyright': 'Copyright',
    'common.allRights': 'All rights reserved'
  };
  
  return translations[`${category}.${key}`] || vietnameseText;
}

// Tạo HTML mẫu với data-lang-key
function generateSampleHTML() {
  const html = `
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>WMS - Warehouse Management System</title>
</head>
<body>
    <!-- Header Navigation -->
    <header class="header">
        <nav class="nav">
            <ul class="nav-list">
                <li data-lang-key="nav.dashboard">Bảng điều khiển</li>
                <li data-lang-key="nav.products">Hàng hóa</li>
                <li data-lang-key="nav.inventory">Tồn kho</li>
                <li data-lang-key="nav.warehouse">Kho</li>
                <li data-lang-key="nav.customer">Khách hàng</li>
                <li data-lang-key="nav.report">Báo cáo</li>
                <li data-lang-key="nav.admin">Quản trị</li>
                <li data-lang-key="nav.settings">Cài đặt</li>
            </ul>
        </nav>
        
        <!-- Language Switcher -->
        <div class="language-switcher">
            <select id="languageSelect" onchange="setLanguage(this.value)">
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
            </select>
        </div>
    </header>

    <!-- Main Content -->
    <main class="main-content">
        <!-- Dashboard Section -->
        <section class="dashboard">
            <h1 data-lang-key="dashboard.title">Tổng quan</h1>
            
            <div class="stats-grid">
                <div class="stat-card">
                    <h3 data-lang-key="dashboard.totalStock">Tổng tồn kho</h3>
                    <p class="stat-number">1,234</p>
                </div>
                <div class="stat-card">
                    <h3 data-lang-key="dashboard.inboundToday">Nhập hôm nay</h3>
                    <p class="stat-number">15</p>
                </div>
                <div class="stat-card">
                    <h3 data-lang-key="dashboard.outboundToday">Xuất hôm nay</h3>
                    <p class="stat-number">8</p>
                </div>
                <div class="stat-card">
                    <h3 data-lang-key="dashboard.alerts">Cảnh báo</h3>
                    <p class="stat-number">2</p>
                </div>
            </div>
        </section>

        <!-- Products Section -->
        <section class="products">
            <div class="section-header">
                <h2 data-lang-key="products.title">Hàng hóa</h2>
                <button class="btn btn-primary" data-lang-key="actions.add">Thêm</button>
            </div>
            
            <div class="search-bar">
                <input 
                    type="text" 
                    placeholder="Tìm mã SKU, tên hàng..." 
                    data-lang-key="products.searchPlaceholder"
                    data-lang-placeholder="products.searchPlaceholder"
                />
                <button class="btn btn-secondary" data-lang-key="actions.search">Tìm kiếm</button>
            </div>
            
            <table class="data-table">
                <thead>
                    <tr>
                        <th data-lang-key="products.code">Mã SKU</th>
                        <th data-lang-key="products.name">Tên hàng</th>
                        <th data-lang-key="products.category">Danh mục</th>
                        <th data-lang-key="inventory.quantity">Số lượng</th>
                        <th data-lang-key="products.price">Giá</th>
                        <th data-lang-key="actions.view">Xem</th>
                    </tr>
                </thead>
                <tbody>
                    <!-- Table rows will be populated dynamically -->
                </tbody>
            </table>
        </section>
    </main>

    <!-- Footer -->
    <footer class="footer">
        <p data-lang-key="common.copyright">© 2024 WMS. Mọi quyền được bảo lưu.</p>
    </footer>

    <!-- Language Loading Script -->
    <script>
        function setLanguage(lang) {
            fetch(\`/lang/\${lang}.json\`)
                .then(res => res.json())
                .then(data => {
                    document.querySelectorAll("[data-lang-key]").forEach(el => {
                        const key = el.getAttribute("data-lang-key");
                        if (data[key]) {
                            el.textContent = data[key];
                        }
                    });
                    
                    // Update placeholders
                    document.querySelectorAll("[data-lang-placeholder]").forEach(el => {
                        const key = el.getAttribute("data-lang-placeholder");
                        if (data[key]) {
                            el.placeholder = data[key];
                        }
                    });
                    
                    // Save preference
                    localStorage.setItem('wms-language', lang);
                })
                .catch(error => console.error('Error loading language:', error));
        }
        
        // Load saved language on page load
        document.addEventListener('DOMContentLoaded', function() {
            const savedLang = localStorage.getItem('wms-language') || 'vi';
            document.getElementById('languageSelect').value = savedLang;
            setLanguage(savedLang);
        });
    </script>
</body>
</html>`;
  
  fs.writeFileSync(
    path.join(__dirname, '../sample-wms-with-lang-keys.html'),
    html,
    'utf8'
  );
  
  console.log('✅ Đã tạo file HTML mẫu với data-lang-key!');
  console.log('📁 sample-wms-with-lang-keys.html');
}

// Chạy script
console.log('🚀 Bắt đầu tạo hệ thống ngôn ngữ WMS...');
generateLanguageFiles();
generateSampleHTML();
console.log('🎉 Hoàn thành!');
