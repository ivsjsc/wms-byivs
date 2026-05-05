# 📋 Bản Thiết Kế UX/UI - Quản Lý Đối Tác WMS by IVS

## 📌 Tổng Quan

**Mục tiêu**: Xây dựng giao diện quản trị đối tác hiện đại, trực quan, tối ưu cho cả desktop và mobile.

**Phạm vi**: Nhà cung cấp, Khách hàng, Đơn vị vận chuyển.

**Nguyên tắc cốt lõi**:
- Automation-first: Tự động hóa các quy trình quản lý
- Responsive-first: Tối ưu cho mọi thiết bị
- User-centric: Tập trung vào trải nghiệm người dùng
- Data-driven: Hiển thị thông tin quan trọng một cách trực quan

---

## 🏭 1. Trang Nhà Cung Cấp (/admin/suppliers)

### 1.1 Layout Tổng Thể

```
┌─────────────────────────────────────────────────────────────┐
│  Sidebar (Desktop) / Hamburger (Mobile)                     │
├─────────────────────────────────────────────────────────────┤
│  Breadcrumb: Trang chủ > Đối tác > Nhà cung cấp            │
├─────────────────────────────────────────────────────────────┤
│  Header: "Quản lý Nhà Cung Cấp" + Button "Thêm NCC"        │
├─────────────────────────────────────────────────────────────┤
│  KPI Cards (3 cards)                                         │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐                    │
│  │  Total   │ │  Active  │ │ Inactive │                    │
│  │  156     │ │   142    │ │    14    │                    │
│  └──────────┘ └──────────┘ └──────────┘                    │
├─────────────────────────────────────────────────────────────┤
│  Search & Filters Bar                                       │
│  [Search Input] [Status Filter] [Reset]                    │
├─────────────────────────────────────────────────────────────┤
│  VirtualTable (Danh sách NCC)                               │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Mã │ Tên │ SĐT │ Email │ Mã thuế │ Trạng thái │ Thao tác││
│  │ NCC001 │ ABC │ ... │ ... │ ... │ ✅ Active │ [View]    ││
│  │ NCC002 │ XYZ │ ... │ ... │ ... │ ⏸️ Inactive│ [View]   ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### 1.2 Dashboard KPI Cards

**Card 1: Tổng số NCC**
- Icon: `Users` (Lucide)
- Value: Số lượng tổng
- Color: Blue-600
- **Lợi ích**: Tổng quan nhanh về quy mô mạng lưới NCC

**Card 2: NCC Active**
- Icon: `CheckCircle` (Lucide)
- Value: Số lượng active
- Color: Green-600
- **Lợi ích**: Nhận diện NCC đang hoạt động để ưu tiên hợp tác

**Card 3: NCC Inactive**
- Icon: `AlertCircle` (Lucide)
- Value: Số lượng inactive
- Color: Yellow-600
- **Lợi ích**: Cảnh báo NCC cần review hoặc kích hoạt lại

### 1.3 Search & Filters

**Search Input** (Multi-field search):
- Placeholder: "Tìm theo tên, mã, SĐT, email, mã thuế..."
- Icon: `Search` (Lucide)
- Debounce: 300ms
- **Lợi ích**: Tìm kiếm nhanh, không cần chọn field cụ thể

**Status Filter** (Dropdown):
- Options: All, Active, Inactive, Blocked
- Default: All
- Badge hiển thị số lượng mỗi trạng thái
- **Lợi ích**: Lọc nhanh theo trạng thái hoạt động

**Reset Button**:
- Xóa tất cả filters
- **Lợi ích**: Reset nhanh về trạng thái ban đầu

### 1.4 VirtualTable Columns

| Cột | Width | Alignment | Description |
|-----|-------|-----------|-------------|
| Mã NCC | 100px | Left | Mã định danh NCC (NCC001, NCC002...) |
| Tên | 200px | Left | Tên nhà cung cấp |
| SĐT | 120px | Left | Số điện thoại liên hệ |
| Email | 180px | Left | Email liên hệ |
| Mã thuế | 120px | Left | Mã số thuế |
| Trạng thái | 100px | Center | Badge: Active (Green), Inactive (Yellow), Blocked (Red) |
| Thao tác | 100px | Center | Buttons: View, Edit, Delete |

**Features**:
- Virtual scrolling cho performance với dữ liệu lớn
- Sortable columns (click header)
- Row hover effect
- Checkbox selection (bulk actions)
- **Lợi ích**: Hiển thị dữ liệu hiệu quả, dễ tương tác

### 1.5 Drawer Chi Tiết NCC

**Layout**:
```
┌─────────────────────────────────────────────────────────────┐
│  Header: "Chi tiết Nhà Cung Cấp"                            │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Avatar │ NCC001 - ABC Trading Co., Ltd                   ││
│  │        │ ✅ Active | Created: 01/01/2025                ││
│  └─────────────────────────────────────────────────────────┘│
├─────────────────────────────────────────────────────────────┤
│  Tabs: [Thông tin] [Lịch sử giao dịch] [Sản phẩm]           │
├─────────────────────────────────────────────────────────────┤
│  Tab Content (Dynamic)                                      │
└─────────────────────────────────────────────────────────────┘
```

**Tab 1: Thông tin**
- Form fields:
  - Mã NCC (Auto-generated, read-only)
  - Tên NCC (Required)
  - SĐT (Required, format validation)
  - Email (Required, email validation)
  - Mã thuế (Optional)
  - Địa chỉ (Multi-line)
  - Người liên hệ (Name, Position, Phone)
  - Ghi chú (Multi-line)
- Actions: Save, Cancel
- **Lợi ích**: Quản lý thông tin NCC đầy đủ, dễ dàng cập nhật

**Tab 2: Lịch sử giao dịch**
- Timeline view:
  - Nhập kho (Import receipts)
  - Đơn hàng (Purchase orders)
  - Thanh toán (Payments)
- Filters: Date range, Transaction type
- Summary: Tổng giá trị giao dịch, số lần giao dịch
- **Lợi ích**: Theo dõi lịch sử hợp tác, đánh giá uy tín NCC

**Tab 3: Sản phẩm**
- Table: Sản phẩm từ NCC
- Columns: Mã SP, Tên, Danh mục, Giá nhập, Số lần nhập
- Actions: View details, Import history
- **Lợi ích**: Quản lý sản phẩm theo NCC, dễ dàng truy xuất nguồn gốc

### 1.6 Responsive Behavior

**Desktop (≥1024px)**:
- Sidebar fixed left (250px)
- Table full width
- Drawer: 600px width, slide from right

**Tablet (768px - 1023px)**:
- Sidebar collapsible
- Table horizontal scroll
- Drawer: 500px width

**Mobile (<768px)**:
- Hamburger menu
- Table: Card view (stack columns)
- Drawer: Full screen
- KPI Cards: Stack vertically

---

## 👥 2. Trang Khách Hàng (/admin/customers)

### 2.1 Layout Tổng Thể

```
┌─────────────────────────────────────────────────────────────┐
│  Sidebar / Hamburger                                        │
├─────────────────────────────────────────────────────────────┤
│  Breadcrumb: Trang chủ > Đối tác > Khách hàng              │
├─────────────────────────────────────────────────────────────┤
│  Header: "Quản lý Khách Hàng" + Button "Thêm KH"           │
├─────────────────────────────────────────────────────────────┤
│  KPI Cards (4 cards)                                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐      │
│  │  Total   │ │ Individual│ │ Business │ │  Platinum│      │
│  │  2,345   │ │  1,890   │ │   455    │ │    23    │      │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘      │
├─────────────────────────────────────────────────────────────┤
│  Search & Filters Bar                                       │
│  [Search] [Status] [Tier] [Type] [Reset]                   │
├─────────────────────────────────────────────────────────────┤
│  VirtualTable (Danh sách KH)                                │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Mã │ Tên │ SĐT │ Email │ Loại │ Tier │ Công nợ │ Trạng thái│ Thao tác│
│  │ KH001 │ Nguyễn │ ... │ ... │ Cá nhân │ Silver │ 5,000,000 │ ✅ Active │ [View]│
│  │ KH002 │ ABC Corp │ ... │ ... │ Doanh nghiệp │ Gold │ 12,000,000 │ ✅ Active │ [View]│
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Dashboard KPI Cards

