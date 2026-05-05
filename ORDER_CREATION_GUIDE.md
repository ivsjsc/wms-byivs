# Order Creation Enhancement Guide

## 🎯 Objective
Mở rộng màn hình Tạo đơn hàng để hỗ trợ chọn Đối tác/Khách hàng và tự động điền thông tin sản phẩm từ SKU.

## ✅ Features Implemented

### 1. **Customer Selection Component** (`CustomerSelector.tsx`)
- **Smart Search**: Autocomplete with debounced search (300ms)
- **Multiple Customer Types**: Công ty, Chi nhánh, Cá nhân
- **Status Badges**: Visual indicators for customer status
- **Auto-fill Information**: Automatically populate order form when customer selected
- **Create/Edit Modal**: Full CRUD operations with validation
- **Role-based Permissions**: Only authorized users can manage customers

### 2. **Product Auto-fill Hook** (`useProductAutoFill.ts`)
- **SKU-based Search**: Exact match → barcode → name prefix → fuzzy search
- **Real-time Stock Display**: Current inventory levels and status
- **Caching Strategy**: Session cache + recent products tracking
- **Debounced Input**: 200ms delay for optimal UX
- **Error Handling**: Comprehensive error states and user feedback

### 3. **Security & Performance**
- **Firestore Rules**: Role-based access control for customer data
- **Composite Indexes**: Optimized queries for customer search
- **Audit Trail**: Track all customer changes with timestamps

## 🔧 Technical Implementation

### Customer Data Model
```typescript
interface Customer {
  id: string;
  type: 'company' | 'branch' | 'individual';
  code: string;
  name: string;
  taxId?: string;
  addresses: {
    billing: { line1?: string; city?: string; postal?: string; country?: string };
    shipping: { line1?: string; city?: string; postal?: string; country?: string };
  };
  contacts: Array<{
    name: string;
    phone?: string;
    email?: string;
    role: 'primary' | 'billing' | 'technical';
  }>;
  paymentTerms?: string;
  status: 'active' | 'low_credit' | 'suspended' | 'terminated';
  orgId: string;
  createdBy?: string;
  createdAt?: any;
  updatedBy?: string;
  updatedAt?: any;
}
```

### Product Auto-fill Data Model
```typescript
interface ProductInfo {
  id: string;
  sku: string;
  name: string;
  unit?: string;
  stock?: number;
  status?: 'active' | 'discontinued';
  lowStockThreshold?: number;
  price?: number;
  category?: string;
  barcode?: string;
  location?: string;
  binLocation?: string;
  lastUsedAt?: any;
}
```

## 📱 UI/UX Features

### Customer Selection
- **Search Placeholder**: "Chọn khách hàng (tùy chọn) — nhập tên, mã, hoặc mã số thuế…"
- **Type Badges**: Visual indicators for company/branch/individual
- **Status Indicators**: Color-coded badges (green/orange/red/gray)
- **Contact Display**: Show primary contact with phone/email
- **Address Display**: Separate billing and shipping addresses
- **Mobile Responsive**: Full-width dropdown, touch-friendly interface

### Product Auto-fill
- **Trigger**: Input change or blur with minimum 1 character
- **Loading States**: Spinner during search operations
- **Multiple Results**: Modal selection when multiple matches found
- **No Results**: Clear message with "Create new product" option
- **Stock Warnings**: Alerts for out-of-stock or discontinued items

## 🔍 Search Algorithms

### Customer Search Priority
1. **Code match** (highest priority)
2. **Name prefix match**
3. **Phone number match**
4. **Email match**
5. **Tax ID match**

### Product Search Priority
1. **Exact SKU match** (highest priority)
2. **Barcode match**
3. **Name prefix search**
4. **Fuzzy search** (Fuse.js with threshold 0.35)

## 📊 Firestore Security Rules

### Customer Access Control
```javascript
match /customers/{customerId} {
  allow read: if request.auth != null 
    && request.auth.token.role in ['owner','admin','sales','staff']
    && request.auth.token.orgId == orgId;
  allow create: if request.auth != null 
    && request.auth.token.role in ['owner','admin'];
  allow update: if request.auth != null 
    && request.auth.token.role in ['owner','admin'];
  allow delete: if request.auth != null 
    && request.auth.token.role == 'owner';
}
```

### Product Access Control
```javascript
match /organizations/{orgId}/products/{productId} {
  allow read: if request.auth != null 
    && request.auth.token.role in ['owner','admin','thukho','ketoankho','warehouse'];
  allow list: if request.auth != null 
    && request.auth.token.role in ['owner','admin','thukho','ketoankho','warehouse'];
}
```

## 📈 Performance Indexes

