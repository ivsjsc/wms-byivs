# 📦 WMS Pro – Hệ thống Quản lý Kho Bãi & Logistics Tổng Hợp
> Nền tảng quản lý kho đa mô hình (bán lẻ, 3PL, sản xuất, fulfillment, XNK), thiết kế chuẩn Việt Nam.  
> **Stack**: React + TypeScript + Vite | TailwindCSS | PWA Offline | Firebase (Auth, Firestore Gen2, Storage, Hosting, Functions)

---

## Kiểm tra một giao dịch kho

Khi hai nhân viên cùng cập nhật tồn kho, hệ thống cần kiểm tra quyền thao tác và giữ số lượng nhất quán. Có thể đọc các bộ kiểm thử theo thứ tự sau.

1. [Phân quyền theo tổ chức](tests/backend/authorization/rbac-tenant.qa.test.mjs) — ai được phép thao tác?
2. [Xử lý đồng thời](tests/backend/concurrency/concurrency.qa.test.mjs) — điều gì xảy ra khi hai yêu cầu đến cùng lúc?
3. [Toàn vẹn dữ liệu](tests/backend/data-integrity/integrity-recovery.qa.test.mjs) — sau giao dịch cần đối chiếu những gì?

## 🎯 Tổng quan & Phạm vi
- **Một nền tảng, mọi mô hình kho**: kho thường, kho lạnh, kho ngoại quan, fulfillment center, 3PL
- **Linh hoạt định danh hàng**: SKU số lượng, Lot/Date, Serial/IMEI, HS Code, CO/CQ (bật/tắt theo cấu hình `org`)
- **Đăng nhập**: Google Sign-In cho chủ tài khoản (Owner) + tạo tài khoản nội bộ `username` + mật khẩu để phân quyền
- **Hosting**: `asia-southeast1` (Singapore), tuân thủ lưu trữ dữ liệu khu vực
- **Triết lý UI**: Desktop để vận hành khối lượng lớn | Mobile để quét & xác nhận nhanh | Nhất quán thuật ngữ Việt Nam

---

## ⚙️ Kiến trúc & Công nghệ
| Lớp | Công nghệ |
|-----|-----------|
| Frontend | React 18 + TypeScript + Vite, TailwindCSS, React Router, React Query, PWA Workbox |
| Backend | Firebase Cloud Functions (Gen2, Node 20), Firebase Auth, Cloud Firestore, Cloud Storage |
| Hosting | Firebase Hosting (CDN, Custom Domain, Auto SSL, Rollback) |
| Tích hợp | GHN/GHTK/Viettel Post API, Webhook sàn TMĐT, Import VNACCS/VCIS, E-invoice (MISA/Viettel) |
| Offline | Firebase Local Cache + IndexedDB sync queue, conflict resolution (last-write-wins + audit) |

---

## 🔐 Đăng nhập & Phân quyền
### Luồng xác thực
1. **Owner** đăng nhập bằng Google → Hệ thống tự động tạo `Organization` & gán role `owner`
2. **Owner/Admin** tạo tài khoản nội bộ: `username` + `password` → Gán `orgId`, `role`, `warehouseAccess[]`
3. **Multi-org support**: Một Google account có thể quản lý nhiều `orgId` (chọn khi đăng nhập)

### Mô hình RBAC
| Vai trò | Quyền hạn cốt lõi |
|---------|------------------|
| `owner` | Thanh toán, xóa org, toàn quyền cấu hình & dữ liệu |
| `admin` | Cấu hình kho, người dùng, danh mục, in ấn, tích hợp |
| `ketoankho` | Xem giá vốn, phiếu NX, báo cáo thuế, đối soát ngân hàng |
| `thukho` | Tạo/duyệt phiếu nhập/xuất/chuyển, kiểm kê, điều vị trí |
| `nhanviensale` | Tạo đơn xuất, xem tồn realtime, tracking đơn hàng |
| `khach3pl` | Chỉ xem tồn & lịch sử đơn của `customerId` được gán |

> 🔒 Quyền kiểm soát thực thi tại **Firestore Security Rules** + **Frontend Route Guards** + **2FA** (cho thao tác nhạy cảm).

---

## � Development Setup

### Prerequisites
- Node.js 18+
- npm or yarn
- Firebase CLI (`npm install -g firebase-tools`)
- Git