**Card 1: Tổng số KH**
- Icon: `Users` (Lucide)
- Value: Tổng số khách hàng
- Color: Blue-600
- **Lợi ích**: Tổng quan quy mô khách hàng

**Card 2: Cá nhân**
- Icon: `User` (Lucide)
- Value: Số lượng khách cá nhân
- Color: Green-600
- **Lợi ích**: Phân loại khách hàng để chiến lược marketing

**Card 3: Doanh nghiệp**
- Icon: `Building` (Lucide)
- Value: Số lượng khách doanh nghiệp
- Color: Purple-600
- **Lợi ích**: Nhận diện khách B2B để ưu tiên chăm sóc

**Card 4: Platinum Tier**
- Icon: `Crown` (Lucide)
- Value: Số lượng khách Platinum
- Color: Amber-600
- **Lợi ích**: Xác định khách VIP để ưu tiên dịch vụ

### 2.3 Customer Tiers

**Tier System** (Color-coded):
- Bronze: Gray-500
- Silver: Slate-400
- Gold: Yellow-500
- Platinum: Amber-500

**Tier Criteria**:
- Bronze: < 10 triệu VNĐ tổng chi tiêu
- Silver: 10 - 50 triệu VNĐ
- Gold: 50 - 200 triệu VNĐ
- Platinum: > 200 triệu VNĐ

**Lợi ích**: Phân loại khách hàng để chiến lược chăm sóc phù hợp

### 2.4 VirtualTable Columns

| Cột | Width | Alignment | Description |
|-----|-------|-----------|-------------|
| Mã KH | 100px | Left | Mã định danh (KH001, KH002...) |
| Tên | 180px | Left | Tên khách hàng |
| SĐT | 120px | Left | Số điện thoại |
| Email | 180px | Left | Email |
| Loại | 100px | Center | Badge: Cá nhân, Doanh nghiệp |
| Tier | 80px | Center | Badge: Bronze, Silver, Gold, Platinum |
| Công nợ | 120px | Right | Số tiền công nợ (format: 5,000,000 ₫) |
| Trạng thái | 100px | Center | Badge: Active, Inactive, Blocked |
| Thao tác | 100px | Center | Buttons: View, Edit, Delete |

### 2.5 Drawer Chi Tiết KH

