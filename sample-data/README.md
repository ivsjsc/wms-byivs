# Sample Data for WMS by IVS

Thư mục này chứa dữ liệu mẫu để thử nghiệm tất cả các tính năng của hệ thống Quản lý Kho hàng (WMS).

## 📁 Các file dữ liệu

### 1. **warehouses.json** - Dữ liệu kho hàng
- 3 kho hàng: Hà Nội, TP.HCM, Đà Nẵng
- Thông tin chi tiết: địa chỉ, quản lý, công suất, trạng thái

### 2. **products.json** - Dữ liệu sản phẩm
- 8 sản phẩm IT phổ biến
- Thông tin đầy đủ: SKU, tên, danh mục, giá, tồn kho tối thiểu/tối đa
- Sản phẩm bao gồm: Laptop, Màn hình, Bàn phím, Chuột, CPU, RAM, HDD, SSD

### 3. **transactions.json** - Dữ liệu giao dịch kho
- **Nhập kho**: 2 phiếu nhập hàng từ nhà cung cấp
- **Xuất kho**: 2 phiếu xuất hàng cho khách hàng
- **Điều chuyển**: 1 phiếu điều chuyển giữa các kho
- Thông tin chi tiết: số lượng, giá trị, thuế, chiết khấu

### 4. **orders.json** - Dữ liệu đơn hàng
- 3 đơn hàng với các trạng thái khác nhau
- Khách hàng đa dạng: doanh nghiệp, giáo dục, bán lẻ, cá nhân
- Thông tin thanh toán và giao hàng đầy đủ

### 5. **stocktakes.json** - Dữ liệu kiểm kê
- 1 phiếu kiểm kê hoàn thành (tồn chênh lệch)
- 1 phiếu kiểm kê đang tiến hành
- Chi tiết số liệu hệ thống vs thực tế

### 6. **suppliers.json** - Dữ liệu nhà cung cấp
- 3 nhà cung cấp: thiết bị điện tử, linh kiện, phụ kiện
- Thông tin liên hệ và điều khoản thanh toán

### 7. **customers.json** - Dữ liệu khách hàng
- 4 khách hàng: doanh nghiệp, giáo dục, bán lẻ, cá nhân
- Đa dạng loại hình và điều khoản tín dụng

## 🚀 Cách sử dụng

### Import dữ liệu vào Firebase:
```bash
# Import từng file
firebase firestore:import sample-data/warehouses.json
firebase firestore:import sample-data/products.json
firebase firestore:import sample-data/transactions.json
firebase firestore:import sample-data/orders.json
firebase firestore:import sample-data/stocktakes.json
firebase firestore:import sample-data/suppliers.json
firebase firestore:import sample-data/customers.json
```

### Hoặc sử dụng script import (nếu có):
```bash
npm run import-sample-data
```

## 📊 Tính năng có thể thử nghiệm

### ✅ Quản lý kho
- Xem danh sách kho hàng
- Thêm/sửa/xóa thông tin kho
- Xem tồn kho theo từng kho

### ✅ Quản lý sản phẩm
- Xem danh sách sản phẩm
- Thêm/sửa/xóa sản phẩm
- Tìm kiếm và lọc sản phẩm
- Quản lý tồn kho tối thiểu/tối đa

### ✅ Giao dịch kho
- **Nhập kho**: Tạo phiếu nhập hàng từ nhà cung cấp
- **Xuất kho**: Tạo phiếu xuất hàng cho khách hàng
- **Điều chuyển**: Chuyển hàng giữa các kho
- Xem lịch sử giao dịch

### ✅ Quản lý đơn hàng
- Tạo đơn hàng mới
- Xem trạng thái đơn hàng
- Quản lý thanh toán
- Xuất hóa đơn

### ✅ Kiểm kê kho
- Tạo phiếu kiểm kê
- Nhập số liệu thực tế
- So sánh chênh lệch
- Lập báo cáo kiểm kê

### ✅ Báo cáo
- Báo cáo tồn kho
- Báo cáo nhập/xuất kho
- Báo cáo doanh thu
- Báo cáo chênh lệch kiểm kê

## 📝 Ghi chú

- Dữ liệu mẫu được thiết kế để bao quát tất cả các trường hợp sử dụng
- Các ID được đặt theo quy tắc dễ nhận biết
- Giá trị và số liệu thực tế, phù hợp với thị trường Việt Nam
- Có thể tùy chỉnh dữ liệu theo nhu cầu cụ thể

## 🔧 Tùy chỉnh

Để thay đổi dữ liệu mẫu:
1. Mở file JSON tương ứng
2. Sửa đổi thông tin cần thiết
3. Lưu và import lại vào hệ thống

---
**Lưu ý**: Dữ liệu này chỉ dành cho mục đích thử nghiệm và phát triển.
