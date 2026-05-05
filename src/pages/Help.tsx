import { useState } from 'react';
import { useLang } from '../contexts/LangContext';
import {
  BookOpen, LayoutDashboard, Package, Boxes, Download, Upload, ArrowLeftRight,
  ClipboardList, ShoppingCart, Truck, BarChart3, Settings, Search, Keyboard,
  Shield, Smartphone, Monitor, Globe, Moon, Sun, ChevronDown, ChevronRight,
  CheckCircle2, AlertTriangle, Zap, Database, Users, FileText, HelpCircle,
} from 'lucide-react';
import { SHORTCUTS } from '../lib/useKeyboardShortcuts';

/* ─── Guide content ─────────────────────────────────── */
interface Section {
  id: string;
  icon: any;
  title_vi: string;
  title_en: string;
  content_vi: string[];
  content_en: string[];
  tips_vi?: string[];
  tips_en?: string[];
}

const sections: Section[] = [
  {
    id: 'overview', icon: BookOpen,
    title_vi: 'Tổng quan hệ thống v2.0',
    title_en: 'System Overview v2.0',
    content_vi: [
      'WMS by IVS v2.0 là hệ thống quản lý kho thông minh thế hệ mới, được refactor hoàn toàn với UI/UX hiện đại và bảo mật nâng cao.',
      'Hỗ trợ đầy đủ quy trình: nhập kho, xuất kho, điều chuyển, kiểm kê, quản lý đơn hàng, logistics và báo cáo.',
      'Giao diện song song Desktop/Mobile, role-based UI, và các tính năng mới: Stocktake Wizard, Transaction Locking, Barcode Scanning.',
      'Hệ thống hoạt động trên nền tảng web, tương thích mọi thiết bị. Dữ liệu được đồng bộ realtime qua Firebase Cloud với security rules nâng cao.',
      'Hỗ trợ đa tổ chức (multi-tenant) — mỗi tổ chức có dữ liệu riêng biệt, phân quyền chi tiết theo 6 vai trò.',
    ],
    content_en: [
      'WMS by IVS v2.0 is next-generation smart warehouse management system, completely refactored with modern UI/UX and enhanced security.',
      'Supports full workflows: inbound, outbound, transfer, stocktake, order management, logistics and reporting.',
      'Parallel Desktop/Mobile interface, role-based UI, and new features: Stocktake Wizard, Transaction Locking, Barcode Scanning.',
      'Web-based system compatible with all devices. Real-time data sync via Firebase Cloud with enhanced security rules.',
      'Multi-tenant support — each organization has separate data with detailed permissions across 6 roles.',
    ],
    tips_vi: [
      'Phiên bản v2.0 có UI/UX được thiết kế lại hoàn toàn.',
      'PWA support — cài đặt như app native trên điện thoại.',
      'Firestore offline cache — vẫn đọc được dữ liệu khi mất mạng.',
      'Role-based menus — chỉ hiển thị tính năng phù hợp với vai trò.'
    ],
    tips_en: [
      'Version 2.0 features completely redesigned UI/UX.',
      'PWA support — install as native app on phones.',
      'Firestore offline cache — data readable when offline.',
      'Role-based menus — only shows relevant features for your role.'
    ],
  },
  {
    id: 'dashboard', icon: LayoutDashboard,
    title_vi: 'Tổng quan (Dashboard)',
    title_en: 'Dashboard',
    content_vi: [
      'Hiển thị trạng thái vận hành kho theo thời gian thực.',
      'KPI: Tổng tồn kho, phiếu nhập/xuất hôm nay, cảnh báo (dưới định mức, cận hạn sử dụng).',
      'Biểu đồ nhập/xuất 30 ngày giúp theo dõi xu hướng hoạt động.',
      'Bảng giao dịch gần đây để nhanh chóng kiểm tra phiếu mới nhất.',
    ],
    content_en: [
      'Shows real-time warehouse operation status.',
      'KPIs: Total stock, today\'s inbound/outbound, alerts (below reorder, near expiry).',
      '30-day inbound/outbound chart for trend tracking.',
      'Recent transactions table for quick checks.',
    ],
    tips_vi: ['Nhấn Alt+1 để mở Dashboard nhanh. Dùng Ctrl+Alt+↑/↓ để di chuyển trong menu.'],
    tips_en: ['Press Alt+1 to quickly open Dashboard. Use Ctrl+Alt+↑/↓ to navigate menu.'],
  },
  {
    id: 'products', icon: Package,
    title_vi: 'Hàng hoá (Products)',
    title_en: 'Products',
    content_vi: [
      'Quản lý danh mục SKU: mã hàng, tên, nhóm, đơn vị, giá vốn, barcode, ảnh.',
      'Hỗ trợ import hàng loạt từ file CSV — đặc biệt hữu ích khi khởi tạo dữ liệu.',
      'Chụp ảnh nhập (OCR): chụp bảng kiểm kê trên giấy → hệ thống tự nhận dạng → chuyển thành dữ liệu sản phẩm. Hỗ trợ tiếng Việt.',
      'Xuất CSV toàn bộ danh mục để lưu trữ hoặc chia sẻ.',
      'Tìm kiếm nhanh theo SKU, tên hàng, barcode.',
      'Lọc theo nhóm hàng (category) để dễ dàng quản lý.',
      'Cột "Tồn" hiển thị tổng tồn kho realtime từ tất cả các kho (tự động đồng bộ từ Inventory).',
      'Cột "Nhập" và "Xuất": tổng số lượng đã nhập / đã xuất theo SKU (từ phiếu nhập/xuất + đơn hàng đã giao).',
      'Trạng thái tự động: ACTIVE (Đang bán), LOW_STOCK (Sắp hết, ≤ MinStock), OUT_OF_STOCK (Hết hàng), QUARANTINE (Cách ly), DISCONTINUED (Ngừng bán).',
      'Min Stock: ngưỡng tồn tối thiểu cho cảnh báo "Sắp hết" — tùy chỉnh theo từng SKU.',
      'Bắt buộc HSD: bật cho thực phẩm/dược/hóa chất → khi nhập kho yêu cầu nhập Hạn sử dụng.',
      'Bộ lọc trạng thái: lọc nhanh các SKU đang LOW_STOCK / OUT_OF_STOCK để xử lý.',
    ],
    content_en: [
      'Manage SKU catalog: code, name, category, unit, cost, barcode, image.',
      'Supports bulk import from CSV — especially useful for initial data setup.',
      'Image OCR import: photograph paper count sheets → system auto-detects → converts to product data. Supports Vietnamese.',
      'Export full catalog to CSV for backup or sharing.',
      'Quick search by SKU, product name, barcode.',
      'Filter by category for easy management.',
      'The "Stock" column shows realtime total across all warehouses (auto-synced from Inventory).',
      'Total In / Out columns: aggregate inbound / outbound qty per SKU (from receipts + shipped orders).',
      'Computed status: ACTIVE, LOW_STOCK (≤ MinStock), OUT_OF_STOCK, QUARANTINE, DISCONTINUED — bilingual VI/EN.',
      'Min Stock: per-SKU customizable threshold for the Low Stock alert.',
      'Require Expiry: enable for food/pharma/chemicals → inbound forces Expiry Date entry.',
      'Status filter: quickly find LOW_STOCK / OUT_OF_STOCK SKUs.',
    ],
    tips_vi: ['Nhấn Alt+2 → Hàng hoá. Dùng Ctrl+K để tìm nhanh SKU bất kỳ.', 'OCR: Chụp rõ bảng kẻ, in đậm cho kết quả tốt nhất. Có thể chỉnh sửa trước khi import.'],
    tips_en: ['Press Alt+2 → Products. Use Ctrl+K to quickly find any SKU.', 'OCR: Clear table photos with bold text give best results. You can edit before importing.'],
  },
  {
    id: 'inventory', icon: Boxes,
    title_vi: 'Tồn kho (Inventory)',
    title_en: 'Inventory',
    content_vi: [
      'Xem tồn kho theo kho / vị trí / lot / serial realtime — cột Hạn sử dụng (HSD) ngay cạnh Lot.',
      'Tồn kho tự động cập nhật: nhập +SL, xuất -SL, điều chuyển (-nguồn / +đích), đơn hàng SHIPPED -SL.',
      'Bộ lọc đầy đủ: theo kho, theo nhóm hàng, theo HSD (đã hết hạn / <30 / <60 / <90 ngày), theo khoảng ngày cập nhật.',
      'Banner cảnh báo HSD: hiển thị số lô đã hết hạn và cận hạn ngay đầu trang.',
      'Cột "Cập nhật": thời gian gần nhất (nhập/xuất/chuyển) cho từng dòng tồn.',
      'Cột "Cảnh báo" tự động: Hết hàng (qty=0), Sắp hết (qty ≤ MinStock), Hết hạn, Cận date.',
      'Xuất CSV danh sách tồn theo bộ lọc đang áp dụng.',
    ],
    content_en: [
      'View inventory by warehouse / location / lot / serial in realtime — Expiry Date column right next to Lot.',
      'Inventory auto-updates: inbound +qty, outbound -qty, transfer (-source/+dest), shipped order -qty.',
      'Full filters: by warehouse, by category, by expiry (Expired / <30 / <60 / <90 days), by update-date range.',
      'Expiry alert banner at top: count of expired and near-expiry lots.',
      'Updated-At column: most recent activity (inbound/outbound/transfer) per inventory row.',
      'Auto Alert column: Out of Stock (qty=0), Low Stock (qty ≤ MinStock), Expired, Near Expiry.',
      'Export CSV of filtered inventory.',
    ],
    tips_vi: ['Đỏ = hết / hết hạn, Vàng = sắp hết / 30-60 ngày, Xanh = ổn.', 'Để bật bắt buộc HSD cho thực phẩm/dược/hóa chất, tích "Bắt buộc HSD" trong chi tiết SKU.'],
    tips_en: ['Red = out / expired, Yellow = low / 30-60 days, Green = OK.', 'To enforce expiry for food/pharma/chemicals, tick "Require Expiry" in SKU detail.'],
  },
  {
    id: 'inbound', icon: Download,
    title_vi: 'Nhập kho (Inbound)',
    title_en: 'Inbound',
    content_vi: [
      'Tạo phiếu nhập kho qua 3 bước: Thông tin → Thêm hàng → Xác nhận.',
      'Bước 1: BẮT BUỘC chọn Nhà cung cấp từ danh sách (master data), chọn kho nhận, số hoá đơn, ghi chú.',
      'Bước 2: SkuAutocomplete — gõ SKU/tên/barcode → tự động fill tên + giá vốn. Có Lot và Hạn sử dụng cho từng dòng.',
      'Bước 3: Xác nhận và lưu.',
      '🔗 Khi lưu, hệ thống tự động đồng bộ 4 chiều:',
      '  • Tồn kho (+SL theo lot/HSD nếu có)',
      '  • Hoá đơn mua (PURCHASE) — link transactionId, paymentStatus = UNPAID',
      '  • Công nợ NCC (totalPurchase, outstandingDebt, txnCount, lastPurchaseDate)',
      '  • Audit log đầy đủ với invoiceId',
      '⚠ Bắt buộc NCC từ master data — không cho free-text. Tạo NCC mới ở Đối tác.',
      'Hỗ trợ Import CSV và OCR ảnh chụp.',
    ],
    content_en: [
      'Create inbound receipt in 3 steps: Info → Add items → Confirm.',
      'Step 1: REQUIRED select Supplier from master list, warehouse, invoice number, notes.',
      'Step 2: SkuAutocomplete — type SKU/name/barcode → auto-fill name + cost. Lot and Expiry per row.',
      'Step 3: Review and save.',
      '🔗 On save, system syncs 4-way automatically:',
      '  • Inventory (+qty by lot/expiry if specified)',
      '  • Purchase invoice — links transactionId, paymentStatus = UNPAID',
      '  • Supplier debt (totalPurchase, outstandingDebt, txnCount, lastPurchaseDate)',
      '  • Full audit log with invoiceId',
      '⚠ Supplier must come from master data — no free-text. Add new supplier in Partners.',
      'Supports CSV Import and OCR photo capture.',
    ],
    tips_vi: ['Dùng Import CSV để nhập nhanh hàng trăm dòng cùng lúc.', 'Chụp ảnh: nhấn nút Camera ở bước 2 để OCR bảng kiểm kê.', 'Sản phẩm có cờ "Bắt buộc HSD" sẽ yêu cầu nhập hạn sử dụng.'],
    tips_en: ['Use Import CSV to quickly add hundreds of lines at once.', 'Photo: tap Camera button in step 2 to OCR count sheets.', 'Products flagged "Require Expiry" will mandate expiry date entry.'],
  },
  {
    id: 'outbound', icon: Upload,
    title_vi: 'Xuất kho (Outbound)',
    title_en: 'Outbound',
    content_vi: [
      'Tạo phiếu xuất kho qua 3 bước tương tự phiếu nhập.',
      '🎯 Validation theo Lý do xuất:',
      '  • Bán hàng / Chuyển kho: BẮT BUỘC chọn KH + Carrier từ master data → tạo HĐ bán + công nợ KH',
      '  • Hủy hàng / Hết hạn / Tiêu hao: KHÔNG bắt buộc KH (xuất nội bộ) — chỉ trừ tồn + audit log',
      '  • Trả NCC: Cần Carrier nhưng không bắt buộc KH',
      'Khi chọn lý do "Hủy hàng" hoặc "Hết hạn": ô chọn KH bị disable, banner cảnh báo "Xuất nội bộ".',
      '🔗 Đồng bộ realtime khi lưu:',
      '  • Tồn kho (-SL)',
      '  • Hoá đơn bán (chỉ với Bán hàng) — link transactionId',
      '  • Công nợ KH (totalSpent, outstandingDebt, orderCount, avgOrderValue)',
      '  • Audit log với customerCode/carrierCode/invoiceId',
      'Chiến lược xuất: FEFO (HSD trước), FIFO (nhập trước), Manual.',
      'SkuAutocomplete: chỉ liệt kê SKU có tồn > 0 trong kho đã chọn.',
      '📷 Hỗ trợ chụp ảnh/OCR và Import CSV.',
    ],
    content_en: [
      'Create outbound receipt in 3 steps similar to inbound.',
      '🎯 Validation by reason:',
      '  • Sales / Transfer: REQUIRE Customer + Carrier from master data → create sales invoice + customer debt',
      '  • Damage / Expired / Consumption: NO customer required (internal disposal) — just deduct + audit log',
      '  • Return to Supplier: Need Carrier, no Customer required',
      'When choosing "Damage" or "Expired": Customer field disabled, "Internal disposal" warning shown.',
      '🔗 Realtime sync on save:',
      '  • Inventory (-qty)',
      '  • Sales invoice (Sales reason only) — links transactionId',
      '  • Customer debt (totalSpent, outstandingDebt, orderCount, avgOrderValue)',
      '  • Audit log with customerCode/carrierCode/invoiceId',
      'Pick strategy: FEFO (expiry-first), FIFO (in-first), Manual.',
      'SkuAutocomplete: only lists SKUs with qty > 0 in selected warehouse.',
      '📷 OCR photo capture and CSV import supported.',
    ],
    tips_vi: ['FEFO phù hợp TP/dược phẩm. FIFO cho hàng thông thường.', 'Lý do "Hủy/Hết hạn" — không tạo HĐ bán, chỉ ghi nhận hủy hàng.', 'KH/Carrier phải có sẵn trong Đối tác trước khi tạo phiếu bán.'],
    tips_en: ['FEFO for food/pharma. FIFO for general goods.', '"Damage/Expired" — no sales invoice created, only disposal record.', 'Customer/Carrier must exist in Partners before creating sales receipts.'],
  },
  {
    id: 'transfer', icon: ArrowLeftRight,
    title_vi: 'Điều chuyển (Transfer)',
    title_en: 'Internal Transfer',
    content_vi: [
      'Tạo phiếu điều chuyển hàng giữa các kho nội bộ.',
      'Chọn kho nguồn → hệ thống tự liệt kê SKU có tồn > 0 trong kho đó (dropdown).',
      '⚠ Chặn điều chuyển: Không thể chọn SKU có tồn = 0 hoặc nhập số lượng vượt tồn — hiện cảnh báo trực quan.',
      'Popup xác nhận trước khi thực hiện: hiển thị nguồn/đích, số SKU, tổng đơn vị, người thực hiện.',
      'Lưu đầy đủ: người tạo, người nhận, thời gian tạo/nhận, ghi chú.',
      '🔗 Đồng bộ tồn kho: Tự động trừ kho nguồn + cộng kho đích khi tạo phiếu.',
      'Xem chi tiết phiếu: danh sách hàng chuyển, xác nhận đã nhận hàng.',
    ],
    content_en: [
      'Create transfer receipts between internal warehouses.',
      'Select source warehouse → system lists SKUs with qty > 0 (dropdown).',
      '⚠ Blocked: Cannot select SKUs with qty=0 or enter qty above available — visual warnings shown.',
      'Confirmation popup before commit: source/destination, SKU count, total units, staff.',
      'Full audit: createdBy, receivedBy, timestamps, notes.',
      '🔗 Inventory sync: auto-deducts source + adds destination when created.',
      'View detail: item list, confirm receipt.',
    ],
  },
  {
    id: 'stocktake', icon: ClipboardList,
    title_vi: 'Kiểm kê (Stocktake)',
    title_en: 'Stocktake',
    content_vi: [
      'Giao diện tối ưu cho kiểm kê bằng smartphone — toàn màn hình, nút lớn.',
      'Quét barcode hoặc nhập tay mã hàng.',
      'So sánh tồn hệ thống vs tồn thực tế, hiển thị chênh lệch.',
      'Xác nhận từng dòng: đúng, thiếu, thừa.',
      'Kết thúc → lưu kết quả kiểm kê vào hệ thống.',
    ],
    content_en: [
      'Interface optimized for smartphone stocktaking — fullscreen, large buttons.',
      'Scan barcode or manually enter product code.',
      'Compare system stock vs actual count, show variance.',
      'Confirm each line: correct, short, over.',
      'Finish → save stocktake results to system.',
    ],
    tips_vi: ['Nhấn Alt+7 để mở nhanh. Kiểm kê tốt nhất trên điện thoại nhờ camera quét barcode.'],
    tips_en: ['Press Alt+7 to open quickly. Best done on phone for barcode scanning.'],
  },
  {
    id: 'orders', icon: ShoppingCart,
    title_vi: 'Đơn hàng (Orders)',
    title_en: 'Orders',
    content_vi: [
      'Quản lý đơn hàng bán ra: tạo đơn, theo dõi trạng thái, cập nhật tiến trình.',
      'Trạng thái đơn hàng: Mới → Đang nhặt hàng → Đóng gói → Đã giao vận chuyển → Hoàn tất / Đã huỷ.',
      'Mỗi đơn hàng gồm: khách hàng, địa chỉ, kho xuất, nguồn bán (POS/Shopee/Lazada/TikTok/Website), danh sách hàng, tổng tiền.',
      'Lọc đơn theo trạng thái, tìm kiếm theo mã đơn hoặc tên khách hàng.',
      '🔗 Đồng bộ tồn kho: Khi đơn chuyển sang "Đã giao" (SHIPPED), hệ thống tự động trừ tồn kho từ kho xuất đã chọn. Nếu huỷ đơn từ trạng thái đã giao, tồn kho được hoàn trả tự động.',
    ],
    content_en: [
      'Manage sales orders: create, track status, update progress.',
      'Order statuses: New → Picking → Packing → Shipped → Done / Cancelled.',
      'Each order includes: customer, address, warehouse, source (POS/Shopee/Lazada/TikTok/Website), item list, total amount.',
      'Filter by status, search by order ID or customer name.',
      '🔗 Inventory sync: When order moves to "Shipped", inventory is auto-deducted from the selected warehouse. If cancelled from a shipped state, inventory is auto-restored.',
    ],
    tips_vi: ['Luôn chọn kho xuất khi tạo đơn để đảm bảo tồn kho được cập nhật chính xác.', 'Mọi thay đổi trạng thái đều được ghi audit log.'],
    tips_en: ['Always select a warehouse when creating orders to ensure accurate inventory updates.', 'All status changes are logged in the audit trail.'],
  },
  {
    id: 'partners', icon: Users,
    title_vi: 'Đối tác (Suppliers / Customers / Carriers)',
    title_en: 'Partners',
    content_vi: [
      '3 sub-page master data: Nhà cung cấp · Khách hàng · Đơn vị vận chuyển.',
      '📥 Nhà cung cấp (Suppliers): mã NCC, tên, MST, liên hệ, ngân hàng, hạn mức công nợ, xếp hạng 1-5★, trạng thái (ACTIVE/PAUSED/BLACKLIST). Tự động cập nhật totalPurchase + outstandingDebt khi tạo phiếu nhập.',
      '🛒 Khách hàng (Customers): mã KH, loại (Cá nhân/DN), MST, liên hệ, hạng tự động (NEW/REGULAR/VIP/WHOLESALE) theo tổng chi, hạn mức công nợ, nguồn (POS/Shopee/Lazada/...). Cập nhật totalSpent + orderCount + outstandingDebt khi đơn SHIPPED hoặc tạo phiếu bán.',
      '🚚 Đơn vị vận chuyển (Carriers): mã, tên, loại dịch vụ (Nội địa/Quốc tế/Express/COD/Cold-chain), API URL/key, KPI (onTimeRate, damageRate, avgCost), hợp đồng start/end.',
      'Mỗi master có Drawer chi tiết với tabs: Hồ sơ + Lịch sử giao dịch + Hiệu suất.',
      'Autocomplete khi tạo phiếu Nhập/Xuất/Đơn hàng — gõ mã/tên/SĐT để chọn nhanh.',
      'Strict mode: phiếu Nhập bắt buộc NCC từ list; phiếu Xuất Bán hàng bắt buộc KH+Carrier từ list.',
    ],
    content_en: [
      '3 sub-pages master data: Suppliers · Customers · Carriers.',
      '📥 Suppliers: code, name, tax ID, contact, bank, credit limit, 1-5★ rating, status (ACTIVE/PAUSED/BLACKLIST). Auto-updates totalPurchase + outstandingDebt on inbound.',
      '🛒 Customers: code, type (Individual/Business), tax ID, contact, auto-tier (NEW/REGULAR/VIP/WHOLESALE) by spend, credit limit, source (POS/Shopee/...). Updates totalSpent + orderCount + outstandingDebt on shipped order or sales receipt.',
      '🚚 Carriers: code, name, services (Domestic/Intl/Express/COD/Cold-chain), API URL/key, KPI (onTimeRate, damageRate, avgCost), contract dates.',
      'Each master has detail Drawer with tabs: Profile + Transaction history + Performance.',
      'Autocomplete in Inbound/Outbound/Orders — type code/name/phone for fast pick.',
      'Strict mode: Inbound mandates supplier from list; Sales outbound mandates customer + carrier from list.',
    ],
    tips_vi: ['Tạo NCC/KH/Carrier ở trang Đối tác trước khi tạo phiếu liên quan.', 'Carrier có nút "Test API" để kiểm tra kết nối GHN/GHTK/Viettel Post.'],
    tips_en: ['Create suppliers/customers/carriers in Partners before creating related receipts.', 'Carriers have "Test API" button to verify GHN/GHTK/Viettel Post integration.'],
  },
  {
    id: 'invoices', icon: FileText,
    title_vi: 'Hoá đơn & Công nợ (Invoices & Debt)',
    title_en: 'Invoices & Debt',
    content_vi: [
      '🧾 Hệ thống tự tạo hoá đơn khi có phiếu Nhập (PURCHASE) hoặc Bán (SALES).',
      'Schema: invoiceNumber, type, partnerCode, transactionId, items, total, paidAmount, outstandingAmount, paymentStatus.',
      'Trạng thái thanh toán: UNPAID / PARTIAL / PAID — cập nhật khi ghi nhận thanh toán.',
      '💰 Công nợ aggregate trên đối tác:',
      '  • Supplier.outstandingDebt = Σ outstandingAmount của HĐ mua chưa thanh toán',
      '  • Customer.outstandingDebt = Σ outstandingAmount của HĐ bán chưa thu',
      'Báo cáo riêng cho công nợ: aging buckets (0-30 / 30-60 / 60-90 / >90 ngày).',
    ],
    content_en: [
      '🧾 System auto-creates invoice for each Inbound (PURCHASE) or Sales Outbound (SALES).',
      'Schema: invoiceNumber, type, partnerCode, transactionId, items, total, paidAmount, outstandingAmount, paymentStatus.',
      'Payment status: UNPAID / PARTIAL / PAID — updates on payment record.',
      '💰 Debt aggregated on partner:',
      '  • Supplier.outstandingDebt = Σ outstandingAmount of unpaid purchase invoices',
      '  • Customer.outstandingDebt = Σ outstandingAmount of unpaid sales invoices',
      'Dedicated report with aging buckets (0-30 / 30-60 / 60-90 / 90+ days).',
    ],
  },
  {
    id: 'logistics', icon: Truck,
    title_vi: 'Logistic',
    title_en: 'Logistics',
    content_vi: [
      'Quản lý 3PL, container, bill of lading, tờ khai hải quan.',
      'Tạo lô hàng: số container, loại (20DC/40DC/40HC/20RF/40RF/LCL), hãng tàu, tàu/chuyến.',
      'Thông tin vận tải: cảng đi (POL), cảng đến (POD), ETD, ETA.',
      'Chứng từ: số Bill of Lading, số tờ khai hải quan.',
      'Free-time tracking: theo dõi số ngày free-time, cảnh báo khi còn ≤ 3 ngày hoặc quá hạn.',
      'Trạng thái: Đã book → Đóng hàng → Vận chuyển → Tại cảng → Thông quan → Đã giao.',
    ],
    content_en: [
      'Manage 3PL, containers, bills of lading, customs declarations.',
      'Create shipment: container number, type (20DC/40DC/40HC/20RF/40RF/LCL), shipping line, vessel/voyage.',
      'Shipping info: port of loading (POL), port of discharge (POD), ETD, ETA.',
      'Documents: Bill of Lading number, customs declaration number.',
      'Free-time tracking: monitor free days, alert when ≤ 3 days remaining or overdue.',
      'Statuses: Booked → Loading → In Transit → At Port → Cleared → Delivered.',
    ],
    tips_vi: ['Cảnh báo free-time hiển thị ở KPI cards và trên mỗi container card.'],
    tips_en: ['Free-time alerts show in KPI cards and on each container card.'],
  },
  {
    id: 'reports', icon: BarChart3,
    title_vi: 'Báo cáo (Reports)',
    title_en: 'Reports',
    content_vi: [
      '13 báo cáo CSV theo khoảng ngày — xuất Excel/Google Sheets ngay (UTF-8 BOM cho VN).',
      'Vận hành kho:',
      '  1. Nhập – Xuất – Tồn (NXT) theo SKU',
      '  2. Giá trị tồn kho (giá BQ gia quyền)',
      '  3. Lãi gộp theo SKU',
      '  4. Chi tiết phiếu nhập (kèm NCC)',
      '  5. Chi tiết phiếu xuất (kèm KH + Carrier)',
      '  6. Hàng chậm luân chuyển',
      'Cảnh báo:',
      '  7. Cảnh báo HSD (đã / sắp 30/60/90 ngày)',
      '  8. Tồn dưới định mức (Min Stock)',
      'Đối tác / Tài chính:',
      '  9. Công nợ NCC (totalPurchase, outstandingDebt)',
      '  10. Công nợ KH (tier, totalSpent, outstandingDebt)',
      '  11. Danh sách hoá đơn (HĐ mua + bán, paymentStatus)',
      '  12. Hiệu suất Carrier (onTimeRate, damageRate, avgCost)',
      '  13. Hủy / Hết hạn (xuất nội bộ)',
      'Tất cả báo cáo có cột "Người tạo" để truy vết.',
    ],
    content_en: [
      '13 CSV reports by date range — export Excel/Google Sheets directly (UTF-8 BOM for VN).',
      'Operations:',
      '  1. Inbound-Outbound-Stock (NXT) by SKU',
      '  2. Stock valuation (weighted average)',
      '  3. Gross margin by SKU',
      '  4. Inbound details (with supplier)',
      '  5. Outbound details (with customer + carrier)',
      '  6. Slow-moving items',
      'Alerts:',
      '  7. Expiry alerts (expired / 30/60/90 days)',
      '  8. Below minimum stock',
      'Partners / Finance:',
      '  9. Supplier debt (totalPurchase, outstandingDebt)',
      '  10. Customer debt (tier, totalSpent, outstandingDebt)',
      '  11. Invoice list (purchase + sales, paymentStatus)',
      '  12. Carrier performance (onTimeRate, damageRate, avgCost)',
      '  13. Disposal / Expired (internal)',
      'All reports include "Created by" column for audit.',
    ],
  },
  {
    id: 'admin', icon: Settings,
    title_vi: 'Quản trị (Admin)',
    title_en: 'Administration',
    content_vi: [
      'Chỉ Owner và Admin mới truy cập được trang này.',
      'Quản lý người dùng: tạo tài khoản nội bộ (sub-account) cho nhân viên.',
      'Vai trò: Owner (toàn quyền), Admin, Kế toán kho, Thủ kho, Nhân viên Sale, Khách 3PL.',
      'Quản lý kho: thêm/sửa/tạm ngừng kho hàng.',
      'Thông tin công ty: tên, địa chỉ, MST, điện thoại.',
      'Nhật ký (Audit Log): xem toàn bộ lịch sử thao tác trong hệ thống.',
      'Sao lưu / Khôi phục: xuất toàn bộ dữ liệu ra JSON, nhập lại khi cần.',
    ],
    content_en: [
      'Only Owner and Admin can access this page.',
      'User management: create internal accounts (sub-accounts) for staff.',
      'Roles: Owner (full access), Admin, Warehouse Accountant, Warehouse Keeper, Sales Staff, 3PL Client.',
      'Warehouse management: add/edit/deactivate warehouses.',
      'Company info: name, address, tax ID, phone.',
      'Audit Log: view all system action history.',
      'Backup / Restore: export all data to JSON, import when needed.',
    ],
    tips_vi: ['Tài khoản nội bộ đăng nhập bằng username + mật khẩu, không cần Google.'],
    tips_en: ['Internal accounts login with username + password, no Google needed.'],
  },
  {
    id: 'roles', icon: Shield,
    title_vi: 'Phân quyền & Vai trò',
    title_en: 'Roles & Permissions',
    content_vi: [
      'Owner: Toàn quyền — quản lý tổ chức, người dùng, dữ liệu, xóa.',
      'Admin: Giống Owner nhưng không thể xóa tổ chức hoặc xóa Owner.',
      'Kế toán kho (ketoankho): Xem tất cả, tạo/sửa phiếu nhập xuất, tồn kho, sản phẩm.',
      'Thủ kho (thukho): Tạo/sửa phiếu nhập xuất, kiểm kê, điều chuyển.',
      'Nhân viên Sale (nhanviensale): Xem hàng hoá, tạo/sửa đơn hàng.',
      'Khách 3PL (khach3pl): Chỉ xem — hàng hoá, tồn kho, đơn hàng của mình.',
    ],
    content_en: [
      'Owner: Full access — manage org, users, data, delete.',
      'Admin: Like Owner but cannot delete org or remove Owner.',
      'Warehouse Accountant: View all, create/edit receipts, inventory, products.',
      'Warehouse Keeper: Create/edit receipts, stocktake, transfers.',
      'Sales Staff: View products, create/edit orders.',
      '3PL Client: View only — own products, inventory, orders.',
    ],
  },
  {
    id: 'mobile', icon: Smartphone,
    title_vi: 'Sử dụng trên Mobile',
    title_en: 'Mobile Usage',
    content_vi: [
      'App tối ưu responsive — tự động điều chỉnh giao diện theo kích thước màn hình.',
      'Thanh bottom bar: 4 chức năng thường dùng nhất (Kiểm kê, Nhập, Xuất, Tạo).',
      'Menu sidebar: nhấn icon ☰ ở góc trái để mở.',
      'Tìm kiếm: nhấn icon kính lúp trên topbar.',
      'Kiểm kê: giao diện toàn màn hình, tối ưu cho quét barcode bằng camera.',
      'PWA: Có thể "Add to Home Screen" để mở như app native.',
    ],
    content_en: [
      'App is fully responsive — auto-adjusts layout to screen size.',
      'Bottom bar: 4 most-used functions (Stocktake, Inbound, Outbound, Create).',
      'Sidebar menu: tap ☰ icon at top-left to open.',
      'Search: tap magnifying glass icon on topbar.',
      'Stocktake: fullscreen interface optimized for barcode scanning.',
      'PWA: Can "Add to Home Screen" to open like a native app.',
    ],
  },
  {
    id: 'data', icon: Database,
    title_vi: 'Dữ liệu & Sao lưu',
    title_en: 'Data & Backup',
    content_vi: [
      'Dữ liệu lưu trên Firebase Cloud — an toàn, mã hoá, đồng bộ realtime.',
      'Sao lưu (Export): Quản trị → tab Sao lưu → "Xuất dữ liệu" → file JSON.',
      'Khôi phục (Import): Quản trị → tab Sao lưu → chọn file JSON → "Khôi phục".',
      'Bản sao lưu bao gồm: hàng hoá, kho, tồn kho, phiếu nhập/xuất, đơn hàng, điều chuyển, kiểm kê, container, audit log.',
      'Khuyến nghị: sao lưu định kỳ hàng tuần, lưu file ở nơi an toàn.',
    ],
    content_en: [
      'Data stored on Firebase Cloud — secure, encrypted, realtime sync.',
      'Backup (Export): Admin → Backup tab → "Export Data" → JSON file.',
      'Restore (Import): Admin → Backup tab → select JSON file → "Restore".',
      'Backup includes: products, warehouses, inventory, receipts, orders, transfers, stocktakes, containers, audit logs.',
      'Recommendation: backup weekly, store files in a safe location.',
    ],
  },
  {
    id: 'ui-improvements', icon: Monitor,
    title_vi: 'Cải tiến Giao diện (UI/UX v2.0)',
    title_en: 'UI/UX Improvements (v2.0)',
    content_vi: [
      'Giao diện được thiết kế lại theo hướng song song Desktop và Mobile.',
      'Role-based UI: Menu và tính năng tự động ẩn/hiện theo vai trò người dùng.',
      'Dashboard mới: Hiển thị thống kê theo từng kho với biểu đồ trực quan.',
      'Form validation: Kiểm tra dữ liệu đầu vào realtime với thông báo lỗi tiếng Việt.',
      'Locked transactions: Chỉnh sửa các phiếu đã khóa chỉ cho phép cập nhật ghi chú.',
      'Error handling: Thông báo lỗi thân thiện, dễ hiểu với người dùng Việt.',
      'Responsive design: Tối ưu hoàn hảo trên mọi kích thước màn hình.',
    ],
    content_en: [
      'Redesigned interface with parallel Desktop and Mobile support.',
      'Role-based UI: Menu and features auto-hide/show based on user role.',
      'New Dashboard: Warehouse-specific statistics with intuitive charts.',
      'Form validation: Real-time input validation with Vietnamese error messages.',
      'Locked transactions: Locked receipts only allow note updates.',
      'Error handling: User-friendly, easy-to-understand error messages.',
      'Responsive design: Perfectly optimized for all screen sizes.',
    ],
    tips_vi: [
      'Menu sẽ tự động điều chỉnh theo vai trò của bạn.',
      'Các lỗi được hiển thị bằng tiếng Việt để dễ hiểu.',
      'Giao diện mobile được tối ưu với bottom bar tiện lợi.'
    ],
    tips_en: [
      'Menu automatically adjusts to your role.',
      'Errors are displayed in Vietnamese for better understanding.',
      'Mobile interface optimized with convenient bottom bar.'
    ],
  },
  {
    id: 'security', icon: Shield,
    title_vi: 'Bảo mật & Phân quyền',
    title_en: 'Security & Permissions',
    content_vi: [
      'Firestore Security Rules: Bảo vệ dữ liệu ở tầng database với các quy tắc nghiêm ngặt.',
      'Role-based Access Control (RBAC): Phân quyền chi tiết theo 6 vai trò.',
      'Org-level isolation: Mỗi tổ chức có dữ liệu hoàn toàn riêng biệt.',
      'Audit logging: Mọi thao tác đều được ghi lại với timestamp và user info.',
      'Field-level security: Một số trường quan trọng không thể sửa sau khi tạo.',
      'Permission inheritance: Vai trò con tự động kế thừa quyền của vai trò cha.',
    ],
    content_en: [
      'Firestore Security Rules: Data protection at database level with strict rules.',
      'Role-based Access Control (RBAC): Detailed permissions across 6 roles.',
      'Org-level isolation: Each organization has completely separate data.',
      'Audit logging: All actions recorded with timestamp and user info.',
      'Field-level security: Some critical fields cannot be edited after creation.',
      'Permission inheritance: Child roles automatically inherit parent role permissions.',
    ],
    tips_vi: [
      'Owner có toàn quyền, Admin gần như toàn quyền nhưng không thể xóa tổ chức.',
      'Audit log không thể sửa/xóa - đảm bảo tính minh bạch tuyệt đối.',
      'Dữ liệu được mã hóa và bảo vệ bởi Firebase Security Rules.'
    ],
    tips_en: [
      'Owner has full access, Admin has near-full access but cannot delete organization.',
      'Audit logs cannot be edited/deleted - ensuring absolute transparency.',
      'Data is encrypted and protected by Firebase Security Rules.'
    ],
  },
  {
    id: 'new-features', icon: Zap,
    title_vi: 'Tính năng Mới v2.0',
    title_en: 'New Features v2.0',
    content_vi: [
      'Stocktake Wizard: Quy trình 3 bước (chọn kho → quét hàng → báo cáo chênh lệch).',
      'Transaction Locking: Khóa các phiếu quan trọng để tránh chỉnh sửa sai sót.',
      'Barcode Scanning: Quét barcode bằng camera điện thoại cho tốc độ nhập liệu nhanh.',
      'Advanced Search: Tìm kiếm toàn bộ hệ thống với Ctrl+K.',
      'Real-time Notifications: Thông báo tức thì cho các tác vụ quan trọng.',
      'Enhanced Product Management: Tab thông tin và giá theo vai trò.',
      'Warehouse-based Analytics: Thống kê chi tiết theo từng kho.',
      'Mobile-First Design: Giao diện tối ưu hoàn hảo cho thiết bị di động.',
    ],
    content_en: [
      'Stocktake Wizard: 3-step process (select warehouse → scan items → variance report).',
      'Transaction Locking: Lock important receipts to prevent accidental edits.',
      'Barcode Scanning: Scan barcodes with phone camera for fast data entry.',
      'Advanced Search: System-wide search with Ctrl+K.',
      'Real-time Notifications: Instant notifications for important tasks.',
      'Enhanced Product Management: Info and pricing tabs by role.',
      'Warehouse-based Analytics: Detailed statistics per warehouse.',
      'Mobile-First Design: Perfectly optimized interface for mobile devices.',
    ],
    tips_vi: [
      'Sử dụng Ctrl+K để tìm kiếm nhanh bất cứ thứ gì.',
      'Stocktake Wizard hoạt động tốt nhất trên điện thoại.',
      'Các phiếu đã khóa sẽ hiển thị icon 🔒 để nhận biết.'
    ],
    tips_en: [
      'Use Ctrl+K to quickly search for anything.',
      'Stocktake Wizard works best on mobile phones.',
      'Locked receipts show 🔒 icon for easy identification.'
    ],
  },
];

