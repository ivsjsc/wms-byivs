# KẾ HOẠCH TRIỂN KHAI QUẢN TRỊ ĐỐI TÁC
## WMS by IVS - Suppliers / Customers / Carriers

---

### PHASE 1: SCHEMA & CRUD CƠ BẢN (2 ngày)

#### 1.1 Database Schema (Firestore)
```typescript
// Suppliers
interface Supplier {
  id: string; code: string; name: string; legalName?: string;
  taxId?: string; category?: string; contactPerson?: string;
  phone?: string; email?: string; address?: string; city?: string;
  bankName?: string; bankAccount?: string; paymentTerms?: string;
  creditLimit?: number; rating?: number; status: 'ACTIVE' | 'PAUSED' | 'BLACKLIST';
  totalPurchase?: number; lastPurchaseDate?: string; txnCount?: number;
  createdBy: string; createdAt: Timestamp; updatedAt: Timestamp;
}

// Customers  
interface Customer {
  id: string; code: string; type: 'INDIVIDUAL' | 'BUSINESS';
  name: string; legalName?: string; taxId?: string; phone: string;
  email?: string; address?: string; city?: string;
  tier: 'VIP' | 'REGULAR' | 'NEW' | 'WHOLESALE';
  source?: string; birthday?: string; creditLimit?: number;
  paymentTerms?: string; outstandingDebt?: number;
  status: 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
  totalSpent?: number; orderCount?: number; avgOrderValue?: number;
  lastOrderDate?: string; createdBy: string; createdAt: Timestamp; updatedAt: Timestamp;
}

// Carriers
interface Carrier {
  id: string; code: string; name: string; shortName?: string;
  serviceTypes: string[]; contactPerson?: string; phone?: string;
  email?: string; address?: string; apiUrl?: string; apiKey?: string;
  webhookUrl?: string; trackingUrlTemplate?: string;
  basePrice?: number; pricePerKm?: number; pricePerKg?: number;
  totalShipments?: number; onTimeRate?: number; avgDeliveryDays?: number;
  damageRate?: number; avgCost?: number;
  status: 'ACTIVE' | 'PAUSED' | 'TERMINATED';
  contractStartDate?: string; contractEndDate?: string;
  createdBy: string; createdAt: Timestamp; updatedAt: Timestamp;
}
```

#### 1.2 Component Structure
```
src/pages/admin/
├── Suppliers.tsx          # Main list view
├── Customers.tsx          # Main list view  
├── Carriers.tsx           # Main list view
└── components/
    ├── SupplierDrawer.tsx    # Detail drawer 3-tab
    ├── CustomerDrawer.tsx     # Detail drawer 4-tab
    ├── CarrierDrawer.tsx      # Detail drawer 4-tab
    └── autocomplete/
        ├── SupplierAutocomplete.tsx
        ├── CustomerAutocomplete.tsx
        └── CarrierAutocomplete.tsx

src/hooks/
├── useSuppliers.ts        # Realtime data + CRUD
├── useCustomers.ts        # Realtime data + CRUD
└── useCarriers.ts         # Realtime data + CRUD

src/lib/
├── partnerTypes.ts        # TypeScript interfaces
└── partnerUtils.ts        # Helper functions
```

#### 1.3 Daily Tasks
**Day 1:**
- [ ] Create TypeScript interfaces and types
- [ ] Setup Firestore collections structure
- [ ] Implement useSuppliers hook with CRUD
- [ ] Build Suppliers.tsx main view with VirtualTable
- [ ] Create SupplierDrawer.tsx with 3 tabs

**Day 2:**
- [ ] Implement useCustomers hook with CRUD
- [ ] Build Customers.tsx main view
- [ ] Create CustomerDrawer.tsx with 4 tabs
- [ ] Implement useCarriers hook with CRUD
- [ ] Build Carriers.tsx main view + CarrierDrawer.tsx

---

### PHASE 2: TÍCH HỢP MODULE HIỆN CÓ (1 ngày)