**Layout**:
```
┌─────────────────────────────────────────────────────────────┐
│  Header: "Chi tiết Khách Hàng"                              │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Avatar │ KH001 - Nguyễn Văn A                            ││
│  │        │ 🥇 Gold Tier | Cá nhân | ✅ Active              ││
│  │        │ Tổng chi tiêu: 85,000,000 ₫ | Công nợ: 5,000,000 ₫││
│  └─────────────────────────────────────────────────────────┘│
├─────────────────────────────────────────────────────────────┤
│  Tabs: [Hồ sơ] [Đơn hàng] [Công nợ] [Hoạt động]            │
├─────────────────────────────────────────────────────────────┤
│  Tab Content (Dynamic)                                      │
└─────────────────────────────────────────────────────────────┘
```

**Tab 1: Hồ sơ**
- Form fields:
  - Mã KH (Auto-generated, read-only)
  - Tên KH (Required)
  - Loại KH (Dropdown: Cá nhân, Doanh nghiệp)
  - SĐT (Required, format validation)
  - Email (Required, email validation)
  - Địa chỉ (Multi-line)
  - Mã số thuế (Nếu là Doanh nghiệp)
  - Ghi chú (Multi-line)
- Actions: Save, Cancel
- **Lợi ích**: Quản lý thông tin khách hàng đầy đủ

**Tab 2: Đơn hàng**
- Table: Lịch sử đơn hàng
- Columns: Mã ĐH, Ngày đặt, Trạng thái, Tổng tiền, Trạng thái thanh toán
- Filters: Date range, Status
- Summary: Tổng số đơn, tổng giá trị, đơn hoàn thành
- **Lợi ích**: Theo dõi lịch sử mua hàng, phân tích hành vi

**Tab 3: Công nợ**
- Cards:
  - Tổng công nợ: 5,000,000 ₫
  - Đã thanh toán: 80,000,000 ₫
  - Quá hạn: 0 ₫
- Table: Chi tiết công nợ
- Columns: Mã ĐH, Ngày, Số tiền, Hạn thanh toán, Trạng thái
- Actions: Gửi nhắc nhở, Thanh toán
- **Lợi ích**: Quản lý công nợ, giảm thiểu rủi ro

**Tab 4: Hoạt động**
- Timeline:
  - Đăng ký tài khoản
  - Đặt đơn hàng đầu tiên
  - Nâng tier
  - Đánh giá sản phẩm
- Filters: Activity type, Date range
- **Lợi ích**: Theo dõi hành vi khách hàng, cá nhân hóa trải nghiệm

### 2.6 Responsive Behavior

**Desktop (≥1024px)**:
- Sidebar fixed left (250px)
- Table full width
- Drawer: 700px width

**Tablet (768px - 1023px)**:
- Sidebar collapsible
- Table horizontal scroll
- Drawer: 600px width

**Mobile (<768px)**:
- Hamburger menu
- Table: Card view
- Drawer: Full screen
- KPI Cards: Stack (2x2 grid)

---

## 🚚 3. Trang Đơn Vị Vận Chuyển (/admin/carriers)

### 3.1 Layout Tổng Thể

