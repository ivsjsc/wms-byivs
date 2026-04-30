# 🎨 UI/UX Design System – WMS Pro
> **Triết lý**: Rõ ràng trước đẹp. Người kho cần thấy đúng số lượng, đúng vị trí trong ≤ 2 giây.  
> Desktop để vận hành khối lượng lớn | Mobile để quét & xác nhận nhanh | Nhất quán tiếng Việt.

---

## 🎨 1. Design Tokens
| Loại | Giá trị | Ghi chú |
|------|---------|---------|
| **Primary** | `#2563EB` | Nút chính, link, focus ring |
| **Success** | `#16A34A` | Hoàn thành, đủ tồn, đã thông quan |
| **Warning** | `#EA580C` | Cận date, dưới định mức, chờ xử lý |
| **Danger** | `#DC2626` | Hết hạn, lỗi hệ thống, từ chối, xuất âm |
| **Text Primary** | `#111827` | Nội dung chính, tiêu đề |
| **Background** | `#F9FAFB` | Nền app, card nội dung |

### Typography
- Font: `Inter, system-ui, sans-serif`
- Base: `14px`, line-height `20px`
- Heading: `18px semibold` | Page Title: `24px bold`
- **Số liệu kho**: `font-variant-numeric: tabular-nums` để thẳng cột
- Monospace: `13px` cho Serial, HS Code, Tracking ID

### Spacing & Radius
- Grid base: `4px`
- Card padding: `16px` | Gap nội dung: `12px`
- Border radius: `8px` (card), `6px` (input/button), `full` (avatar/badge)

---

## 🖥️ 2. Layout & Navigation
### Desktop (≥1024px)
- **Sidebar trái**: `248px`, cố định, thu nhỏ bằng icon. Menu: Dashboard, Hàng hóa, Tồn kho, Nhập, Xuất, Kiểm kê, Báo cáo, Quản trị
- **Topbar**: Chọn kho | Tìm kiếm toàn cục `Ctrl+K` | Thông báo | Avatar menu
- **Nội dung**: Bảng dữ liệu header sticky, filter bar cố định trên, phân trang dưới cùng
- **Drawer**: Chi tiết hàng/phiếu mở bên phải, không reload trang

### Mobile (≤767px)
- **Bottom bar 4 mục**: `Quét` | `Nhập` | `Xuất` | `Thêm`
- **Màn hình chính**: Camera quét chiếm 70% màn hình, overlay hướng dẫn
- **Form**: 1 cột, label trên, nút hành động cố định dưới (sticky)
- **Offline banner**: `📡 Chế độ ngoại tuyến – Dữ liệu sẽ đồng bộ khi có mạng` (màu warning, ghim trên cùng)

---

## 📄 3. Hướng dẫn UX theo Trang
| Trang | Quy tắc UX |
|-------|------------|
| `/login` | Card giữa màn hình, logo trên, nút Google (trắng viền) → nút username (xám nhạt) → link quên mật khẩu |
| `/dashboard` | 4 thẻ KPI đầu trang (grid) → 2 biểu đồ (NX 30 ngày, top tồn) → Danh sách cảnh báo sticky phải |
| `/hang-hoa` | Bảng: ảnh `40px`, mã, tên, tồn, vị trí. Hover row highlight. Drawer chi tiết mở phải, tab `Thông tin / Lịch sử / Serial` |
| `/nhap-kho` `/xuat-kho` | 3 bước rõ ràng (Stepper). Thêm hàng bằng quét hoặc tìm. Hiển thị realtime `Đã quét: 12/50`. Tổng tiền sticky dưới |
| `/kiem-ke` (mobile) | Toàn màn hình camera. Counter lớn ở trên. Beep `✅` khi đúng, rung `❌` khi sai. Nút `Bỏ qua` & `Xác nhận` to, dễ chạm |

---

## 🧩 4. Component Standards
| Component | Quy tắc |
|-----------|---------|
| **Input** | Viền `#D1D5DB`, focus ring `--primary`, lỗi `--danger` + text giải thích ngay dưới |
| **Button** | Primary: `#2563EB` + chữ trắng. Height: `36px` (desktop), `48px` (mobile). Loading: spinner inline, disable hover |
| **Tag trạng thái** | Nền nhạt 10%, chữ đậm cùng tone. Ví dụ: `bg-green-50 text-green-700` |
| **Toast** | Desktop: góc phải trên. Mobile: ghim dưới, slide-up. Tự tắt `3s` (success/info), manual close (error/warning) |
| **Table** | Header sticky, zebra rows, checkbox bulk action left, actions right. Empty: icon kho + nút `+ Tạo mới` |

---

## 🔄 5. Trạng thái & Phản hồi Hệ thống
| Trạng thái | UI Pattern |
|------------|------------|
| `Loading` | Skeleton dòng bảng, disable form, text `⏳ Đang tải dữ liệu...` |
| `Syncing` | Topbar indicator `🔄 Đồng bộ...`, badge đếm hàng chờ trong queue |
| `Offline` | Banner warning, nút `📥 Đồng bộ ngay` khi mạng trở lại, retry animation |
| `Error` | Alert đỏ cụ thể (VD: `Không thể kết nối Firestore. Kiểm tra mạng.`), nút `Thử lại` |
| `Success` | Toast xanh + row highlight `2s`, cập nhật counter ngay lập tức |

---

## 🇻🇳 6. Chuẩn Việt Nam & In ấn
- 📅 Ngày: `dd/mm/yyyy` | Giờ: `HH:mm` (24h)
- 🔢 Số: `1.234.567` (dấu chấm phân cách nghìn)
- 💰 Tiền: `15.000.000 ₫` (ký hiệu sau số, không cách)
- 🖨️ In phiếu: Khổ A5/A4, header có Logo, MST, Địa chỉ, QR tra cứu, chữ ký số (nếu có)
- 📖 Thuật ngữ: `Phiếu nhập` / `Phiếu xuất` / `Điều chuyển` / `Kiểm kê` / `Giá vốn bình quân`

---

## 🧪 7. Checklist Kiểm thử UI/UX (Acceptance)
| Kịch bản | Tiêu chí đạt |
|----------|--------------|
| **Desktop Table** | 5.000 dòng render < 1.5s, filter/search real-time < 300ms, scroll mượt |
| **Mobile Scan** | Camera mở < 1s, nhận diện QR mờ/góc, feedback beep/rung, fallback nhập tay |
| **Offline Flow** | Tạo 3 phiếu nhập khi mất mạng → kết nối lại → sync thành công, không trùng ID |
| **Permission** | Login `thukho` → không thấy nút `Xóa user`/`Sửa giá vốn`, API trả `403` nếu ép gọi |
| **Print** | In phiếu A5 trên Chrome/Firefox, đúng lề, QR quét được, MST hiển thị rõ |