### Customer Indexes
```json
{
  "collectionGroup": "customers",
  "fields": [
    { "fieldPath": "orgId", "order": "ASCENDING" },
    { "fieldPath": "type", "order": "ASCENDING" },
    { "fieldPath": "status", "order": "ASCENDING" },
    { "fieldPath": "name", "order": "ASCENDING" }
  ],
  "fields": [
    { "fieldPath": "orgId", "order": "ASCENDING" },
    { "fieldPath": "type", "order": "ASCENDING" },
    { "fieldPath": "active", "order": "ASCENDING" },
    { "fieldPath": "code", "order": "ASCENDING" }
  ],
  "fields": [
    { "fieldPath": "orgId", "order": "ASCENDING" },
    { "fieldPath": "active", "order": "ASCENDING" },
    { "fieldPath": "taxId", "order": "ASCENDING" },
    { "fieldPath": "name", "order": "ASCENDING" }
  ],
  "fields": [
    { "fieldPath": "orgId", "order": "ASCENDING" },
    { "fieldPath": "active", "order": "ASCENDING" },
    { "fieldPath": "phone", "order": "ASCENDING" },
    { "fieldPath": "email", "order": "ASCENDING" }
  ],
  "fields": [
    { "fieldPath": "orgId", "order": "ASCENDING" },
    { "fieldPath": "active", "order": "ASCENDING" },
    { "fieldPath": "createdAt", "order": "DESCENDING" },
    { "fieldPath": "updatedAt", "order": "DESCENDING" }
  ]
}
```

## 🚀 Usage Examples

### Basic Customer Selection
```typescript
import CustomerSelector from '@/components/orders/CustomerSelector';

function OrderForm() {
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const handleCustomerSelect = (customer) => {
    setSelectedCustomer(customer);
    // Auto-fill order form with customer data
  };

  return (
    <CustomerSelector
      selectedCustomer={selectedCustomer}
      onCustomerSelect={handleCustomerSelect}
      showStatus={true}
      allowCreate={true}
    />
  );
}
```

### Product Auto-fill Integration
```typescript
import { useProductAutoFill } from '@/hooks/useProductAutoFill';

function OrderForm() {
  const [productInfo, setProductInfo] = useState<ProductInfo | null>(null);
  const [productError, setProductError] = useState<string | null>(null);

  const handleProductFound = (product: ProductInfo) => {
    setProductInfo(product);
    setProductError(null);
    // Auto-fill form fields
    document.getElementById('productName')?.focus();
  };

  const handleProductNotFound = (sku: string) => {
    setProductError(`Không tìm thấy sản phẩm với SKU: ${sku}`);
  };

  const { searchProduct, isLoading } = useProductAutoFill({
    onProductFound: handleProductFound,
    onProductNotFound: handleProductNotFound,
    debounceMs: 200,
    minSkuLength: 1
  });

  return (
    <div>
      <input
        type="text"
        placeholder="Nhập SKU để tự động điền thông tin sản phẩm"
        onChange={(e) => searchProduct(e.target.value)}
        disabled={isLoading}
      />
      {productInfo && (
        <div className="product-info">
          <h3>{productInfo.name}</h3>
          <p>Tồn kho: {productInfo.stock} {productInfo.unit}</p>
          <p>Trạng thái: {productInfo.status}</p>
        </div>
      )}
      {productError && (
        <div className="error-message">{productError}</div>
      )}
    </div>
  );
}
```

## 🐛 Troubleshooting

### Common Issues

1. **Permission Denied Errors**
   ```
   Error: Missing or insufficient permissions
   ```
   **Solution**: Check Firestore rules and user token claims

2. **Index Required Errors**
   ```
   Error: The query requires an index
   ```
   **Solution**: Click link in console to create composite index

3. **Search Not Working**
   ```
   Error: No results returned for known SKU
   ```
   **Solution**: Check product data and search algorithm

### Debug Commands
```javascript
// Clear customer cache
localStorage.removeItem('wms_recent_customers');

// Check search performance
console.time('customerSearch');
await searchCustomers('query');
console.timeEnd('customerSearch');

// Monitor index usage
firebase firestore:indexes:list
```

## 📈 Monitoring & Analytics

### Key Metrics
- **Customer Search Success Rate**: % searches that find results
- **Product Auto-fill Success Rate**: % SKU inputs that return products
- **Average Response Time**: Search and auto-fill performance
- **Error Rates**: Permission denied, index required, network errors

### Implementation
```javascript
// Analytics tracking
function trackCustomerSearch(query, resultCount, selected) {
  analytics.logEvent('customer_search', {
    query_length: query.length,
    result_count: resultCount,
    selected: selected,
    timestamp: Date.now()
  });
}

function trackProductSkuSearch(sku, found, product) {
  analytics.logEvent('product_sku_search', {
    sku: sku,
    found: found,
    product_id: product?.id,
    timestamp: Date.now()
  });
}
```

## 🔄 Future Enhancements

### Phase 2 Features
1. **Advanced Search**: Natural language processing for customer search
2. **Duplicate Detection**: Alert when creating duplicate customers
3. **Bulk Import**: CSV/Excel import for customer data
4. **Customer Portal**: Self-service customer portal for order history
5. **Mobile App**: Native app for field scanning and order creation

### Advanced Search
1. **AI-powered Search**: Semantic understanding of search queries
2. **Voice Search**: Microphone input for hands-free searching
3. **Image Recognition**: Business card scanning for customer creation
4. **Predictive Text**: Auto-complete suggestions based on typing patterns

---

## 📞 Support & Maintenance

### Regular Tasks
- **Weekly**: Monitor search performance and error rates
- **Monthly**: Update customer data quality and validation rules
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