#### 2.1 Integration Points
```typescript
// Inbound.tsx - Supplier integration
<FormField label="Nhà cung cấp">
  <SupplierAutocomplete
    value={formData.supplier}
    onChange={(supplier) => updateField('supplier', supplier?.code)}
    placeholder="Chọn hoặc nhập mới NCC"
  />
</FormField>

// Orders.tsx - Customer integration  
<FormField label="Khách hàng">
  <CustomerAutocomplete
    value={orderData.customer}
    onChange={(customer) => updateOrder('customer', customer?.code)}
    filterByType="BUSINESS" // Optional filter
  />
</FormField>

// Logistic.tsx - Carrier integration
<FormField label="Đơn vị vận chuyển">
  <CarrierAutocomplete
    value={shippingData.carrier}
    onChange={(carrier) => updateShipping('carrier', carrier?.code)}
    serviceType="DOMESTIC" // Optional filter
  />
</FormField>
```

#### 2.2 Auto-compute Functions
```typescript
// Update supplier stats after IN transaction
export async function updateSupplierStats(
  orgId: string, 
  supplierCode: string, 
  transactionTotal: number
) {
  const supplierRef = doc(db, `organizations/${orgId}/suppliers`, supplierCode);
  await updateDoc(supplierRef, {
    totalPurchase: increment(transactionTotal),
    txnCount: increment(1),
    lastPurchaseDate: new Date().toISOString()
  });
}

// Update customer tier after order
export async function updateCustomerStats(
  orgId: string,
  customerCode: string, 
  orderTotal: number
) {
  // Update totalSpent, orderCount, lastOrderDate
  // Auto-calculate tier based on totalSpent
}
```

---

### PHASE 3: KPI & CẢNH BÁO REALTIME (2 ngày)

#### 3.1 Carrier KPI Dashboard
```typescript
// Carrier performance metrics
interface CarrierKPI {
  carrierId: string;
  period: '7d' | '30d' | '90d';
  totalShipments: number;
  onTimeRate: number;        // 0-1
  avgDeliveryDays: number;
  damageRate: number;       // 0-1  
  avgCost: number;
  trend: 'UP' | 'DOWN' | 'STABLE';
}

// Mini dashboard component
const CarrierKPIDashboard = () => (
  <div className="grid grid-cols-4 gap-4 mb-6">
    <KPICard title="Carriers" value="6" icon="truck" />
    <KPICard title="On-time" value="92%" icon="clock" trend="up" />
    <KPICard title="Avg Cost" value="₫35K" icon="dollar" />
    <KPIAlert title="⚠ J&T Express" desc="78% on-time (↓12%)" />
  </div>
);
```

#### 3.2 Alert System
```typescript
// Alert thresholds
const ALERT_THRESHOLDS = {
  CARRIER_ON_TIME_MIN: 0.85,
  CARRIER_DAMAGE_MAX: 0.02,
  CUSTOMER_DEBT_OVERDUE: 30 // days
};

// Cloud function for alerts
export const alertEngine = functions.https.onCall(async (data, context) => {
  // Check carrier performance
  // Check customer overdue debt  
  // Send notifications via NotificationContext
});
```

---

### PHASE 4: MOBILE & EXPORT (1 ngày)

#### 4.1 Mobile Adaptations
```typescript
// Mobile card view for < 768px
const MobileCustomerCard = ({ customer }: { customer: Customer }) => (
  <div className="bg-card rounded-lg p-4 mb-3">
    <div className="flex justify-between items-start">
      <div>
        <div className="font-medium">{customer.name}</div>
        <div className="text-sm text-muted">{customer.code} · {getTierIcon(customer.tier)}</div>
        <div className="text-sm">{customer.phone}</div>
      </div>
      <div className="text-right">
        <div className="font-medium">₫{formatNumber(customer.totalSpent || 0)}</div>
        {customer.outstandingDebt > 0 && (
          <div className="text-sm text-destructive">Nợ ₫{formatNumber(customer.outstandingDebt)}</div>
        )}
      </div>
    </div>
  </div>
);
```

