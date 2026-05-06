# WMS Auto-Load Products Logic for Nhập/Xuất kho

## 🎯 Mục tiêu
Tự động load dữ liệu từ bảng Hàng hóa khi người dùng mở chức năng Nhập kho hoặc Xuất kho, giúp giảm thao tác thủ công và tăng tốc độ nhập liệu.

---

## 🏗️ Architecture Design

### 1. **Data Flow Architecture**
```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Hàng hóa      │    │  API Layer      │    │  Frontend      │
│  (Firestore)   │◄──►│  (Products)     │◄──►│  Components    │
└─────────────────┘    └──────────────────┘    └─────────────────┘
        ▲                       ▲                       ▲
        │                       │                       │
        └───────────────────────┴───────────────────────┘
                    Real-time Data Sync
```

### 2. **Component Integration Points**
- **Inbound.tsx**: Nhập kho component
- **Outbound.tsx**: Xuất kho component  
- **useProducts.ts**: Products data hook
- **ProductSelector.tsx**: New component for product selection

---

## 🔧 Technical Implementation

### **1. API Request Structure**

#### **A. Load Products for Nhập kho**
```json
{
  "endpoint": "/api/products/for-inbound",
  "method": "GET",
  "params": {
    "organizationId": "org_123",
    "filters": {
      "status": "active",
      "includeInactive": false
    },
    "pagination": {
      "limit": 100,
      "offset": 0
    }
  },
  "response": {
    "products": [
      {
        "sku": "SP001",
        "tenHang": "Nước suối La Vie",
        "barcode": "8934567890123",
        "dvt": "chai",
        "ton": 50,
        "giaNhap": 8000,
        "giaBan": 10000,
        "trangThai": "Đang bán",
        "nhomHang": "Nước giải khát",
        "kho": "Kho chính"
      }
    ],
    "total": 150,
    "hasMore": true
  }
}
```

#### **B. Load Products for Xuất kho**
```json
{
  "endpoint": "/api/products/for-outbound", 
  "method": "GET",
  "params": {
    "organizationId": "org_123",
    "warehouseId": "kho_001",
    "filters": {
      "status": "active",
      "stockGreaterThan": 0,
      "includeZeroStock": false
    },
    "search": {
      "query": "",
      "fields": ["sku", "tenHang", "barcode", "nhomHang"]
    }
  },
  "response": {
    "products": [
      {
        "sku": "SP001",
        "tenHang": "Nước suối La Vie", 
        "barcode": "8934567890123",
        "dvt": "chai",
        "ton": 50,
        "giaBan": 10000,
        "trangThai": "Đang bán",
        "nhomHang": "Nước giải khát",
        "kho": "Kho chính",
        "viTri": "A1-B2",
        "ngayHetHan": "2025-12-31"
      }
    ]
  }
}
```

### **2. Database Query Logic**

#### **A. Firestore Query for Nhập kho**
```javascript
// Load active products for inbound
const loadInboundProducts = async (orgId, warehouseId = null) => {
  const q = query(
    collection(db, `organizations/${orgId}/hanghoa`),
    where('trangThai', '==', 'Đang bán'),
    where('active', '==', true),
    orderBy('tenHang'),
    limit(100)
  );
  
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
};
```

#### **B. Firestore Query for Xuất kho**
```javascript
// Load products with stock for outbound
const loadOutboundProducts = async (orgId, warehouseId) => {
  // First get products with stock > 0
  const productsQuery = query(
    collection(db, `organizations/${orgId}/hanghoa`),
    where('trangThai', '==', 'Đang bán'),
    where('active', '==', true),
    orderBy('tenHang'),
    limit(100)
  );
  
  const productsSnapshot = await getDocs(productsQuery);
  const products = productsSnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
  
  // Then get stock levels for each product
  const stockPromises = products.map(async (product) => {
    const stockQuery = query(
      collection(db, `organizations/${orgId}/inventory`),
      where('sku', '==', product.sku),
      where('warehouseId', '==', warehouseId)
    );
    const stockSnapshot = await getDocs(stockQuery);
    const stock = stockSnapshot.docs.reduce((sum, doc) => 
      sum + (doc.data().quantity || 0), 0
    );
    
    return {
      ...product,
      ton: stock,
      available: stock > 0
    };
  });
  
  return Promise.all(stockPromises);
};
```

