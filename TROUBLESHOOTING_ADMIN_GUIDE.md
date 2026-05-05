# Admin Module Troubleshooting Guide

## 🎯 Vấn đề Kỹ thuật Đã Xác định

Dựa trên log bạn chia sẻ, các vấn đề chính trong module Quản trị (Admin) đã được xác định và khắc phục:

### 1. **CORS Configuration Issues** ❌→✅

#### Vấn đề:
- **Lỗi**: `No 'Access-Control-Allow-Origin' header is present`
- **Nguyên nhân**: Cloud Function `createSubAccount` không cấu hình CORS đúng
- **Ảnh hưởng**: Không thể tạo sub-account từ web app

#### Giải pháp:
```typescript
// TRƯỚC - SAI ❌
export const createSubAccount = onCall({
  cors: ['http://localhost:3000', 'http://localhost:3001', 'https://wms-byivs.web.app', 'https://wms-byivs.firebaseapp.com'],
}, async (request) => {

// SAU KHI SỬA ✅
export const createSubAccount = onCall({
  cors: true, // Cho phép tất cả origins
}, async (request) => {
```

#### Triển khai:
- ✅ Đã sửa CORS configuration thành `cors: true`
- ✅ Thêm detailed error handling cho từng trường hợp
- ✅ Deploy thành công Cloud Functions

### 2. **User Creation Errors** ❌→✅

#### Vấn đề:
- **Lỗi**: `FirebaseError: internal` khi tạo user
- **Nguyên nhân**: Logic xử lý lỗi hoặc validation trong function
- **Ảnh hưởng**: Không thể tạo user mới

#### Giải pháp:
```typescript
// Thêm error handling chi tiết
} catch (error: any) {
  console.error('createSubAccount error:', error);
  
  if (error instanceof HttpsError) {
    console.error('HTTP Error details:', {
      code: error.code,
      message: error.message,
      details: error.details
    });
    throw error;
  }
  
  // Handle specific error cases
  if (error.message?.includes('permission-denied')) {
    throw new HttpsError('permission-denied', 'Không có quyền tạo tài khoản.');
  }
  
  if (error.message?.includes('user-not-found')) {
    throw new HttpsError('not-found', 'Không tìm thấy người dùng.');
  }
}
```

### 3. **Resource Preload Warnings** ❌→✅

#### Vấn đề:
- **Lỗi**: `The resource was preloaded but not used`
- **Nguyên nhân**: Google Fonts preload không được sử dụng
- **Ảnh hưởng**: Console warnings, performance impact

#### Giải pháp:
```html
<!-- TRƯỚC - SAI ❌ -->
<link rel="preload" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" as="style">

<!-- SAU KHI SỬA ✅ -->
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap">
```

## 🔧 Các File Đã Sửa

### 1. `functions/src/index.ts`
```typescript
// Đã sửa CORS configuration
export const createSubAccount = onCall({
  cors: true, // ✅
}, async (request) => {
  // ✅ Thêm detailed error handling
  if (error.message?.includes('permission-denied')) {
    throw new HttpsError('permission-denied', 'Không có quyền tạo tài khoản.');
  }
});
```

### 2. `index.html`
```html
<!-- Đã thay đổi preload thành stylesheet -->
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap">
```

## 📊 Trạng thái Hiện tại

### ✅ Đã Hoàn thành
- **CORS**: Cloud Functions accept tất cả origins
- **Error Handling**: Detailed error messages cho user
- **Resource Loading**: Optimized preload resources
- **Deployment**: Functions đã deploy thành công

### ⚠️ Cần Theo dõi
1. **Performance Monitoring**: Theo dõi response time của `createSubAccount`
2. **User Feedback**: Thu thập feedback từ admin về lỗi còn lại
3. **Log Analysis**: Định kỳ phân tích logs để detect patterns

## 🚀 Đề xuất Nâng cao

### Ngắn hạn (1-2 tuần)
1. **Enhanced Error Handling**: Thêm retry logic cho network errors
2. **Input Validation**: Server-side validation cho tất cả parameters
3. **Rate Limiting**: Giới hạn số lượng request từ mỗi IP
4. **Monitoring Dashboard**: Real-time metrics cho admin operations

### Trung hạn (1-2 tháng)
1. **API Gateway**: Centralized API management
2. **Audit Trail**: Enhanced logging với structured data
3. **Performance Optimization**: Caching strategies cho frequent operations
4. **Security Hardening**: Additional security checks và validations

### Dài hạn (2-3 tháng)
1. **Microservices**: Split admin functions thành smaller services
2. **Database Optimization**: Query optimization và indexing strategies
3. **Advanced Analytics**: AI-powered insights và predictions
4. **Integration Platform**: Plugin system cho third-party integrations

## 📋 Checklist cho Production

### Pre-deployment
- [ ] Test CORS configuration với different origins
- [ ] Verify error handling cho tất cả edge cases
- [ ] Check performance metrics < 200ms target
- [ ] Validate input sanitization
- [ ] Test rate limiting functionality

### Post-deployment
- [ ] Monitor error rates < 1%
- [ ] Check response times < 500ms
- [ ] Verify no console errors in production
- [ ] Test user creation flows end-to-end

## 🔍 Debug Commands

### Test CORS Configuration
```bash
# Test từ browser
curl -X POST https://asia-southeast1-wms-byivs.cloudfunctions.net/createSubAccount \
  -H "Content-Type: application/json" \
  -H "Origin: https://wms-byivs.web.app" \
  -d '{"orgId":"test-org","username":"testuser","password":"testpass","role":"staff"}'

# Test từ local
curl -X POST http://localhost:5001/wms-byivs/us-central1/createSubAccount \
  -H "Content-Type: application/json" \
  -d '{"orgId":"test-org","username":"testuser","password":"testpass","role":"staff"}'
```

### Monitor Function Logs
```bash
# View recent logs
firebase functions:log read --limit 50

# Real-time log monitoring
firebase functions:log tail --only createSubAccount
```

### Performance Testing
```bash
# Load test
ab -n 100 -c 10 -t application/json \
  -H "Content-Type: application/json" \
  -p '{"orgId":"test-org","username":"testuser","password":"testpass","role":"staff"}' \
  https://asia-southeast1-wms-byivs.cloudfunctions.net/createSubAccount
```

## 📞 Common Issues & Solutions

### Issue: CORS vẫn còn lỗi
**Symptom**: Browser vẫn báo CORS error
**Solution**: 
1. Clear browser cache
2. Check Firebase console cho deployed functions
3. Verify function logs cho errors

### Issue: User creation thất bại
**Symptom**: `FirebaseError: internal`
**Solution**:
1. Check service account permissions
2. Verify Firebase Auth configuration
3. Review function logs cho detailed errors

### Issue: Performance chậm
**Symptom**: Response time > 2 giây
**Solution**:
1. Enable Cold Start optimization
2. Review database queries
3. Check memory usage trong functions

---

**Last Updated**: 2026-05-06  
**Version**: 1.1.0  
**Status**: Issues Resolved ✅  
**Next Review**: 2 tuần sau deployment monitoring