```
┌─────────────────────────────────────────────────────────────┐
│  Sidebar / Hamburger                                        │
├─────────────────────────────────────────────────────────────┤
│  Breadcrumb: Trang chủ > Đối tác > Đơn vị vận chuyển        │
├─────────────────────────────────────────────────────────────┤
│  Header: "Quản lý Đơn Vị Vận Chuyển" + Button "Thêm Carrier"│
├─────────────────────────────────────────────────────────────┤
│  KPI Cards (4 cards)                                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐      │
│  │  Total   │ │  Active  │ │ On-time  │ │ Avg Cost │      │
│  │    12    │ │    10    │ │   94.5%  │ │  25,000  │      │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘      │
├─────────────────────────────────────────────────────────────┤
│  Search & Filters Bar                                       │
│  [Search] [Status] [Service Type] [Reset]                  │
├─────────────────────────────────────────────────────────────┤
│  VirtualTable (Danh sách Carriers)                          │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Mã │ Tên │ Tên viết tắt │ SĐT │ Email │ Loại DV │ Tỷ lệ đúng hạn │ Chi phí TB │ Trạng thái │ Thao tác│
│  │ CR001 │ GHN │ GHN │ ... │ ... │ Nhanh │ 95.2% │ 22,000 ₫ │ ✅ Active │ [View]│
│  │ CR002 │ GHTK │ GHTK │ ... │ ... │ Tiết kiệm │ 93.8% │ 18,000 ₫ │ ✅ Active │ [View]│
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### 3.2 Dashboard KPI Cards

**Card 1: Tổng số Carriers**
- Icon: `Truck` (Lucide)
- Value: Tổng số đơn vị vận chuyển
- Color: Blue-600
- **Lợi ích**: Tổng quan mạng lưới vận chuyển

**Card 2: Đang hoạt động**
- Icon: `CheckCircle` (Lucide)
- Value: Số lượng active
- Color: Green-600
- **Lợi ích**: Nhận diện carriers sẵn sàng phục vụ

**Card 3: Tỷ lệ đúng hạn trung bình**
- Icon: `Clock` (Lucide)
- Value: % (ví dụ: 94.5%)
- Color: Blue-600
- **Lợi ích**: Đánh giá hiệu suất vận chuyển

**Card 4: Chi phí trung bình**
- Icon: `DollarSign` (Lucide)
- Value: VNĐ/đơn (ví dụ: 25,000 ₫)
- Color: Green-600
- **Lợi ích**: So sánh chi phí giữa các carriers

### 3.3 Service Types

**Loại dịch vụ** (Color-coded):
- Nhanh: Blue-500
- Tiết kiệm: Green-500
- Hỏa tốc: Red-500
- Quốc tế: Purple-500

**Lợi ích**: Phân loại dịch vụ để khách hàng lựa chọn phù hợp

### 3.4 VirtualTable Columns

| Cột | Width | Alignment | Description |
|-----|-------|-----------|-------------|
| Mã Carrier | 100px | Left | Mã định danh (CR001, CR002...) |
| Tên | 180px | Left | Tên đầy đủ đơn vị vận chuyển |
| Tên viết tắt | 80px | Center | Tên viết tắt (GHN, GHTK...) |
| SĐT | 120px | Left | Số điện thoại |
| Email | 180px | Left | Email |
| Loại dịch vụ | 120px | Center | Badge: Nhanh, Tiết kiệm, Hỏa tốc, Quốc tế |
| Tỷ lệ đúng hạn | 120px | Center | % với color coding (≥90% Green, 80-90% Yellow, <80% Red) |
| Chi phí TB | 120px | Right | VNĐ/đơn |
| Trạng thái | 100px | Center | Badge: Active, Paused, Terminated |
| Thao tác | 100px | Center | Buttons: View, Edit, Delete |

### 3.5 Drawer Chi Tiết Carrier

**Layout**:
```
┌─────────────────────────────────────────────────────────────┐
│  Header: "Chi tiết Đơn Vị Vận Chuyển"                       │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Avatar │ CR001 - Giao Hàng Nhanh (GHN)                  ││
│  │        │ 🚚 Nhanh | ✅ Active                            ││
│  │        │ Tỷ lệ đúng hạn: 95.2% | Chi phí TB: 22,000 ₫   ││
│  └─────────────────────────────────────────────────────────┘│
├─────────────────────────────────────────────────────────────┤
│  Tabs: [Hồ sơ] [Hiệu suất] [Tích hợp] [Lịch sử]            │
├─────────────────────────────────────────────────────────────┤
│  Tab Content (Dynamic)                                      │
└─────────────────────────────────────────────────────────────┘
```

**Tab 1: Hồ sơ**
- Form fields:
  - Mã Carrier (Auto-generated, read-only)
  - Tên Carrier (Required)
  - Tên viết tắt (Required, max 10 chars)
  - SĐT (Required, format validation)
  - Email (Required, email validation)
  - Loại dịch vụ (Dropdown: Nhanh, Tiết kiệm, Hỏa tốc, Quốc tế)
  - Địa chỉ kho (Multi-line)
  - Ghi chú (Multi-line)
- Actions: Save, Cancel
- **Lợi ích**: Quản lý thông tin carrier đầy đủ

**Tab 2: Hiệu suất**
- Cards:
  - Tỷ lệ đúng hạn: 95.2% (Chart: Line graph 7 ngày)
  - Tổng đơn vận chuyển: 12,345 đơn
  - Thời gian giao TB: 2.5 ngày
  - Số đơn hủy: 23 đơn (0.19%)
- Table: Chi tiết hiệu suất
- Columns: Ngày, Số đơn, Đúng hạn, Quá hạn, Hủy
- Filters: Date range
- **Lợi ích**: Đánh giá hiệu suất, ra quyết định chọn carrier

**Tab 3: Tích hợp**
- API Configuration:
  - API Key (Masked: ••••••••••••••••••••)
  - API Endpoint (URL)
  - Webhook URL (URL)
  - Test Connection Button
- Status: ✅ Connected / ❌ Disconnected
- Last sync: 05/05/2026 14:30
- Actions: Test API, Sync now, Reconnect
- **Lợi ích**: Quản lý tích hợp API, đảm bảo kết nối ổn định

**Tab 4: Lịch sử**
- Timeline:
  - Tích hợp API thành công
  - Cập nhật thông tin
  - Thay đổi trạng thái
  - Giao dịch vận chuyển
- Filters: Activity type, Date range
- **Lợi ích**: Theo dõi lịch sử hoạt động carrier

### 3.6 Responsive Behavior

**Desktop (≥1024px)**:
- Sidebar fixed left (250px)
- Table full width
- Drawer: 800px width

**Tablet (768px - 1023px)**:
- Sidebar collapsible
- Table horizontal scroll
- Drawer: 700px width

**Mobile (<768px)**:
- Hamburger menu
- Table: Card view
- Drawer: Full screen
- KPI Cards: Stack (2x2 grid)

---

## 🔗 4. Component Tích Hợp

### 4.1 SupplierAutocomplete

**Use Case**: Nhập kho (/inbound)

**Features**:
- Search: Tìm theo tên, mã NCC
- Display: Avatar + Tên + Mã NCC
- Selection: Hiển thị thông tin NCC đã chọn
- Validation: Required field
- **Lợi ích**: Chọn NCC nhanh, tránh lỗi nhập liệu

**UI**:
```
┌─────────────────────────────────────────────────────────────┐
│  Chọn Nhà Cung Cấp *                                        │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ 🔍 Tìm kiếm NCC...                                      ││
│  └─────────────────────────────────────────────────────────┘│
│  Dropdown:                                                  │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ 👤 ABC Trading Co., Ltd (NCC001)                        ││
│  │ 👤 XYZ Corporation (NCC002)                             ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### 4.2 CustomerAutocomplete