/* ─── Component ─────────────────────────────────────── */
export default function Help() {
  const { lang, t } = useLang();
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    sections.forEach((s) => { init[s.id] = true; });
    return init;
  });

  const toggle = (id: string) => setExpanded((p) => ({ ...p, [id]: !p[id] }));
  const expandAll = () => setExpanded(() => {
    const m: Record<string, boolean> = {};
    sections.forEach((s) => { m[s.id] = true; });
    return m;
  });
  const collapseAll = () => setExpanded(() => {
    const m: Record<string, boolean> = {};
    sections.forEach((s) => { m[s.id] = false; });
    return m;
  });

  return (
    <div className="page-container max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <header>
        <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-primary" />
          {lang === 'vi' ? 'Trợ giúp & Hướng dẫn' : 'Help & User Guide'}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {lang === 'vi'
            ? 'Hướng dẫn đầy đủ các tính năng của WMS by IVS — hệ thống quản lý kho thông minh.'
            : 'Complete guide to all features of WMS by IVS — smart warehouse management system.'}
        </p>
      </header>

      {/* Quick nav */}
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold">{lang === 'vi' ? 'Mục lục' : 'Table of Contents'}</h2>
          <div className="flex gap-2">
            <button onClick={expandAll} className="text-xs text-primary hover:underline">{lang === 'vi' ? 'Mở hết' : 'Expand all'}</button>
            <span className="text-muted-foreground">|</span>
            <button onClick={collapseAll} className="text-xs text-primary hover:underline">{lang === 'vi' ? 'Thu gọn' : 'Collapse all'}</button>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5">
          {sections.map((s) => {
            const Icon = s.icon;
            return (
              <a
                key={s.id}
                href={`#help-${s.id}`}
                className="flex items-center gap-2 px-2 py-1.5 rounded-md text-xs hover:bg-muted/50 transition-colors"
                onClick={(e) => {
                  e.preventDefault();
                  setExpanded((p) => ({ ...p, [s.id]: true }));
                  document.getElementById(`help-${s.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                <Icon className="h-3.5 w-3.5 text-primary shrink-0" />
                <span className="truncate">{lang === 'vi' ? s.title_vi : s.title_en}</span>
              </a>
            );
          })}
        </div>
      </div>

      {/* Keyboard shortcuts summary */}
      <div className="bg-card border border-border rounded-lg p-4">
        <h2 className="text-sm font-semibold inline-flex items-center gap-2 mb-3">
          <Keyboard className="h-4 w-4 text-primary" />
          {lang === 'vi' ? 'Phím tắt thường dùng' : 'Common Keyboard Shortcuts'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5">
          {SHORTCUTS.filter((s) => s.category !== 'actions' && !(s.keys.includes('?') && s.keys.length === 1)).slice(0, 11).map((s, i) => (
            <div key={i} className="flex items-center justify-between py-1 text-xs">
              <span className="text-foreground/80">{lang === 'vi' ? s.label_vi : s.label_en}</span>
              <div className="flex items-center gap-0.5 shrink-0 ml-2">
                {s.keys.map((k, j) => (
                  <span key={j}>
                    {j > 0 && <span className="text-muted-foreground mx-0.5">+</span>}
                    <kbd className="inline-block min-w-[20px] text-center text-[10px] font-mono bg-muted px-1 py-0.5 rounded border border-border">
                      {k}
                    </kbd>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground mt-3">
          {lang === 'vi'
            ? 'Nhấn ? hoặc Ctrl+/ bất kỳ lúc nào để xem đầy đủ danh sách phím tắt.'
            : 'Press ? or Ctrl+/ anytime to see full keyboard shortcuts list.'}
        </p>
      </div>

      {/* Sections */}
      <div className="space-y-3">
        {sections.map((s) => {
          const Icon = s.icon;
          const isOpen = expanded[s.id];
          const content = lang === 'vi' ? s.content_vi : s.content_en;
          const tips = lang === 'vi' ? s.tips_vi : s.tips_en;

          return (
            <div key={s.id} id={`help-${s.id}`} className="bg-card border border-border rounded-lg overflow-hidden scroll-mt-20">
              <button
                onClick={() => toggle(s.id)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors"
              >
                <Icon className="h-5 w-5 text-primary shrink-0" />
                <span className="flex-1 font-semibold text-sm">{lang === 'vi' ? s.title_vi : s.title_en}</span>
                {isOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
              </button>
              {isOpen && (
                <div className="px-4 pb-4 pt-0 space-y-2">
                  <ul className="space-y-1.5">
                    {content.map((line, i) => (
                      <li key={i} className="flex gap-2 text-sm text-foreground/90">
                        <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                  {tips && tips.length > 0 && (
                    <div className="mt-3 bg-primary/5 border border-primary/10 rounded-md p-3 space-y-1.5">
                      <div className="text-xs font-semibold text-primary inline-flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5" />
                        {lang === 'vi' ? 'Mẹo' : 'Tips'}
                      </div>
                      {tips.map((tip, i) => (
                        <p key={i} className="text-xs text-foreground/80 pl-5">• {tip}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* FAQ */}
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <h2 className="text-sm font-semibold inline-flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-primary" />
          {lang === 'vi' ? 'Câu hỏi thường gặp (FAQ)' : 'Frequently Asked Questions'}
        </h2>
        <FAQ
          q_vi="Quên mật khẩu tài khoản nội bộ?"
          q_en="Forgot internal account password?"
          a_vi="Liên hệ Owner hoặc Admin để reset mật khẩu từ trang Quản trị → Người dùng."
          a_en="Contact Owner or Admin to reset password from Admin → Users page."
        />
        <FAQ
          q_vi="Dữ liệu có bị mất khi mất mạng không?"
          q_en="Will data be lost when offline?"
          a_vi="Không. Firestore có offline cache — dữ liệu tạo khi mất mạng sẽ tự động đồng bộ khi có mạng trở lại."
          a_en="No. Firestore has offline cache — data created offline will auto-sync when back online."
        />
        <FAQ
          q_vi="Ai có thể xem Audit Log?"
          q_en="Who can view Audit Log?"
          a_vi="Tất cả thành viên trong tổ chức đều có thể đọc. Nhưng audit log không thể sửa hoặc xoá — đảm bảo tính minh bạch."
          a_en="All org members can read. Audit logs cannot be edited or deleted — ensuring transparency."
        />
        <FAQ
          q_vi="Cài đặt app trên điện thoại như thế nào?"
          q_en="How to install app on phone?"
          a_vi="Mở web app trên Chrome → nhấn ⋮ menu → 'Thêm vào Màn hình chính' (Add to Home Screen). App sẽ hoạt động như ứng dụng native."
          a_en="Open web app in Chrome → tap ⋮ menu → 'Add to Home Screen'. App will work like a native application."
        />
        <FAQ
          q_vi="Container bị quá hạn free-time, phải làm gì?"
          q_en="Container free-time expired, what to do?"
          a_vi="Liên hệ hãng tàu / forwarder ngay để tránh phát sinh phí lưu container. Kiểm tra trạng thái thông quan tại trang Logistic."
          a_en="Contact shipping line / forwarder immediately to avoid detention charges. Check customs clearance status in Logistics page."
        />
        <FAQ
          q_vi="Làm thế nào để khóa một phiếu giao dịch?"
          q_en="How to lock a transaction receipt?"
          a_vi="Mở phiếu chi tiết → nhấn nút 🔒 Khóa. Phiếu đã khóa chỉ cho phép cập nhật ghi chú, không thể sửa các trường khác."
          a_en="Open receipt details → press 🔒 Lock button. Locked receipts only allow note updates, other fields cannot be edited."
        />
        <FAQ
          q_vi="Tại sao tôi không thấy một số menu?"
          q_en="Why can't I see some menus?"
          a_vi="Menu được hiển thị theo vai trò của bạn. Liên hệ Admin hoặc Owner để được cấp quyền truy cập các tính năng cần thiết."
          a_en="Menus are displayed based on your role. Contact Admin or Owner to get permissions for required features."
        />
        <FAQ
          q_vi="Làm thế nào để sử dụng Stocktake Wizard?"
          q_en="How to use Stocktake Wizard?"
          a_vi="Vào Kiểm kê → chọn kho → quét barcode hoặc nhập mã hàng → nhập số lượng thực tế → hoàn tất để xem báo cáo chênh lệch."
          a_en="Go to Stocktake → select warehouse → scan barcode or enter product code → enter actual quantity → finish to see variance report."
        />
        <FAQ
          q_vi="Làm sao để tìm kiếm nhanh trong hệ thống?"
          q_en="How to search quickly in the system?"
          a_vi="Nhấn Ctrl+K bất kỳ lúc nào để mở hộp tìm kiếm toàn cầu. Tìm kiếm theo SKU, tên sản phẩm, mã phiếu, tên khách hàng."
          a_en="Press Ctrl+K anytime to open global search box. Search by SKU, product name, receipt code, customer name."
        />
      </div>

      {/* Support */}
      <div className="bg-card border border-border rounded-lg p-4">
        <h2 className="text-sm font-semibold inline-flex items-center gap-2 mb-3">
          <HelpCircle className="h-4 w-4 text-primary" />
          {lang === 'vi' ? 'Hỗ trợ kỹ thuật' : 'Technical Support'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <h3 className="font-medium mb-2">{lang === 'vi' ? 'Liên hệ' : 'Contact'}</h3>
            <div className="space-y-1 text-xs text-foreground/80">
              <p>📧 Email: support@ivsacademy.edu.vn</p>
              <p>🌐 Website: ivsacademy.edu.vn</p>
              <p>💬 Zalo: zalo.me/nmt5555789</p>
            </div>
          </div>
          <div>
            <h3 className="font-medium mb-2">{lang === 'vi' ? 'Giờ làm việc' : 'Business Hours'}</h3>
            <div className="space-y-1 text-xs text-foreground/80">
              <p>{lang === 'vi' ? 'Thứ 2 - Thứ 6: 8:00 - 18:00' : 'Mon - Fri: 8:00 AM - 6:00 PM'}</p>
              <p>{lang === 'vi' ? 'Thứ 7: 8:00 - 12:00' : 'Sat: 8:00 AM - 12:00 PM'}</p>
              <p>{lang === 'vi' ? 'Chủ nhật & Nghỉ lễ: Nghỉ' : 'Sun & Holidays: Closed'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-xs text-muted-foreground py-4">
        WMS by IVS — {lang === 'vi' ? 'Phiên bản' : 'Version'} 2.0 — {lang === 'vi' ? 'Cập nhật' : 'Updated'} 2026-05-04
      </div>
    </div>
  );
}

function FAQ({ q_vi, q_en, a_vi, a_en }: { q_vi: string; q_en: string; a_vi: string; a_en: string }) {
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border last:border-0 pb-2 last:pb-0">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center gap-2 text-left py-1 text-sm font-medium hover:text-primary transition-colors">
        {open ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
        {lang === 'vi' ? q_vi : q_en}
      </button>
      {open && (
        <p className="text-sm text-foreground/80 pl-6 pb-1">{lang === 'vi' ? a_vi : a_en}</p>
      )}
    </div>
  );
}