---

## 🎨 UI/UX Design

### **1. Product Selector Component**
```typescript
interface ProductSelectorProps {
  mode: 'inbound' | 'outbound';
  warehouseId?: string;
  onProductSelect: (product: Product) => void;
  onMultiSelect?: (products: Product[]) => void;
  disabled?: boolean;
}

const ProductSelector: React.FC<ProductSelectorProps> = ({
  mode,
  warehouseId,
  onProductSelect,
  onMultiSelect
}) => {
  // Load products based on mode
  const { products, loading, error } = useProductsForMode(mode, warehouseId);
  
  return (
    <div className="product-selector">
      {/* Search and Filter */}
      <ProductSearch 
        onSearch={handleSearch}
        filters={getFiltersForMode(mode)}
      />
      
      {/* Product List */}
      <ProductList 
        products={filteredProducts}
        loading={loading}
        onSelect={onProductSelect}
        onMultiSelect={onMultiSelect}
        mode={mode}
      />
      
      {/* Pagination */}
      <Pagination {...paginationProps} />
    </div>
  );
};
```

### **2. Enhanced Inbound/Outbound Rows**
```typescript
// Enhanced row with product selector
const EnhancedInboundRow = ({ index, item, onUpdate, warehouseId }) => {
  const [showSelector, setShowSelector] = useState(false);
  
  return (
    <tr className="border-b">
      {/* Product Selection Button */}
      <td>
        <button 
          onClick={() => setShowSelector(true)}
          className="btn-select-product"
        >
          <Search className="h-4 w-4" />
          Chọn sản phẩm
        </button>
        
        {/* Product Selector Modal */}
        {showSelector && (
          <ProductSelectorModal
            mode="inbound"
            warehouseId={warehouseId}
            onSelect={(product) => {
              onUpdate(index, {
                sku: product.sku,
                tenHang: product.tenHang,
                dvt: product.dvt,
                barcode: product.barcode,
                giaNhap: product.giaNhap
              });
              setShowSelector(false);
            }}
            onClose={() => setShowSelector(false)}
          />
        )}
      </td>
      
      {/* Auto-filled fields */}
      <td>
        <input 
          value={item.sku} 
          readOnly 
          className="bg-gray-100"
        />
      </td>
      <td>
        <input 
          value={item.tenHang} 
          readOnly 
          className="bg-gray-100"
        />
      </td>
      {/* ... other fields */}
    </tr>
  );
};
```

---

## 🔄 Workflow Implementation

### **1. Nhập kho Workflow**
```
1. Mở màn hình Nhập kho
   ↓
2. Tự động load danh sách sản phẩm đang bán
   ↓
3. Hiển thị Product Selector với:
   - Search by SKU/Tên/Barcode
   - Filter by Nhóm hàng
   - Sort by Tên hàng/Tồn kho
   ↓
4. Người dùng chọn sản phẩm
   ↓
5. Auto-fill thông tin:
   - SKU, Tên hàng, ĐVT, Barcode
   - Giá nhập (nếu có)
   - Nhà cung cấp (nếu có)
   ↓
6. Người dùng nhập số lượng nhập
   ↓
7. Validate và lưu phiếu nhập
```

### **2. Xuất kho Workflow**
```
1. Mở màn hình Xuất kho
   ↓
2. Chọn kho xuất
   ↓
3. Tự động load sản phẩm có tồn > 0 tại kho đã chọn
   ↓
4. Hiển thị Product Selector với:
   - Real-time stock levels
   - Filter by Nhóm hàng
   - Warning cho low stock
   ↓
5. Người dùng chọn sản phẩm
   ↓
6. Auto-fill thông tin:
   - SKU, Tên hàng, ĐVT, Barcode
   - Tồn hiện tại
   - Giá bán
   ↓
7. Người dùng nhập số lượng xuất (≤ tồn)
   ↓
8. Validate và lưu phiếu xuất
```

---

## 📱 Mobile Optimization

### **1. Touch-Friendly Interface**
```css
.product-selector-mobile {
  /* Large touch targets */
  .product-item {
    min-height: 44px;
    padding: 12px;
  }
  
  /* Swipe actions */
  .product-row {
    transform: translateX(0);
    transition: transform 0.2s;
  }
  
  .product-row.swiped {
    transform: translateX(-80px);
  }
}
```