### Local Development

1. **Clone repository**
   ```bash
   git clone <repository-url>
   cd wms-byivs
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment setup**
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your Firebase configuration
   ```

4. **Start development server**
   ```bash
   npm run dev
   # Application runs on http://localhost:3000
   ```

### Testing

#### Firestore Rules Testing
```bash
# Run Firestore rules tests (5 critical test cases)
npm run test:rules

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:ci
```

#### Test Cases Coverage
The Firestore rules tests cover:
1. ✅ Organization member access control
2. ✅ Required orgId field validation  
3. ✅ Transaction orgId immutability
4. ✅ Locked transaction field restrictions
5. ✅ Non-member access denial

#### Linting
```bash
npm run lint
```

### Build & Deploy

#### Local Build
```bash
npm run build
npm run preview
```

#### Production Deploy (CI/CD)
The application uses GitHub Actions for automated deployment:

1. **Push to main branch** triggers:
   - Firestore rules testing
   - Application build
   - Firebase Hosting deployment
   - Firestore rules deployment

2. **Setup required secrets** in GitHub repository:
   - `FIREBASE_TOKEN`: Firebase CI token
   - `FIREBASE_SERVICE_ACCOUNT`: Service account JSON

#### Manual Deploy
```bash
# Deploy to Firebase Hosting
firebase deploy --only hosting

# Deploy Firestore Rules
firebase deploy --only firestore:rules
```

---

## 📋 Merge Process & Checklist

### Before Merging to Main

1. **Create feature branch**
   ```bash
   git checkout -b feat/your-feature-name
   ```

2. **Development requirements**
   - [ ] All new components use role-based permissions
   - [ ] Form validation includes orgId injection
   - [ ] Error messages are user-friendly
   - [ ] UI respects locked transaction states
   - [ ] Code follows existing patterns

3. **Testing requirements**
   - [ ] `npm run test:rules` passes 100%
   - [ ] `npm run lint` shows no errors
   - [ ] `npm run build` succeeds
   - [ ] Manual testing of new features

4. **Commit requirements**
   - Use conventional commits: `feat:`, `fix:`, `docs:`, etc.
   - Include issue number if applicable
   - Keep commits focused and atomic

### Pull Request Process

1. **Create PR** from feature branch to `main`
2. **CI checks** must pass:
   - Firestore rules tests
   - Build verification
   - Lint checks
3. **Code review** by at least one team member
4. **Merge** only after all checks pass

### Post-Merge

1. **Deployment** happens automatically via GitHub Actions
2. **Monitor** deployment status
3. **Verify** functionality on production
4. **Tag release** if needed

---

## �📋 Danh sách Trang & Tính năng Cốt lõi
| Route | Chức năng | Ghi chú nghiệp vụ |
|-------|-----------|-------------------|
| `/login` | Google SSO, đăng nhập username, chọn org | Card giữa màn hình, nhớ org lần cuối |
| `/dashboard` | KPI tồn kho, đơn chờ, cảnh báo date/định mức, biểu đồ NX 30 ngày, top hàng chậm luân chuyển | Widget kéo-thả, lưu layout cá nhân |
| `/hang-hoa` | CRUD SKU, barcode, nhóm, đơn vị quy đổi, bật serial/lot/HS | Import Excel, in tem, lịch sử biến động giá |
| `/ton-kho` | Tồn theo kho/vị trí/lot/serial, tìm kiếm toàn cục (Ctrl+K) | Cảnh báo dưới/định mức, cận date |
| `/nhap-kho` | 3 bước: thông tin → thêm hàng → xác nhận | Hỗ trợ scan serial, tính landed cost, đính kèm tờ khai/hóa đơn |
| `/xuat-kho` | Chọn khách/lý do/kho, FIFO/FEFO hoặc chỉ định serial | Chặn xuất âm, in phiếu, tạo vận đơn 1 click |
| `/dieu-chuyen` | Chuyển kho nội bộ, trạng thái `Đang chuyển` → `Đã nhận` | Quét xác nhận tại kho đích, log vị trí trung gian |
| `/kiem-ke` | Tạo phiên theo kho/khu vực, mobile quét liên tục | So sánh auto, tạo phiếu điều chỉnh chênh lệch, khóa kỳ kê |
| `/don-hang` | Đồng bộ Shopee/Lazada/TikTok/WooCommerce, gom đơn, picking list | Trừ tồn tức thời, gán trạng thái `Đang nhặt` → `Đóng gói` |
| `/logistic` | Quản lý 3PL, container, bill, tờ khai hải quan (tùy bật) | Tính cước, đối soát, alert quá hạn free time |
| `/bao-cao` | NXT theo kho/lot/serial, giá trị kho, lãi gộp, thuế GTGT | Export Excel chuẩn kế toán VN, schedule gửi email |
| `/quan-tri` | Người dùng, nhật ký hoạt động, mẫu in, danh mục kho/vị trí/NCC/KH | Phân quyền đến từng kho, backup/restore config |

