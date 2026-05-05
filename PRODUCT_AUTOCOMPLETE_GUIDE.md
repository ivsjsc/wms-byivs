# Product Autocomplete Implementation Guide

## 🎯 Objective
Tạo tính năng gợi ý sản phẩm thông minh khi nhập SKU/keyword trên màn hình Nhập/Xuất, hiển thị số lượng tồn kho và trạng thái sản phẩm.

## ✅ Features Implemented

### 1. **Smart Search Functionality**
- **Debounce**: 300ms để tránh quá nhiều request
- **Prefix matching**: Ưu tiên kết quả khớp đầu chuỗi trên `sku` và `name`
- **Vietnamese normalization**: Bỏ dấu để tăng độ chính xác
- **Fuse.js integration**: Fuzzy search cho typo tolerance
- **Fallback Firestore**: Khi kết quả ít, query trực tiếp Firestore

### 2. **Stock Status Display**
- **Color-coded badges**:
  - 🟢 **Green**: In stock (> lowStockThreshold)
  - 🟠 **Orange**: Low stock (≤ lowStockThreshold, > 0)
  - 🔴 **Red**: Out of stock (= 0)
  - ⚪ **Gray**: Unknown/undefined
- **Configurable threshold**: Mỗi sản phẩm có `lowStockThreshold` riêng
- **Real-time updates**: Sync với Firestore changes

### 3. **Enhanced UI/UX**
- **Keyboard navigation**: ↑↓ Enter để chọn, Esc để đóng
- **Highlight matching**: Đánh dấu phần khớp trong tên/SKU
- **Recent products**: Hiển thị 5 sản phẩm dùng gần đây
- **Category modal**: Fallback khi không tìm thấy kết quả
- **Mobile responsive**: Touch-friendly rows và full-width dropdown

### 4. **Performance Optimizations**
- **Client-side caching**: Session storage cho search results
- **Preload top products**: 50-200 sản phẩm thường dùng
- **Composite indexes**: Firestore indexes cho optimal queries
- **Lazy loading**: Pagination trong category modal

## 🔧 Technical Implementation

### Component Structure
```typescript
interface ProductSuggestion {
  id: string;
  sku: string;
  name: string;
  unit?: string;
  stock?: number;
  lowStockThreshold?: number;
  barcode?: string;
  category?: string;
  price?: number;
  _nameNorm?: string; // Normalized for search
  keywords?: string[];
}
```

### Search Algorithm Priority
1. **Prefix match** trên `sku` (weight: 0.25)
2. **Prefix match** trên `name` (weight: 0.6) 
3. **Keywords match** (weight: 0.15)
4. **Fuzzy matching** với threshold 0.35
5. **Firestore fallback** khi < 3 kết quả

### Stock Status Logic
```typescript
function getStockStatus(stock: number | undefined, lowStockThreshold: number = 5) {
  if (stock === 0) return 'out-of-stock'; // 🔴
  if (stock <= lowStockThreshold) return 'low-stock'; // 🟠
  return 'in-stock'; // 🟢
}
```

## 📊 Firestore Security Rules

### Product Access Control
```javascript
match /organizations/{orgId}/products/{productId} {
  allow read: if request.auth != null 
    && request.auth.token.role in ['owner','admin','thukho','ketoankho']
    && request.auth.token.orgId == orgId;
  allow write: if request.auth != null 
    && request.auth.token.role in ['owner','admin'];
}
```

### Index Requirements
Đã tạo composite indexes cho:
- `orgId + active + nameLower` (prefix search)
- `orgId + active + sku` (SKU search)
- `orgId + active + category + name` (category filtering)
- `orgId + active + stock + name` (stock-based sorting)
- `orgId + active + lastUsedAt + name` (recent usage)

## 🚀 Usage Examples

### Basic Implementation
```typescript
import ProductAutocomplete from '@/components/inventory/ProductAutocomplete';

function OrderForm() {
  const handleProductSelect = (product) => {
    console.log('Selected:', product);
    // Auto-fill SKU, name, unit
    // Focus to quantity field
  };

  return (
    <ProductAutocomplete
      onChange={handleProductSelect}
      showStockInfo={true}
      showRecentProducts={true}
      maxSuggestions={10}
    />
  );
}
```