**Use Case**: Đơn hàng (/orders)

**Features**:
- Search: Tìm theo tên, mã KH, SĐT
- Display: Avatar + Tên + Mã KH + Tier badge
- Selection: Hiển thị thông tin KH đã chọn
- Validation: Required field
- **Lợi ích**: Chọn KH nhanh, hiển thị tier để ưu tiên

**UI**:
```
┌─────────────────────────────────────────────────────────────┐
│  Chọn Khách Hàng *                                          │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ 🔍 Tìm kiếm khách hàng...                               ││
│  └─────────────────────────────────────────────────────────┘│
│  Dropdown:                                                  │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ 👤 Nguyễn Văn A (KH001) 🥇 Gold                         ││
│  │ 🏢 ABC Corp (KH002) 👑 Platinum                        ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

### 4.3 CarrierAutocomplete

**Use Case**: Logistics (/logistic)

**Features**:
- Search: Tìm theo tên, mã Carrier
- Display: Logo + Tên + Tên viết tắt + Loại dịch vụ + Tỷ lệ đúng hạn
- Selection: Hiển thị thông tin Carrier đã chọn
- Validation: Required field
- **Lợi ích**: Chọn Carrier nhanh, so sánh hiệu suất

**UI**:
```
┌─────────────────────────────────────────────────────────────┐
│  Chọn Đơn Vị Vận Chuyển *                                   │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ 🔍 Tìm kiếm carrier...                                  ││
│  └─────────────────────────────────────────────────────────┘│
│  Dropdown:                                                  │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ 🚚 Giao Hàng Nhanh (GHN) - Nhanh - 95.2% on-time       ││
│  │ 🚚 Giao Hàng Tiết Kiệm (GHTK) - Tiết kiệm - 93.8%     ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

---

## 🎨 5. Nguyên Tắc Thiết Kế UI/UX

### 5.1 Color Scheme

**Primary Colors**:
- Blue-600: Actions, buttons, links
- Blue-50: Backgrounds, highlights

**Status Colors**:
- Green-600: Success, Active, On-time
- Green-50: Success backgrounds
- Yellow-600: Warning, Pending, Inactive
- Yellow-50: Warning backgrounds
- Red-600: Error, Blocked, Terminated
- Red-50: Error backgrounds

**Neutral Colors**:
- Gray-900: Primary text
- Gray-600: Secondary text
- Gray-400: Borders, dividers
- Gray-100: Light backgrounds

**Tier Colors**:
- Bronze: Gray-500
- Silver: Slate-400
- Gold: Yellow-500
- Platinum: Amber-500

**Service Type Colors**:
- Nhanh: Blue-500
- Tiết kiệm: Green-500
- Hỏa tốc: Red-500
- Quốc tế: Purple-500

### 5.2 Typography

**Font Family**: Inter / Geist (variable fonts)

**Font Sizes**:
- H1: 32px (Page titles)
- H2: 24px (Section headers)
- H3: 18px (Subsection headers)
- Body: 14px (Default text)
- Small: 12px (Secondary text, captions)

**Font Weights**:
- Bold (700): Headings, important info
- Semibold (600): Emphasis
- Regular (400): Body text
- Medium (500): Labels, buttons

**Line Heights**:
- Headings: 1.2
- Body: 1.5
- Small: 1.4

### 5.3 Spacing

**Scale**: 4px base unit

**Spacing Values**:
- 4px: Tight spacing
- 8px: Small spacing
- 12px: Medium spacing
- 16px: Default spacing
- 20px: Large spacing
- 24px: Extra large spacing
- 32px: Section spacing
- 48px: Page spacing

### 5.4 Components

**Buttons**:
- Primary: Blue-600 background, white text
- Secondary: White background, Blue-600 border
- Danger: Red-600 background, white text
- Ghost: Transparent, Blue-600 text
- Sizes: Small (32px), Medium (40px), Large (48px)

**Badges**:
- Rounded: Full rounded (pill shape)
- Size: Small (20px height)
- Padding: 4px 8px
- Font: 12px, Medium weight

**Cards**:
- Background: White
- Border: 1px solid Gray-200
- Shadow: Small (0 1px 3px rgba(0,0,0,0.1))
- Radius: 8px
- Padding: 16px

**Inputs**:
- Border: 1px solid Gray-300
- Radius: 6px
- Padding: 8px 12px
- Focus: Blue-600 border, 2px outline
- Error: Red-600 border

**Drawers**:
- Width: Desktop (600-800px), Mobile (100%)
- Animation: Slide from right (300ms)
- Header: 60px height, sticky
- Tabs: 48px height, sticky below header
- Content: Scrollable

**VirtualTable**:
- Header: 48px height, sticky
- Row: 48px height
- Cell padding: 12px
- Border: Bottom 1px solid Gray-200
- Hover: Gray-50 background
- Selection: Blue-50 background, Blue-600 border

### 5.5 Icons

**Icon Library**: Lucide React

