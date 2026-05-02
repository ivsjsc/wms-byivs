/** Lightweight i18n for WMS by IVS — EN / VI */

export type Lang = 'vi' | 'en';

const STORAGE_KEY = 'wms.lang';

export function getStoredLang(): Lang {
  if (typeof window === 'undefined') return 'vi';
  const v = localStorage.getItem(STORAGE_KEY);
  return v === 'en' ? 'en' : 'vi';
}

export function setStoredLang(lang: Lang) {
  localStorage.setItem(STORAGE_KEY, lang);
}

/* ---- Translation dictionary ---- */
const dict = {
  // Layout / Nav
  'nav.dashboard': { vi: 'Tổng quan', en: 'Dashboard' },
  'nav.products': { vi: 'Hàng hoá', en: 'Products' },
  'nav.inventory': { vi: 'Tồn kho', en: 'Inventory' },
  'nav.inbound': { vi: 'Nhập kho', en: 'Inbound' },
  'nav.outbound': { vi: 'Xuất kho', en: 'Outbound' },
  'nav.transfer': { vi: 'Điều chuyển', en: 'Transfer' },
  'nav.stocktake': { vi: 'Kiểm kê', en: 'Stocktake' },
  'nav.orders': { vi: 'Đơn hàng', en: 'Orders' },
  'nav.logistics': { vi: 'Logistic', en: 'Logistics' },
  'nav.reports': { vi: 'Báo cáo', en: 'Reports' },
  'nav.admin': { vi: 'Quản trị', en: 'Admin' },
  'nav.help': { vi: 'Trợ giúp', en: 'Help' },
  'nav.search': { vi: 'Tìm hàng hoá, phiếu, đơn…', en: 'Search products, receipts, orders…' },

  // Topbar
  'topbar.theme': { vi: 'Chuyển chủ đề', en: 'Toggle theme' },
  'topbar.lang': { vi: 'Ngôn ngữ', en: 'Language' },
  'topbar.notifications': { vi: 'Thông báo', en: 'Notifications' },
  'topbar.logout': { vi: 'Đăng xuất', en: 'Logout' },
  'topbar.noOrg': { vi: 'Chưa có org', en: 'No org' },

  // Sidebar
  'sidebar.subtitle': { vi: 'Quản lý kho thông minh', en: 'Smart Warehouse Management' },

  // Offline banner
  'offline.banner': { vi: '📡 Chế độ ngoại tuyến – Dữ liệu sẽ đồng bộ khi có mạng.', en: '📡 Offline mode – Data will sync when back online.' },

  // Dashboard
  'dash.title': { vi: 'Tổng quan', en: 'Dashboard' },
  'dash.subtitle': { vi: 'Trạng thái vận hành kho theo thời gian thực', en: 'Real-time warehouse operations status' },
  'dash.totalStock': { vi: 'Tổng tồn kho', en: 'Total Stock' },
  'dash.inboundToday': { vi: 'Phiếu nhập hôm nay', en: 'Inbound Today' },
  'dash.outboundToday': { vi: 'Phiếu xuất hôm nay', en: 'Outbound Today' },
  'dash.alerts': { vi: 'Cảnh báo', en: 'Alerts' },
  'dash.noAlerts': { vi: 'Trạng thái ổn định. Không có cảnh báo.', en: 'All stable. No alerts.' },
  'dash.chart30d': { vi: 'Nhập / Xuất 30 ngày', en: 'Inbound / Outbound 30 days' },
  'dash.recentTxn': { vi: 'Giao dịch gần đây', en: 'Recent Transactions' },
  'dash.skuTracking': { vi: 'SKU đang theo dõi', en: 'SKUs being tracked' },
  'dash.totalInbound': { vi: 'Tổng phiếu nhập', en: 'Total Inbound' },
  'dash.totalOutbound': { vi: 'Tổng phiếu xuất', en: 'Total Outbound' },
  'dash.totalOrders': { vi: 'Đơn hàng', en: 'Orders' },
  'dash.totalTxn': { vi: 'Tổng giao dịch', en: 'Total Transactions' },
  'dash.alertAction': { vi: 'Cảnh báo Action', en: 'Action Alerts' },

  // Products (HangHoa)
  'product.title': { vi: 'Hàng hoá', en: 'Products' },
  'product.addSku': { vi: 'Thêm SKU', en: 'Add SKU' },
  'product.importCsv': { vi: 'Import CSV', en: 'Import CSV' },
  'product.exportCsv': { vi: 'Xuất CSV', en: 'Export CSV' },
  'product.search': { vi: 'Tìm SKU, tên, barcode…', en: 'Search SKU, name, barcode…' },
  'product.allGroups': { vi: 'Tất cả nhóm', en: 'All groups' },
  'product.empty': { vi: 'Chưa có hàng hoá. Nhấn "Thêm SKU" để bắt đầu.', en: 'No products yet. Click "Add SKU" to start.' },

  // Inbound (NhapKho)
  'inbound.title': { vi: 'Tạo phiếu nhập', en: 'Create Inbound Receipt' },
  'inbound.supplier': { vi: 'Nhà cung cấp', en: 'Supplier' },
  'inbound.warehouse': { vi: 'Kho nhận', en: 'Receiving Warehouse' },
  'inbound.continue': { vi: 'Tiếp tục', en: 'Continue' },
  'inbound.addLine': { vi: 'Thêm dòng', en: 'Add Line' },
  'inbound.save': { vi: 'Lưu phiếu nhập', en: 'Save Inbound' },

  // Outbound (XuatKho)
  'outbound.title': { vi: 'Tạo phiếu xuất', en: 'Create Outbound Receipt' },
  'outbound.customer': { vi: 'Khách hàng', en: 'Customer' },
  'outbound.warehouse': { vi: 'Kho xuất', en: 'Source Warehouse' },
  'outbound.save': { vi: 'Lưu phiếu xuất', en: 'Save Outbound' },

  // Transfer (DieuChuyen)
  'transfer.title': { vi: 'Điều chuyển nội bộ', en: 'Internal Transfer' },
  'transfer.create': { vi: 'Tạo phiếu chuyển', en: 'Create Transfer' },
  'transfer.from': { vi: 'Từ kho', en: 'From Warehouse' },
  'transfer.to': { vi: 'Đến kho', en: 'To Warehouse' },
  'transfer.inTransit': { vi: 'Đang chuyển', en: 'In Transit' },
  'transfer.received': { vi: 'Đã nhận', en: 'Received' },

  // Orders (DonHang)
  'order.title': { vi: 'Đơn hàng', en: 'Orders' },
  'order.create': { vi: 'Tạo đơn', en: 'Create Order' },
  'order.new': { vi: 'Mới', en: 'New' },
  'order.picking': { vi: 'Đang nhặt', en: 'Picking' },
  'order.packing': { vi: 'Đóng gói', en: 'Packing' },
  'order.shipped': { vi: 'Đã giao', en: 'Shipped' },
  'order.done': { vi: 'Hoàn tất', en: 'Done' },
  'order.cancelled': { vi: 'Đã huỷ', en: 'Cancelled' },
  'order.all': { vi: 'Tất cả', en: 'All' },

  // Stocktake (KiemKe)
  'stocktake.zone': { vi: 'Khu vực', en: 'Zone' },
  'stocktake.scanned': { vi: 'Đã quét', en: 'Scanned' },
  'stocktake.manual': { vi: 'Nhập tay mã hàng…', en: 'Enter code manually…' },
  'stocktake.confirm': { vi: 'Xác nhận', en: 'Confirm' },
  'stocktake.skip': { vi: 'Bỏ qua', en: 'Skip' },
  'stocktake.finish': { vi: 'Kết thúc & Lưu', en: 'Finish & Save' },

  // Reports (BaoCao)
  'report.title': { vi: 'Báo cáo', en: 'Reports' },
  'report.export': { vi: 'Xuất CSV', en: 'Export CSV' },
  'report.from': { vi: 'Từ ngày', en: 'From Date' },
  'report.to': { vi: 'Đến ngày', en: 'To Date' },

  // Admin (QuanTri)
  'admin.title': { vi: 'Quản trị', en: 'Administration' },
  'admin.users': { vi: 'Người dùng', en: 'Users' },
  'admin.warehouses': { vi: 'Kho & Công ty', en: 'Warehouses & Company' },
  'admin.logs': { vi: 'Nhật ký', en: 'Audit Log' },
  'admin.createAccount': { vi: 'Tạo tài khoản nội bộ', en: 'Create Sub-Account' },
  'admin.companyInfo': { vi: 'Thông tin công ty', en: 'Company Info' },
  'admin.warehouseList': { vi: 'Danh sách kho', en: 'Warehouse List' },
  'admin.addWarehouse': { vi: 'Thêm kho', en: 'Add Warehouse' },
  'admin.save': { vi: 'Lưu thay đổi', en: 'Save Changes' },
  'admin.saved': { vi: 'Đã lưu', en: 'Saved' },

  // Common
  'common.save': { vi: 'Lưu', en: 'Save' },
  'common.cancel': { vi: 'Huỷ', en: 'Cancel' },
  'common.delete': { vi: 'Xoá', en: 'Delete' },
  'common.edit': { vi: 'Sửa', en: 'Edit' },
  'common.create': { vi: 'Tạo', en: 'Create' },
  'common.close': { vi: 'Đóng', en: 'Close' },
  'common.back': { vi: 'Quay lại', en: 'Back' },
  'common.update': { vi: 'Cập nhật', en: 'Update' },
  'common.loading': { vi: 'Đang tải…', en: 'Loading…' },
  'common.noData': { vi: 'Chưa có dữ liệu', en: 'No data' },
  'common.total': { vi: 'Tổng', en: 'Total' },
  'common.note': { vi: 'Ghi chú', en: 'Note' },
  'common.status': { vi: 'Trạng thái', en: 'Status' },
  'common.date': { vi: 'Ngày', en: 'Date' },
  'common.active': { vi: 'Hoạt động', en: 'Active' },
  'common.inactive': { vi: 'Tạm ngừng', en: 'Inactive' },
  'common.inbound': { vi: 'Nhập', en: 'In' },
  'common.outbound': { vi: 'Xuất', en: 'Out' },

  // Login
  'login.title': { vi: 'Hệ thống quản lý kho thông minh', en: 'Smart Warehouse Management System' },
  'login.google': { vi: 'Đăng nhập với Google', en: 'Sign in with Google' },
  'login.internal': { vi: 'Đăng nhập tài khoản nội bộ', en: 'Sign in with internal account' },
  'login.orgId': { vi: 'Mã tổ chức (orgId)', en: 'Organization ID' },
  'login.username': { vi: 'Tên đăng nhập', en: 'Username' },
  'login.password': { vi: 'Mật khẩu', en: 'Password' },
  'login.submit': { vi: 'Đăng nhập', en: 'Sign In' },
  'login.backToOptions': { vi: '← Quay lại tuỳ chọn đăng nhập', en: '← Back to login options' },
  'login.ownerHint': { vi: 'Owner đăng nhập Google để tạo tổ chức. Nhân viên dùng tài khoản nội bộ do quản trị cấp.', en: 'Owner signs in with Google. Staff uses internal accounts created by admin.' },

  // Logistics
  'logistic.subtitle': { vi: 'Quản lý 3PL, container, bill, tờ khai hải quan.', en: 'Manage 3PL, containers, bills, customs declarations.' },
  'logistic.containers': { vi: 'Container đang quản lý', en: 'Managed Containers' },
  'logistic.bills': { vi: 'Bill / Vận đơn', en: 'Bills / Waybills' },
  'logistic.freeTimeAlert': { vi: 'Cảnh báo quá hạn free time', en: 'Free time overdue alerts' },
  'logistic.rateTitle': { vi: 'Đối soát cước', en: 'Rate Reconciliation' },
  'logistic.rateDesc': { vi: 'Module cước & đối soát theo nhà vận chuyển sẽ kích hoạt sau khi cấu hình tích hợp GHN/GHTK/Viettel Post tại trang Quản trị.', en: 'Carrier rate reconciliation module will activate after configuring GHN/GHTK/Viettel Post integration in Admin.' },

  // Inventory (TonKho)
  'inventory.title': { vi: 'Tồn kho', en: 'Inventory' },
  'inventory.subtitle': { vi: 'Tồn theo kho / vị trí / lot / serial.', en: 'Stock by warehouse / location / lot / serial.' },
  'inventory.searchPlaceholder': { vi: 'Tìm SKU, tên, lot, serial…', en: 'Search SKU, name, lot, serial…' },
  'inventory.allWarehouses': { vi: 'Tất cả kho', en: 'All warehouses' },
  'inventory.belowReorder': { vi: 'Dưới định mức', en: 'Below reorder' },
  'inventory.nearExpiry': { vi: 'Cận date', en: 'Near expiry' },
  'inventory.noData': { vi: 'Chưa có dữ liệu tồn kho.', en: 'No inventory data yet.' },

  // Seed data
  'seed.button': { vi: 'Tạo dữ liệu mẫu', en: 'Load Sample Data' },
  'seed.confirm': { vi: 'Tạo dữ liệu mẫu? Dữ liệu cũ sẽ không bị xoá.', en: 'Load sample data? Existing data will not be removed.' },

  // Roles
  'role.owner': { vi: 'Chủ sở hữu', en: 'Owner' },
  'role.admin': { vi: 'Quản trị viên', en: 'Administrator' },
  'role.ketoankho': { vi: 'Kế toán kho', en: 'Warehouse Accountant' },
  'role.thukho': { vi: 'Thủ kho', en: 'Warehouse Keeper' },
  'role.nhanviensale': { vi: 'Nhân viên Sale', en: 'Sales Staff' },
  'role.khach3pl': { vi: 'Khách 3PL', en: '3PL Client' },
} as const;

export type TranslationKey = keyof typeof dict;

export function t(key: TranslationKey, lang: Lang): string {
  const entry = dict[key];
  return entry?.[lang] ?? key;
}

export { dict };