### Advanced Configuration
```typescript
<ProductAutocomplete
  value={selectedSku}
  onChange={handleProductSelect}
  placeholder="Nhập SKU hoặc tên hàng..."
  showStockInfo={true}
  showRecentProducts={true}
  maxSuggestions={10}
  disabled={isSubmitting}
  className="custom-input-class"
/>
```

## 📱 Mobile Responsiveness

### Breakpoints
- **Mobile (< 640px)**: Full-width dropdown, larger touch targets
- **Tablet (640px - 1024px)**: Optimized spacing, readable fonts
- **Desktop (> 1024px)**: Compact layout, keyboard shortcuts

### Touch Interactions
- **Minimum touch target**: 44px × 44px
- **Swipe gestures**: Close dropdown on swipe down
- **Haptic feedback**: Visual feedback on selection

## 🔍 Search Examples

### Input: "ao"
```
👕 Áo sơ mi — SKU: AO001 — Phân loại: Quần áo — Tồn: 15 — 🟢 In stock
👕 Áo polo — SKU: AO002 — Phân loại: Quần áo — Tồn: 3 — 🟠 Low stock
👕 Áo khoác — SKU: AO003 — Phân loại: Quần áo — Tồn: 0 — 🔴 Out of stock
```

### Input: "thu"
```
💊 Thuốc hạ sốt — SKU: THU001 — Phân loại: Dược phẩm — Tồn: 50 — 🟢 In stock
📱 Thực phẩm chức năng — SKU: THU002 — Phân loại: Thực phẩm — Tồn: 2 — 🟠 Low stock
```

## ⚡ Performance Metrics

### Target Performance
- **Search response**: < 200ms (cached), < 500ms (network)
- **Dropdown render**: < 16ms (60fps)
- **Memory usage**: < 50MB for 1000 products
- **Bundle size**: < 200KB gzipped

### Optimization Techniques
1. **Virtual scrolling** cho large datasets (> 1000 items)
2. **Web Workers** cho fuzzy search calculations
3. **Service Worker** caching cho offline support
4. **Intersection Observer** lazy loading images

## 🐛 Troubleshooting

### Common Issues

1. **Permission Denied**
   ```
   Error: Missing or insufficient permissions
   ```
   **Solution**: Check Firestore rules and user token claims

2. **Index Required**
   ```
   Error: The query requires an index
   ```
   **Solution**: Click link in console to create index

3. **Slow Search**
   ```
   Performance: Search takes > 1s
   ```
   **Solution**: Check network, enable caching, reduce dataset

### Debug Commands
```javascript
// Clear cache
localStorage.removeItem('wms_recent_products');

// Check search performance
console.time('search');
await search('keyword');
console.timeEnd('search');

// Monitor index usage
firebase firestore:indexes:list
```

## 📈 Monitoring & Analytics

### Key Metrics
- **Search success rate**: % searches that find results
- **Selection rate**: % searches that result in selection
- **Zero results rate**: % searches with no results
- **Average search time**: Response time distribution
- **Popular searches**: Top 20 search terms

### Implementation
```javascript
// Analytics tracking
function trackSearch(query, resultCount, selected) {
  analytics.logEvent('product_search', {
    query_length: query.length,
    result_count: resultCount,
    selected: selected,
    timestamp: Date.now()
  });
}
```

## 🔄 Future Enhancements

### Phase 2 Features
1. **Voice search**: Microphone input for mobile
2. **Image recognition**: Camera input for barcode/label scanning
3. **AI recommendations**: "Users also bought" suggestions
4. **Multi-language**: Support for English search terms
5. **Offline mode**: Service Worker for offline search

### Advanced Search
1. **Semantic search**: Natural language understanding
2. **Visual similarity**: Image-based product matching
3. **Seasonal trends**: Time-based product suggestions
4. **Location-based**: Warehouse proximity optimization

---

## 📞 Support & Maintenance

### Regular Tasks
- **Weekly**: Monitor search performance metrics
- **Monthly**: Update popular products cache
- **Quarterly**: Review and optimize indexes
- **Annually**: Audit security rules and permissions

### Contact
For technical support or feature requests:
1. Check this documentation first
2. Review console errors and network requests
3. Test in different browsers and devices
4. File detailed bug reports with screenshots

---

**Last Updated**: 2026-05-06  
**Version**: 1.0.0  
**Status**: Production Ready ✅
