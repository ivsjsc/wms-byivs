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
  'nav.receipts': { vi: 'Phiếu nhập/xuất', en: 'Receipts' },
  'nav.transfer': { vi: 'Điều chuyển', en: 'Transfer' },
  'nav.stocktake': { vi: 'Kiểm kê', en: 'Stocktake' },
  'nav.orders': { vi: 'Đơn hàng', en: 'Orders' },
  'nav.logistics': { vi: 'Logistic', en: 'Logistics' },
  'nav.reports': { vi: 'Báo cáo', en: 'Reports' },
  'nav.partners': { vi: 'Đối tác', en: 'Partners' },
  'nav.suppliers': { vi: 'Nhà cung cấp', en: 'Suppliers' },
  'nav.customers': { vi: 'Khách hàng', en: 'Customers' },
  'nav.carriers': { vi: 'Đơn vị vận chuyển', en: 'Carriers' },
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

  // Status (Product / Stock)
  'status.active': { vi: 'Đang bán', en: 'Active' },
  'status.discontinued': { vi: 'Ngừng bán', en: 'Discontinued' },
  'status.quarantine': { vi: 'Cách ly', en: 'Quarantine' },
  'status.lowStock': { vi: 'Sắp hết', en: 'Low Stock' },
  'status.outOfStock': { vi: 'Hết hàng', en: 'Out of Stock' },
  'status.expired': { vi: 'Đã hết hạn', en: 'Expired' },
  'status.nearExpiry': { vi: 'Cận hạn', en: 'Near expiry' },

  // Product extra
  'product.minStock': { vi: 'Tồn tối thiểu', en: 'Min Stock' },
  'product.minStockHelp': { vi: 'Cảnh báo khi tồn ≤ ngưỡng này', en: 'Alert when stock ≤ this threshold' },
  'product.requireExpiry': { vi: 'Bắt buộc nhập HSD', en: 'Require Expiry Date' },
  'product.requireExpiryHelp': { vi: 'Bật cho thực phẩm, dược phẩm, hóa chất', en: 'Enable for food, pharma, chemicals' },
  'product.totalIn': { vi: 'Tổng nhập', en: 'Total In' },
  'product.totalOut': { vi: 'Tổng xuất', en: 'Total Out' },
  'product.unit': { vi: 'Đơn vị', en: 'Unit' },
  'product.category': { vi: 'Nhóm', en: 'Category' },
  'product.qty': { vi: 'Tồn', en: 'Stock' },

  // Inventory extra
  'inventory.expiry': { vi: 'Hạn sử dụng', en: 'Expiry Date' },
  'inventory.lot': { vi: 'Lô', en: 'Lot' },
  'inventory.bin': { vi: 'Vị trí', en: 'Bin' },
  'inventory.staff': { vi: 'Nhân viên', en: 'Staff' },
  'inventory.lastUpdate': { vi: 'Cập nhật', en: 'Last Update' },
  'inventory.allCategories': { vi: 'Tất cả nhóm', en: 'All Categories' },
  'inventory.allStatuses': { vi: 'Tất cả trạng thái', en: 'All Statuses' },
  'inventory.filterByDate': { vi: 'Lọc theo ngày', en: 'Filter by Date' },
  'inventory.dateFrom': { vi: 'Từ ngày', en: 'From' },
  'inventory.dateTo': { vi: 'Đến ngày', en: 'To' },
  'inventory.expiryAlert': { vi: 'Cảnh báo HSD', en: 'Expiry Alerts' },
  'inventory.expired': { vi: 'Đã hết hạn', en: 'Expired' },
  'inventory.expiry30': { vi: '< 30 ngày', en: '< 30 days' },
  'inventory.expiry60': { vi: '< 60 ngày', en: '< 60 days' },
  'inventory.expiry90': { vi: '< 90 ngày', en: '< 90 days' },

  // Transfer extra
  'transfer.blockedZeroQty': { vi: 'Không thể chuyển — Tồn kho = 0', en: 'Cannot transfer — Stock = 0' },
  'transfer.availableQty': { vi: 'Tồn hiện có', en: 'Available Stock' },
  'transfer.confirmTitle': { vi: 'Xác nhận điều chuyển', en: 'Confirm Transfer' },
  'transfer.confirmText': { vi: 'Xác nhận chuyển hàng giữa các kho?', en: 'Confirm transferring goods between warehouses?' },
  'transfer.staff': { vi: 'Người thực hiện', en: 'Performed By' },

  // Stocktake result
  'stocktake.match': { vi: 'Khớp', en: 'Match' },
  'stocktake.over': { vi: 'Thừa', en: 'Over' },
  'stocktake.short': { vi: 'Thiếu', en: 'Short' },
  'stocktake.staff': { vi: 'Nhân viên kiểm', en: 'Counted By' },
  'stocktake.countedAt': { vi: 'Thời điểm kiểm', en: 'Counted At' },

  // Inbound expiry
  'inbound.expiry': { vi: 'Hạn sử dụng', en: 'Expiry Date' },
  'inbound.lot': { vi: 'Lô', en: 'Lot' },
  'inbound.expiryRequired': { vi: 'Sản phẩm này yêu cầu HSD', en: 'This product requires Expiry Date' },

  // Common extras
  'common.confirm': { vi: 'Xác nhận', en: 'Confirm' },
  'common.warning': { vi: 'Cảnh báo', en: 'Warning' },
  'common.search': { vi: 'Tìm kiếm', en: 'Search' },
  'common.filter': { vi: 'Bộ lọc', en: 'Filter' },
  'common.all': { vi: 'Tất cả', en: 'All' },
  'common.staff': { vi: 'Nhân viên', en: 'Staff' },
  'common.location': { vi: 'Địa điểm', en: 'Location' },
  'common.timestamp': { vi: 'Thời gian', en: 'Timestamp' },

  // Suppliers
  'supplier.title': { vi: 'Nhà cung cấp', en: 'Suppliers' },
  'supplier.add': { vi: 'Thêm NCC', en: 'Add Supplier' },
  'supplier.code': { vi: 'Mã NCC', en: 'Supplier Code' },
  'supplier.name': { vi: 'Tên NCC', en: 'Supplier Name' },
  'supplier.legalName': { vi: 'Tên pháp lý', en: 'Legal Name' },
  'supplier.taxId': { vi: 'Mã số thuế', en: 'Tax ID' },
  'supplier.contactPerson': { vi: 'Người liên hệ', en: 'Contact Person' },
  'supplier.paymentTerms': { vi: 'Điều khoản thanh toán', en: 'Payment Terms' },
  'supplier.creditLimit': { vi: 'Hạn mức công nợ', en: 'Credit Limit' },
  'supplier.rating': { vi: 'Xếp hạng', en: 'Rating' },
  'supplier.status.active': { vi: 'Đang hợp tác', en: 'Active' },
  'supplier.status.paused': { vi: 'Tạm dừng', en: 'Paused' },
  'supplier.status.blacklist': { vi: 'Ngưng / Blacklist', en: 'Blacklist' },
  'supplier.totalPurchase': { vi: 'Tổng nhập', en: 'Total Purchase' },
  'supplier.lastPurchase': { vi: 'Lần nhập cuối', en: 'Last Purchase' },
  'supplier.history': { vi: 'Lịch sử giao dịch', en: 'Transaction History' },
  'supplier.products': { vi: 'Sản phẩm cung cấp', en: 'Products Supplied' },
  'supplier.bank': { vi: 'Ngân hàng', en: 'Bank' },
  'supplier.bankAccount': { vi: 'Số tài khoản', en: 'Account No.' },

  // Customers
  'customer.title': { vi: 'Khách hàng', en: 'Customers' },
  'customer.add': { vi: 'Thêm KH', en: 'Add Customer' },
  'customer.code': { vi: 'Mã KH', en: 'Customer Code' },
  'customer.name': { vi: 'Tên KH', en: 'Name' },
  'customer.type': { vi: 'Loại KH', en: 'Type' },
  'customer.type.individual': { vi: 'Cá nhân', en: 'Individual' },
  'customer.type.business': { vi: 'Doanh nghiệp', en: 'Business' },
  'customer.tier': { vi: 'Hạng', en: 'Tier' },
  'customer.tier.vip': { vi: 'VIP', en: 'VIP' },
  'customer.tier.regular': { vi: 'Thường', en: 'Regular' },
  'customer.tier.new': { vi: 'Mới', en: 'New' },
  'customer.tier.wholesale': { vi: 'Sỉ', en: 'Wholesale' },
  'customer.source': { vi: 'Nguồn', en: 'Source' },
  'customer.totalSpent': { vi: 'Tổng chi', en: 'Total Spent' },
  'customer.orderCount': { vi: 'Số đơn', en: 'Orders' },
  'customer.avgOrderValue': { vi: 'Đơn trung bình', en: 'Avg Order' },
  'customer.debt': { vi: 'Công nợ', en: 'Outstanding' },
  'customer.creditLimit': { vi: 'Hạn mức', en: 'Credit Limit' },
  'customer.lastOrder': { vi: 'Đơn gần nhất', en: 'Last Order' },
  'customer.history': { vi: 'Lịch sử đơn hàng', en: 'Order History' },
  'customer.status.active': { vi: 'Đang hoạt động', en: 'Active' },
  'customer.status.inactive': { vi: 'Tạm ngưng', en: 'Inactive' },
  'customer.status.blocked': { vi: 'Đã chặn', en: 'Blocked' },

  // Carriers
  'carrier.title': { vi: 'Đơn vị vận chuyển', en: 'Carriers' },
  'carrier.add': { vi: 'Thêm carrier', en: 'Add Carrier' },
  'carrier.code': { vi: 'Mã', en: 'Code' },
  'carrier.name': { vi: 'Tên', en: 'Name' },
  'carrier.serviceTypes': { vi: 'Loại dịch vụ', en: 'Service Types' },
  'carrier.service.domestic': { vi: 'Nội địa', en: 'Domestic' },
  'carrier.service.international': { vi: 'Quốc tế', en: 'International' },
  'carrier.service.express': { vi: 'Hỏa tốc', en: 'Express' },
  'carrier.service.standard': { vi: 'Thường', en: 'Standard' },
  'carrier.service.cod': { vi: 'COD', en: 'COD' },
  'carrier.service.coldChain': { vi: 'Kho lạnh', en: 'Cold Chain' },
  'carrier.shipments': { vi: 'Lô hàng', en: 'Shipments' },
  'carrier.onTimeRate': { vi: 'Đúng hạn', en: 'On-Time' },
  'carrier.damageRate': { vi: 'Hư hỏng', en: 'Damage' },
  'carrier.avgCost': { vi: 'Chi phí TB', en: 'Avg Cost' },
  'carrier.avgDeliveryDays': { vi: 'Số ngày TB', en: 'Avg Days' },
  'carrier.contractStart': { vi: 'Bắt đầu HĐ', en: 'Contract Start' },
  'carrier.contractEnd': { vi: 'Kết thúc HĐ', en: 'Contract End' },
  'carrier.apiUrl': { vi: 'API URL', en: 'API URL' },
  'carrier.apiKey': { vi: 'API Key', en: 'API Key' },
  'carrier.trackingTpl': { vi: 'Mẫu URL tracking', en: 'Tracking URL Template' },
  'carrier.status.active': { vi: 'Đang hoạt động', en: 'Active' },
  'carrier.status.paused': { vi: 'Tạm dừng', en: 'Paused' },
  'carrier.status.terminated': { vi: 'Chấm dứt', en: 'Terminated' },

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