#### 4.2 Export Functions
```typescript
// Export to CSV/Excel/PDF
export const exportSuppliers = async (suppliers: Supplier[], format: 'csv' | 'excel' | 'pdf') => {
  switch (format) {
    case 'csv':
      return exportToCSV(suppliers, 'suppliers');
    case 'excel': 
      return exportToExcel(suppliers, 'suppliers', ['Báo cáo Nhà cung cấp', new Date()]);
    case 'pdf':
      return exportToPDF(suppliers, 'suppliers', 'Báo cáo Nhà cung cấp');
  }
};
```

---

### PHASE 5: I18N & FINAL TOUCHES (0.5 ngày)

#### 5.1 Multi-language Support
```typescript
// Add to src/lib/i18n.ts
const partnerTranslations = {
  'supplier.title': { vi: 'Nhà cung cấp', en: 'Suppliers' },
  'supplier.add': { vi: 'Thêm NCC', en: 'Add Supplier' },
  'supplier.code': { vi: 'Mã NCC', en: 'Supplier Code' },
  'supplier.rating': { vi: 'Xếp hạng', en: 'Rating' },
  'customer.title': { vi: 'Khách hàng', en: 'Customers' },
  'customer.tier': { vi: 'Hạng KH', en: 'Tier' },
  'carrier.title': { vi: 'Đơn vị vận chuyển', en: 'Carriers' },
  'carrier.onTimeRate': { vi: 'Tỷ lệ đúng hạn', en: 'On-Time Rate' }
};
```

---

### KỸ THUẬT & DEPENDENCIES

#### Required Packages
```json
{
  "dependencies": {
    "xlsx": "^0.18.5",        // Excel export
    "jspdf": "^2.5.1",        // PDF export  
    "jspdf-autotable": "^3.5.31"
  }
}
```

#### Firestore Rules
```javascript
// organizations/{orgId}/suppliers/{id}
match /suppliers/{id} {
  allow read: if isMember(orgId);
  allow create: if isAdmin(orgId) || isWarehouseManager(orgId);
  allow update: if isAdmin(orgId) || isWarehouseManager(orgId);
  allow delete: if isOwner(orgId) || isAdmin(orgId);
}
```

#### Component Reuse Map
| Existing Component | New Usage |
|-------------------|-----------|
| VirtualTable | All 3 main views |
| SkuAutocomplete | Pattern for 3 autocomplete components |
| OcrImportDialog | Import business cards/licenses |
| Drawer pattern | Detail drawers |
| useWarehouses | Pattern for useSuppliers/useCustomers/useCarriers |

---

### RISKS & MITIGATIONS

| Risk | Impact | Mitigation |
|------|--------|------------|
| Data migration complexity | High | Start with empty collections, provide import tools |
| Performance with large datasets | Medium | Use VirtualTable, implement pagination |
| Realtime updates conflicts | Low | Use Firestore transactions, optimistic updates |
| Mobile UX complexity | Medium | Test on actual devices, use bottom-sheet pattern |

---

### SUCCESS METRICS

- **Time to complete**: 6.5 days total
- **Code reuse**: 70% from existing components
- **Performance**: <100ms load time for <1000 records  
- **Mobile usability**: 100% functional on mobile devices
- **Data integrity**: 0 orphaned records, proper foreign key relationships

---

### NEXT STEPS

1. **Immediate**: Create TypeScript interfaces and database schema
2. **Day 1-2**: Build CRUD interfaces with VirtualTable
3. **Day 3**: Integrate with existing Inbound/Orders/Logistic modules
4. **Day 4-5**: Add KPI dashboards and real-time alerts
5. **Day 6**: Mobile optimization and export functionality
6. **Day 6.5**: I18n, testing, documentation

---

*File kế hoạch này sẽ được cập nhật trong quá trình triển khai để phản ánh các thay đổi và quyết định thực tế.*