### **2. Barcode Scanning Integration**
```typescript
const BarcodeScanner = ({ onScan }) => {
  const startScanning = async () => {
    try {
      const barcode = await scanBarcode();
      const product = await findProductByBarcode(barcode);
      if (product) {
        onScan(product);
      } else {
        alert('Không tìm thấy sản phẩm với barcode này');
      }
    } catch (error) {
      console.error('Barcode scanning error:', error);
    }
  };
  
  return (
    <button onClick={startScanning} className="btn-scan">
      <Camera className="h-5 w-5" />
      Quét Barcode
    </button>
  );
};
```

---

## ⚡ Performance Optimization

### **1. Caching Strategy**
```typescript
// Multi-level cache
const productCache = {
  // L1: Memory cache (current session)
  memory: new Map<string, Product[]>(),
  
  // L2: IndexedDB (persistent)
  indexedDB: new ProductCacheDB(),
  
  // L3: Firestore (source of truth)
  firestore: null,
  
  async getProducts(mode, warehouseId) {
    const cacheKey = `${mode}_${warehouseId}`;
    
    // Check L1 cache
    if (this.memory.has(cacheKey)) {
      return this.memory.get(cacheKey);
    }
    
    // Check L2 cache
    const cached = await this.indexedDB.get(cacheKey);
    if (cached && !this.isExpired(cached)) {
      this.memory.set(cacheKey, cached.data);
      return cached.data;
    }
    
    // Fetch from L3
    const products = await this.fetchFromFirestore(mode, warehouseId);
    
    // Update all cache levels
    this.memory.set(cacheKey, products);
    await this.indexedDB.set(cacheKey, {
      data: products,
      timestamp: Date.now()
    });
    
    return products;
  }
};
```

### **2. Lazy Loading & Virtual Scrolling**
```typescript
const VirtualProductList = ({ products }) => {
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: 20 });
  const containerRef = useRef();
  
  const handleScroll = useCallback(
    throttle(() => {
      const { scrollTop, clientHeight } = containerRef.current;
      const itemHeight = 60; // Approximate height
      const start = Math.floor(scrollTop / itemHeight);
      const end = start + Math.ceil(clientHeight / itemHeight) + 5;
      
      setVisibleRange({ start, end });
    }, 100),
    []
  );
  
  const visibleProducts = products.slice(visibleRange.start, visibleRange.end);
  
  return (
    <div 
      ref={containerRef}
      onScroll={handleScroll}
      className="virtual-list"
      style={{ height: '400px', overflow: 'auto' }}
    >
      <div style={{ height: products.length * 60 }}>
        {visibleProducts.map((product, index) => (
          <ProductItem 
            key={product.sku}
            product={product}
            style={{ 
              position: 'absolute',
              top: (visibleRange.start + index) * 60,
              width: '100%'
            }}
          />
        ))}
      </div>
    </div>
  );
};
```

---

## 🔍 Search & Filter Logic

### **1. Advanced Search Algorithm**
```typescript
const advancedSearch = (products, query, filters) => {
  // Normalize Vietnamese text
  const normalizedQuery = vietnameseNormalize(query.toLowerCase());
  
  return products.filter(product => {
    // Text search in multiple fields
    const searchableText = [
      product.sku,
      product.tenHang,
      product.barcode,
      product.nhomHang
    ].join(' ').toLowerCase();
    
    const matchesSearch = !query || 
      searchableText.includes(normalizedQuery);
    
    // Filter conditions
    const matchesCategory = !filters.nhomHang || 
      product.nhomHang === filters.nhomHang;
    
    const matchesStock = filters.mode === 'inbound' || 
      (filters.mode === 'outbound' && product.ton > 0);
    
    const matchesStatus = product.trangThai === 'Đang bán';
    
    return matchesSearch && matchesCategory && 
           matchesStock && matchesStatus;
  }).sort((a, b) => {
    // Sort by relevance then by name
    if (query) {
      const aRelevance = calculateRelevance(a, normalizedQuery);
      const bRelevance = calculateRelevance(b, normalizedQuery);
      if (aRelevance !== bRelevance) return bRelevance - aRelevance;
    }
    return a.tenHang.localeCompare(b.tenHang);
  });
};

const calculateRelevance = (product, query) => {
  let score = 0;
  
  // Exact match in SKU gets highest score
  if (product.sku.toLowerCase() === query) score += 100;
  // Exact match in name gets high score
  if (product.tenHang.toLowerCase().includes(query)) score += 50;
  // Partial match gets lower score
  if (product.sku.toLowerCase().includes(query)) score += 30;
  if (product.tenHang.toLowerCase().includes(query)) score += 20;
  // Barcode match gets medium score
  if (product.barcode && product.barcode.includes(query)) score += 40;
  
  return score;
};
```