**Common Icons**:
- Users: Partner management
- User: Individual customer
- Building: Business customer
- Truck: Carrier
- Search: Search
- Filter: Filters
- Plus: Add new
- Edit: Edit
- Trash: Delete
- Eye: View
- CheckCircle: Success, Active
- AlertCircle: Warning, Inactive
- XCircle: Error, Blocked
- Clock: Time, On-time
- DollarSign: Cost, Payment
- Crown: Platinum tier
- Menu: Hamburger menu

**Icon Sizes**:
- Small: 16px
- Medium: 20px (default)
- Large: 24px
- X-Large: 32px

### 5.6 Navigation

**Sidebar**:
- Width: 250px (desktop)
- Background: Gray-900
- Text: White
- Active item: Blue-600 background
- Hover: Gray-800 background
- Animation: 200ms ease

**Breadcrumbs**:
- Separator: "/" (Gray-400)
- Link: Blue-600 text
- Current: Gray-900 text
- Font: 14px, Medium weight

**Tabs**:
- Active: Blue-600 text, Blue-50 background
- Inactive: Gray-600 text
- Hover: Gray-400 text
- Border: Bottom 2px solid Blue-600 (active)
- Animation: 200ms ease

### 5.7 Responsive Design

**Breakpoints**:
- Mobile: <768px
- Tablet: 768px - 1023px
- Desktop: ≥1024px

**Mobile Strategy**:
- Hamburger menu
- Card view for tables
- Full-screen drawers
- Stacked KPI cards
- Touch-friendly buttons (min 44px height)

**Tablet Strategy**:
- Collapsible sidebar
- Horizontal scroll for tables
- Medium drawer width
- Grid layout for KPI cards

**Desktop Strategy**:
- Fixed sidebar
- Full-width tables
- Large drawer width
- Horizontal KPI cards

### 5.8 Accessibility

**Keyboard Navigation**:
- Tab: Navigate through elements
- Enter/Space: Activate buttons, links
- Escape: Close modals, drawers
- Arrow keys: Navigate lists, dropdowns

**Screen Readers**:
- ARIA labels for all interactive elements
- Alt text for images
- Semantic HTML (nav, main, section)
- Focus indicators

**Color Contrast**:
- Minimum contrast ratio: 4.5:1 (normal text)
- Minimum contrast ratio: 3:1 (large text)
- Don't rely on color alone (use icons, text)

### 5.9 Performance

**Virtual Scrolling**:
- Render only visible items
- Lazy loading for large datasets
- Pagination for very large datasets

**Debouncing**:
- Search input: 300ms
- Auto-save: 1000ms

**Caching**:
- Cache API responses
- Cache user preferences
- Cache frequently used data

**Optimization**:
- Lazy load components
- Code splitting
- Image optimization
- Minimize re-renders

### 5.10 Error Handling

**Validation Errors**:
- Red border on input
- Error message below input
- Shake animation on submit

**Network Errors**:
- Toast notification
- Retry button
- Offline indicator

**Loading States**:
- Skeleton screens
- Progress bars
- Spinners
- Loading text

---

## 📐 6. Sơ Đồ Luồng UX/UI

### 6.1 Luồng Quản Lý Nhà Cung Cấp

```
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "Đối tác" in sidebar                    │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Navigate to: /admin/partners                              │
│  Show: Partner overview with 3 options                     │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "Nhà cung cấp"                         │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Navigate to: /admin/suppliers                             │
│  Show: Supplier management page                            │
│  - KPI Cards (3 cards)                                      │
│  - Search & Filters                                         │
│  - VirtualTable (list of suppliers)                        │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Search/Filter suppliers                       │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Update: VirtualTable with filtered results                 │
│  Show: Loading state during search                          │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "Thêm NCC" button                       │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Open: Drawer (slide from right)                           │
│  Show: Form with 3 tabs                                    │
│  - Tab 1: Thông tin (default)                               │
│  - Tab 2: Lịch sử giao dịch                                 │
│  - Tab 3: Sản phẩm                                          │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Fill form & Click "Save"                     │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Validate: Form fields                                      │
│  - Show errors if invalid                                  │
│  - Show success toast if valid                             │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Close: Drawer                                              │
│  Update: VirtualTable with new supplier                    │
│  Update: KPI Cards                                         │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "View" on supplier row                 │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Open: Drawer with supplier details                        │
│  Show: All 3 tabs with data                                │
└─────────────────────────────────────────────────────────────┘
```

### 6.2 Luồng Quản Lý Khách Hàng

```
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "Đối tác" in sidebar                    │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Navigate to: /admin/partners                              │
│  Show: Partner overview with 3 options                     │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "Khách hàng"                           │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Navigate to: /admin/customers                             │
│  Show: Customer management page                            │
│  - KPI Cards (4 cards)                                      │
│  - Search & Filters (Status, Tier, Type)                   │
│  - VirtualTable (list of customers)                        │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Search/Filter customers                      │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Update: VirtualTable with filtered results                 │
│  Show: Loading state during search                          │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "Thêm KH" button                       │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Open: Drawer (slide from right)                           │
│  Show: Form with 4 tabs                                    │
│  - Tab 1: Hồ sơ (default)                                   │
│  - Tab 2: Đơn hàng                                         │
│  - Tab 3: Công nợ                                          │
│  - Tab 4: Hoạt động                                        │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Fill form & Click "Save"                     │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Validate: Form fields                                      │
│  - Show errors if invalid                                  │
│  - Show success toast if valid                             │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Close: Drawer                                              │
│  Update: VirtualTable with new customer                    │
│  Update: KPI Cards                                         │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "View" on customer row                 │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Open: Drawer with customer details                        │
│  Show: All 4 tabs with data                                │
│  - Tab 3: Công nợ (show debt summary & details)            │
└─────────────────────────────────────────────────────────────┘
```