---

## 🗃️ Mô hình Dữ liệu Firestore
```
/organizations/{orgId}
  ├── /users/{uid}                 // Google users: { email, role, orgs[] }
  ├── /subAccounts/{username}      // { uid, passwordHash, role, warehouseAccess[], createdBy }
  ├── /warehouses/{whId}           // { name, zones[], type: 'regular' | 'cold' | 'bonded', status }
  ├── /products/{sku}              // { name, barcode, unit, category, hsCode?, serialMode?, lots: [], status }
  │     ├── /lots/{lotId}          // { qty, expiry, cost, origin }
  │     └── /serials/{serialId}    // { status, warrantyEnd, location, lastTx }
  ├── /transactions/{txnId}        // { type: IN|OUT|ADJ|TRF, items[], warehouse, date, attachments[], status }
  ├── /orders/{orderId}            // { source, customer, items[], status, tracking, syncErrors }
  └── /auditLogs/{logId}           // { userId, action, collection, docId, timestamp, metadata, immutable: true }
```
> 💡 Dùng **compound indexes** cho `(orgId + sku + status)`, `(orgId + txnType + date)`. Tắt `realtime listeners` khi không cần thiết để giảm đọc Firestore.

---

## 🇻🇳 Tuân thủ & Tích hợp Đặc thù
- ✅ Định dạng ngày `dd/mm/yyyy`, giờ `24h`, số `1.234.567`, tiền `15.000.000 ₫`
- ✅ In phiếu khổ A5/A4 có MST, địa chỉ, chữ ký số, QR tra cứu
- ✅ Nhật ký bất biến, không thể sửa/xóa sau khi `LOCKED`, phục vụ kiểm toán & thanh tra thuế
- ✅ Tuân thủ Nghị định 13/2023/NĐ-CP: cho phép export/xóa dữ liệu người dùng theo yêu cầu
- ✅ Tích hợp sẵn template E-invoice, C/O Form D/E/VK, HS Code auto-suggest (database nội bộ cập nhật hàng quý)

---

## 🚀 Triển khai & Quick Start
```bash
# 1. Chuẩn bị môi trường
git clone <repo> && cd wms-pro
npm install
cp .env.example .env.local

# 2. Cấu hình Firebase
# Mở file firebase-applet-config.json và cấu hình với project thực tế của bạn
firebase login && firebase use <project-id>

# 3. Chạy dev & emulator
npm run dev

# 4. Deploy production
npm run build
firebase deploy --only hosting,firestore:rules,storage
```

---

## ⚠️ Lưu ý Cập nhật Production
- Đã loại bỏ toàn bộ **dữ liệu mẫu (mock data)**. Các Component hiện tại đang kết nối với `useState([])` và chờ tích hợp `onSnapshot`/`getDocs` từ Firebase Firestore.
- Khi triển khai, đảm bảo đã thay thế hoàn toàn cấu hình tại `firebase-applet-config.json` bằng Config của Production.
- Cấu hình Authentication trên Firebase Console phải bật ít nhất `Google Sign-In`.

### 🔒 Firebase Security Rules (Rút gọn cốt lõi)
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /organizations/{orgId}/{document=**} {
      allow read, write: if request.auth != null && 
                           resource.data.orgId == orgId &&
                           request.auth.token.role in get(/databases/$(database)/documents/organizations/$(orgId)/users/$(request.auth.uid)).data.permissions;
    }
    match /organizations/{orgId}/auditLogs/{logId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update, delete: if false; // Immutable
    }
  }
}
```