### **2. Vietnamese Text Normalization**
```typescript
const vietnameseNormalize = (text) => {
  return text
    // Normalize accents
    .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a')
    .replace(/[èéẹẻẽêềếệểễ]/g, 'e')
    .replace(/[ìíịỉĩ]/g, 'i')
    .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
    .replace(/[ùúụủũưừứựửữ]/g, 'u')
    .replace(/[ỳýỵỷỹ]/g, 'y')
    .replace(/[đ]/g, 'd')
    // Remove special characters
    .replace(/[^\w\s]/g, '')
    .trim();
};
```

---

## 📊 API Endpoints Specification

### **1. Products API**
```typescript
// GET /api/products/for-inbound
interface InboundProductsRequest {
  organizationId: string;
  filters?: {
    status?: string;
    category?: string;
    supplierId?: string;
  };
  pagination?: {
    limit?: number;
    offset?: number;
  };
  search?: {
    query?: string;
    fields?: string[];
  };
}

// GET /api/products/for-outbound  
interface OutboundProductsRequest {
  organizationId: string;
  warehouseId: string;
  filters?: {
    status?: string;
    stockGreaterThan?: number;
    category?: string;
  };
  pagination?: {
    limit?: number;
    offset?: number;
  };
  search?: {
    query?: string;
    fields?: string[];
  };
}
```

### **2. Response Format**
```typescript
interface ProductsResponse {
  success: boolean;
  data: {
    products: Product[];
    total: number;
    hasMore: boolean;
    pagination: {
      limit: number;
      offset: number;
      nextOffset?: number;
    };
  };
  errors?: string[];
  metadata?: {
    lastUpdated: string;
    cacheExpiry: string;
  };
}
```

---

## 🎯 Implementation Priority

### **Phase 1: Core Functionality** (Week 1)
- [ ] Basic product loading for inbound/outbound
- [ ] Simple product selector modal
- [ ] Auto-fill basic fields
- [ ] Search by SKU/Tên hàng

### **Phase 2: Enhanced Features** (Week 2)
- [ ] Advanced search with filters
- [ ] Barcode scanning integration
- [ ] Multi-select functionality
- [ ] Real-time stock updates

### **Phase 3: Performance & UX** (Week 3)
- [ ] Caching implementation
- [ ] Virtual scrolling for large lists
- [ ] Mobile optimization
- [ ] Loading states and error handling

### **Phase 4: Advanced Features** (Week 4)
- [ ] Vietnamese text normalization
- [ ] Relevance-based sorting
- [ ] Bulk operations
- [ ] Analytics integration

---

## 🧪 Testing Strategy

### **Unit Tests**
```typescript
describe('Product Loader', () => {
  test('should load active products for inbound', async () => {
    const products = await loadInboundProducts('org_123');
    expect(products).toHaveLength(expectedCount);
    expect(products[0].trangThai).toBe('Đang bán');
  });
  
  test('should load products with stock for outbound', async () => {
    const products = await loadOutboundProducts('org_123', 'kho_001');
    expect(products.every(p => p.ton > 0)).toBe(true);
  });
});
```

### **Integration Tests**
```typescript
describe('Product Selector Integration', () => {
  test('should auto-fill fields when product selected', async () => {
    render(<ProductSelector mode="inbound" />);
    
    const searchInput = screen.getByPlaceholderText('Tìm kiếm sản phẩm');
    fireEvent.change(searchInput, { target: { value: 'SP001' } });
    
    const productOption = await screen.findByText('Nước suối La Vie');
    fireEvent.click(productOption);
    
    expect(screen.getByDisplayValue('SP001')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Nước suối La Vie')).toBeInTheDocument();
  });
});
```

---

**Document này cung cấp implementation roadmap hoàn chỉnh cho việc auto-load products trong Nhập/Xuất kho workflow!** 🚀