### 6.3 Luồng Quản Lý Đơn Vị Vận Chuyển

```
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "Đối tác" in sidebar                    │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Navigate to: /admin/partners                              │
│  Show: Partner overview with 3 options                     │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "Đơn vị vận chuyển"                    │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Navigate to: /admin/carriers                              │
│  Show: Carrier management page                             │
│  - KPI Cards (4 cards)                                      │
│  - Search & Filters (Status, Service Type)                 │
│  - VirtualTable (list of carriers)                         │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Search/Filter carriers                        │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Update: VirtualTable with filtered results                 │
│  Show: Loading state during search                          │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "Thêm Carrier" button                   │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Open: Drawer (slide from right)                           │
│  Show: Form with 4 tabs                                    │
│  - Tab 1: Hồ sơ (default)                                   │
│  - Tab 2: Hiệu suất                                         │
│  - Tab 3: Tích hợp (API keys, webhooks)                    │
│  - Tab 4: Lịch sử                                           │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Fill form & Click "Save"                     │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Validate: Form fields                                      │
│  - Show errors if invalid                                  │
│  - Show success toast if valid                             │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Close: Drawer                                              │
│  Update: VirtualTable with new carrier                     │
│  Update: KPI Cards                                         │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click "View" on carrier row                  │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Open: Drawer with carrier details                         │
│  Show: All 4 tabs with data                                │
│  - Tab 2: Hiệu suất (show performance metrics)            │
│  - Tab 3: Tích hợp (show API configuration)                │
└─────────────────────────────────────────────────────────────┘
```

### 6.4 Luồng Tích Hợp SupplierAutocomplete

```
┌─────────────────────────────────────────────────────────────┐
│  User Action: Navigate to /inbound (Nhập kho)              │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Show: Inbound form with SupplierAutocomplete             │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Click SupplierAutocomplete input             │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Open: Dropdown with supplier list                         │
│  Show: Avatar + Name + Supplier Code                       │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Type search query                             │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Filter: Dropdown list based on search                     │
│  Show: Matching suppliers (debounce 300ms)                 │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  User Action: Select supplier from dropdown                │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Close: Dropdown                                            │
│  Update: Input with selected supplier                       │
│  Show: Avatar + Name + Supplier Code in input              │
└─────────────────────────────────────────────────────────────┘
```

---

## 🚀 7. Hướng Dẫn Implement

### 7.1 Tech Stack

**Frontend**:
- React 19 + TypeScript
- Tailwind CSS (styling)
- Lucide React (icons)
- Shadcn/ui (components)

**Backend**:
- Firebase (Firestore, Auth)
- Firebase Functions (API)

**Libraries**:
- React Hook Form (form management)
- Zod (validation)
- TanStack Table (virtual table)
- React Hot Toast (notifications)

### 7.2 Component Structure

```
src/components/partners/
├── suppliers/
│   ├── SupplierList.tsx
│   ├── SupplierDrawer.tsx
│   ├── SupplierKPI.tsx
│   └── SupplierTable.tsx
├── customers/
│   ├── CustomerList.tsx
│   ├── CustomerDrawer.tsx
│   ├── CustomerKPI.tsx
│   └── CustomerTable.tsx
├── carriers/
│   ├── CarrierList.tsx
│   ├── CarrierDrawer.tsx
│   ├── CarrierKPI.tsx
│   └── CarrierTable.tsx
└── shared/
    ├── PartnerAutocomplete.tsx
    ├── StatusBadge.tsx
    ├── TierBadge.tsx
    └── ServiceTypeBadge.tsx
```

### 7.3 Data Models

**Supplier**:
```typescript
interface Supplier {
  id: string;
  code: string;
  name: string;
  phone: string;
  email: string;
  taxCode?: string;
  address?: string;
  contactPerson?: {
    name: string;
    position: string;
    phone: string;
  };
  notes?: string;
  status: 'active' | 'inactive' | 'blocked';
  createdAt: Date;
  updatedAt: Date;
}
```

**Customer**:
```typescript
interface Customer {
  id: string;
  code: string;
  name: string;
  type: 'individual' | 'business';
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  phone: string;
  email: string;
  address?: string;
  taxCode?: string;
  notes?: string;
  status: 'active' | 'inactive' | 'blocked';
  totalSpent: number;
  debt: number;
  createdAt: Date;
  updatedAt: Date;
}
```

**Carrier**:
```typescript
interface Carrier {
  id: string;
  code: string;
  name: string;
  shortName: string;
  phone: string;
  email: string;
  serviceType: 'fast' | 'economy' | 'express' | 'international';
  onTimeRate: number;
  avgCost: number;
  status: 'active' | 'paused' | 'terminated';
  apiConfig?: {
    apiKey: string;
    endpoint: string;
    webhookUrl: string;
  };
  createdAt: Date;
  updatedAt: Date;
}
```

### 7.4 API Endpoints

**Suppliers**:
- GET /api/suppliers - List suppliers
- GET /api/suppliers/:id - Get supplier details
- POST /api/suppliers - Create supplier
- PUT /api/suppliers/:id - Update supplier
- DELETE /api/suppliers/:id - Delete supplier

