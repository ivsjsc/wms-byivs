# GHI CHÚ PHÁT HÀNH — WMS by IVS v1.0.2 (Internal Testing)

**Phiên bản:** `1.0.2` (`versionCode 3`)  
**Ngày phát hành:** 28/11/2026

## Các cải tiến & sửa lỗi chính

- **Quyền đọc tồn kho lần đầu (`BUG-001`):** Khắc phục lỗi khi `WAREHOUSE_STAFF` hoặc `STORE_MANAGER` nhập/chuyển mã SKU mới chưa từng có tồn kho tại kho/cửa hàng được phân quyền *(áp dụng sau khi Rules được promote lên Production)*.
- **Kiểm soát kép đối soát tuần (`BUG-002`):** Người duyệt đang đăng nhập trực tiếp thực hiện khóa kỳ đối soát; giữ nguyên người tạo (`createdBy`) và chặn tự duyệt.
- **Chống trùng kỳ đối soát & ghi công nợ nguyên tử (`BUG-004`):** Chặn tạo trùng kỳ đối soát cho cùng cửa hàng và khoảng thời gian; hoàn tất đơn hàng và ghi sổ công nợ (AR) được thực hiện đồng thời.
- **Chặn thu tiền vượt công nợ (`BUG-005`):** Từ chối phiếu thu vượt số dư còn phải thu hoặc thu tiền trên đơn hàng đã `CANCELLED`.
- **Hỗ trợ tiếng Việt có dấu (`BUG-003`):** Hàm `createUserProfile` hỗ trợ tên hiển thị và tên tổ chức tiếng Việt có dấu.