**Customers**:
- GET /api/customers - List customers
- GET /api/customers/:id - Get customer details
- POST /api/customers - Create customer
- PUT /api/customers/:id - Update customer
- DELETE /api/customers/:id - Delete customer

**Carriers**:
- GET /api/carriers - List carriers
- GET /api/carriers/:id - Get carrier details
- POST /api/carriers - Create carrier
- PUT /api/carriers/:id - Update carrier
- DELETE /api/carriers/:id - Delete carrier

### 7.5 Implementation Steps

**Phase 1: Setup**
1. Create component structure
2. Define data models
3. Set up API endpoints
4. Configure routing

**Phase 2: Core Components**
1. Implement StatusBadge
2. Implement TierBadge
3. Implement ServiceTypeBadge
4. Implement PartnerAutocomplete

**Phase 3: Supplier Management**
1. Implement SupplierKPI
2. Implement SupplierTable
3. Implement SupplierDrawer
4. Implement SupplierList

**Phase 4: Customer Management**
1. Implement CustomerKPI
2. Implement CustomerTable
3. Implement CustomerDrawer
4. Implement CustomerList

**Phase 5: Carrier Management**
1. Implement CarrierKPI
2. Implement CarrierTable
3. Implement CarrierDrawer
4. Implement CarrierList

**Phase 6: Integration**
1. Integrate SupplierAutocomplete in /inbound
2. Integrate CustomerAutocomplete in /orders
3. Integrate CarrierAutocomplete in /logistic

**Phase 7: Testing & Optimization**
1. Test responsive design
2. Test accessibility
3. Optimize performance
4. Fix bugs

### 7.6 Best Practices

**Code Organization**:
- Use TypeScript for type safety
- Separate concerns (components, hooks, utils)
- Use custom hooks for reusable logic
- Follow naming conventions

**Performance**:
- Use React.memo for expensive components
- Use useMemo/useCallback for optimization
- Implement virtual scrolling for large lists
- Lazy load components

**Testing**:
- Write unit tests for components
- Write integration tests for flows
- Test edge cases
- Test responsive design

**Accessibility**:
- Use semantic HTML
- Add ARIA labels
- Test with screen readers
- Ensure keyboard navigation

**Security**:
- Validate all inputs
- Sanitize all outputs
- Use Firebase security rules
- Implement rate limiting

---

## 📊 8. KPI & Metrics

### 8.1 Supplier KPIs

**Metrics to Track**:
- Total suppliers
- Active suppliers
- Inactive suppliers
- Blocked suppliers
- Total transaction value
- Average transaction value
- Top suppliers by value

**Dashboard Widgets**:
- Line chart: Supplier growth over time
- Bar chart: Top 10 suppliers by transaction value
- Pie chart: Supplier status distribution

### 8.2 Customer KPIs

**Metrics to Track**:
- Total customers
- Individual customers
- Business customers
- Customers by tier
- Total revenue
- Average revenue per customer
- Customer lifetime value
- Churn rate

**Dashboard Widgets**:
- Line chart: Customer growth over time
- Bar chart: Revenue by tier
- Pie chart: Customer type distribution
- Funnel chart: Customer journey

### 8.3 Carrier KPIs

**Metrics to Track**:
- Total carriers
- Active carriers
- On-time rate
- Average delivery time
- Average cost per shipment
- Total shipments
- Cancellation rate

**Dashboard Widgets**:
- Line chart: On-time rate over time
- Bar chart: Carrier performance comparison
- Pie chart: Service type distribution
- Gauge chart: Overall performance

---

## 🎯 9. Success Criteria

**Functional Requirements**:
- ✅ CRUD operations for all partner types
- ✅ Search and filter functionality
- ✅ Responsive design for all devices
- ✅ Integration with other modules
- ✅ Real-time data updates

**Non-Functional Requirements**:
- ✅ Fast loading time (< 2s)
- ✅ Smooth animations (60fps)
- ✅ Accessible (WCAG 2.1 AA)
- ✅ Scalable (handle 10,000+ records)
- ✅ Secure (Firebase auth & rules)

**User Experience**:
- ✅ Intuitive interface
- ✅ Clear feedback (loading, success, error)
- ✅ Consistent design language
- ✅ Mobile-friendly
- ✅ Keyboard accessible

---

## 📝 10. Conclusion

Bản thiết kế UX/UI này cung cấp hướng dẫn chi tiết cho việc xây dựng các trang quản trị đối tác trong WMS by IVS. Với nguyên tắc thiết kế hiện đại, responsive-first, và tập trung vào trải nghiệm người dùng, hệ thống sẽ mang lại giá trị thực tiễn cho doanh nghiệp.

**Key Highlights**:
- **Automation-first**: Tự động hóa quy trình quản lý đối tác
- **Responsive-first**: Tối ưu cho mọi thiết bị
- **Data-driven**: Hiển thị thông tin quan trọng trực quan
- **User-centric**: Tập trung vào trải nghiệm người dùng
- **Scalable**: Có thể mở rộng dễ dàng

**Next Steps**:
1. Review and approve design
2. Set up development environment
3. Implement components following phases
4. Test and iterate
5. Deploy to production

---

**Version**: 1.0  
**Date**: 05/05/2026  
**Author**: Cascade AI Assistant  
**Status**: Ready for Implementation
