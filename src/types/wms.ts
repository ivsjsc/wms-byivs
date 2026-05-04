/**
 * Enhanced WMS Data Models
 * Supports FIFO/FEFO picking, location management, expiry tracking, and comprehensive operations
 */

// Core Product & Inventory Types
export interface Product {
  sku: string;
  name: string;
  barcode?: string;
  qrCode?: string;
  unit: string;
  category: string;
  description?: string;
  cost?: number;
  price?: number;
  status: ProductStatus;
  minStock: number;
  maxStock?: number;
  isExpiryRequired: boolean;
  isLotRequired: boolean;
  isSerialRequired: boolean;
  storageRequirements?: StorageRequirements;
  supplierIds?: string[];
  weight?: number; // kg
  dimensions?: {
    length: number; // cm
    width: number;  // cm
    height: number; // cm
  };
  createdAt: Date;
  updatedAt: Date;
  updatedBy: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  warehouseId: string;
  locationId: string;
  lot?: string;
  serial?: string;
  expiryDate?: Date;
  manufactureDate?: Date;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  status: InventoryStatus;
  qualityStatus: QualityStatus;
  lastScanned?: Date;
  createdAt: Date;
  updatedAt: Date;
  updatedBy: string;
}

// Location Management
export interface Warehouse {
  id: string;
  name: string;
  code: string;
  type: WarehouseType;
  address: string;
  totalArea: number; // sq meters
  operatingHours?: {
    open: string;
    close: string;
  };
  temperatureRange?: {
    min: number;
    max: number;
  };
  humidityRange?: {
    min: number;
    max: number;
  };
  isActive: boolean;
  zones: Zone[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Zone {
  id: string;
  warehouseId: string;
  name: string;
  code: string;
  type: ZoneType;
  area: number; // sq meters
  capacity: number; // total storage capacity
  utilizedCapacity: number;
  temperatureRange?: {
    min: number;
    max: number;
  };
  accessibility: AccessibilityLevel;
  restrictions?: string[]; // e.g., 'hazardous', 'temperature_controlled'
  shelves: Shelf[];
  isActive: boolean;
}

export interface Shelf {
  id: string;
  zoneId: string;
  name: string;
  code: string;
  level: number;
  section: string;
  capacity: number;
  dimensions: {
    length: number;
    width: number;
    height: number;
  };
  weightLimit: number; // kg
  bins: Bin[];
  isActive: boolean;
}

export interface Bin {
  id: string;
  shelfId: string;
  name: string;
  code: string;
  position: string; // e.g., 'A1', 'B2'
  capacity: number;
  currentVolume: number;
  weightLimit: number;
  currentWeight: number;
  allowedProductCategories?: string[];
  isMixedProductAllowed: boolean;
  isActive: boolean;
}

// Operations Management
export interface InboundOrder {
  id: string;
  orderNumber: string;
  type: InboundType;
  status: InboundStatus;
  supplierId: string;
  warehouseId: string;
  expectedDate: Date;
  actualDate?: Date;
  items: InboundItem[];
  totalItems: number;
  totalValue?: number;
  carrierInfo?: CarrierInfo;
  documents: Document[];
  qualityChecks: QualityCheck[];
  createdAt: Date;
  updatedAt: Date;
  createdById: string;
  approvedById?: string;
}

export interface InboundItem {
  id: string;
  orderId: string;
  sku: string;
  expectedQuantity: number;
  receivedQuantity: number;
  rejectedQuantity: number;
  lot?: string;
  expiryDate?: Date;
  unitCost?: number;
  qualityStatus: QualityStatus;
  notes?: string;
  locationId?: string; // assigned storage location
}

export interface OutboundOrder {
  id: string;
  orderNumber: string;
  type: OutboundType;
  status: OutboundStatus;
  customerId?: string;
  warehouseId: string;
  priority: Priority;
  requestedDate: Date;
  promisedDate?: Date;
  pickedDate?: Date;
  shippedDate?: Date;
  items: OutboundItem[];
  pickingStrategy: PickingStrategy;
  carrierInfo?: CarrierInfo;
  documents: Document[];
  totalItems: number;
  totalValue?: number;
  createdAt: Date;
  updatedAt: Date;
  createdById: string;
  pickerId?: string;
  packerId?: string;
}

export interface OutboundItem {
  id: string;
  orderId: string;
  sku: string;
  requestedQuantity: number;
  allocatedQuantity: number;
  pickedQuantity: number;
  lot?: string;
  serial?: string;
  locationId?: string; // source location for picking
  pickerId?: string;
  pickedAt?: Date;
  notes?: string;
}

// Picking & Allocation
export interface PickingTask {
  id: string;
  orderId: string;
  pickerId: string;
  status: PickingStatus;
  priority: Priority;
  items: PickingItem[];
  startedAt?: Date;
  completedAt?: Date;
  estimatedDuration?: number; // minutes
  actualDuration?: number;
  route?: PickingRoute;
  createdAt: Date;
}

export interface PickingItem {
  id: string;
  taskId: string;
  sku: string;
  quantity: number;
  locationId: string;
  lot?: string;
  serial?: string;
  status: PickingItemStatus;
  pickedQuantity: number;
  scannedAt?: Date;
  notes?: string;
}

export interface PickingRoute {
  id: string;
  taskId: string;
  sequence: LocationStop[];
  totalDistance: number; // meters
  estimatedTime: number; // minutes
  optimized: boolean;
}

export interface LocationStop {
  locationId: string;
  sequence: number;
  items: PickingItem[];
  estimatedTime: number;
}

// Expiry & Quality Management
export interface ExpiryAlert {
  id: string;
  sku: string;
  warehouseId: string;
  locationId: string;
  lot?: string;
  quantity: number;
  expiryDate: Date;
  alertType: ExpiryAlertType;
  daysToExpiry: number;
  status: AlertStatus;
  actionRequired?: string;
  createdAt: Date;
  resolvedAt?: Date;
  resolvedBy?: string;
}

export interface QualityCheck {
  id: string;
  type: QualityCheckType;
  status: QualityCheckStatus;
  itemId: string;
  itemType: 'inbound' | 'outbound' | 'inventory';
  inspectorId: string;
  results: QualityResult[];
  overallResult: QualityStatus;
  notes?: string;
  performedAt: Date;
  createdAt: Date;
}

export interface QualityResult {
  criteria: string;
  result: 'pass' | 'fail' | 'warning';
  value?: number;
  unit?: string;
  notes?: string;
}

// Disposal & Returns
export interface DisposalRecord {
  id: string;
  type: DisposalType;
  status: DisposalStatus;
  items: DisposalItem[];
  reason: string;
  approvalRequired: boolean;
  approvedBy?: string;
  approvedAt?: Date;
  disposalMethod?: string;
  disposalDate?: Date;
  documents: Document[];
  totalValue: number;
  createdAt: Date;
  createdById: string;
}

export interface DisposalItem {
  id: string;
  recordId: string;
  sku: string;
  quantity: number;
  lot?: string;
  serial?: string;
  expiryDate?: Date;
  reason: string;
  unitValue: number;
  totalValue: number;
  locationId: string;
}

// Reporting & Analytics
export interface InventoryAging {
  sku: string;
  warehouseId: string;
  locationId: string;
  lot?: string;
  quantity: number;
  ageDays: number;
  expiryDate?: Date;
  daysToExpiry?: number;
  value: number;
  category: string;
}

export interface StockTurnover {
  sku: string;
  period: string; // e.g., '2024-01', '2024-Q1'
  openingStock: number;
  closingStock: number;
  quantitySold: number;
  turnoverRatio: number;
  daysOfSupply: number;
  value: number;
}

// Enums
export enum ProductStatus {
  ACTIVE = 'ACTIVE',
  DISCONTINUED = 'DISCONTINUED',
  QUARANTINE = 'QUARANTINE',
  LOW_STOCK = 'LOW_STOCK',
  OUT_OF_STOCK = 'OUT_OF_STOCK'
}

export enum InventoryStatus {
  AVAILABLE = 'AVAILABLE',
  RESERVED = 'RESERVED',
  PICKED = 'PICKED',
  IN_TRANSIT = 'IN_TRANSIT',
  DAMAGED = 'DAMAGED',
  EXPIRED = 'EXPIRED',
  QUALITY_HOLD = 'QUALITY_HOLD',
  DISPOSED = 'DISPOSED'
}

export enum QualityStatus {
  PASS = 'PASS',
  FAIL = 'FAIL',
  WARNING = 'WARNING',
  PENDING = 'PENDING'
}

export enum WarehouseType {
  DISTRIBUTION = 'DISTRIBUTION',
  MANUFACTURING = 'MANUFACTURING',
  RETAIL = 'RETAIL',
  COLD_STORAGE = 'COLD_STORAGE',
  HAZARDOUS = 'HAZARDOUS',
  CROSS_DOCK = 'CROSS_DOCK'
}

export enum ZoneType {
  RECEIVING = 'RECEIVING',
  SHIPPING = 'SHIPPING',
  STORAGE = 'STORAGE',
  PICKING = 'PICKING',
  STAGING = 'STAGING',
  RETURNS = 'RETURNS',
  QUALITY_CONTROL = 'QUALITY_CONTROL',
  HAZARDOUS = 'HAZARDOUS',
  TEMPERATURE_CONTROLLED = 'TEMPERATURE_CONTROLLED'
}

export enum AccessibilityLevel {
  EASY = 'EASY',
  MODERATE = 'MODERATE',
  DIFFICULT = 'DIFFICULT',
  RESTRICTED = 'RESTRICTED'
}

export enum InboundType {
  PURCHASE = 'PURCHASE',
  RETURN = 'RETURN',
  TRANSFER = 'TRANSFER',
  PRODUCTION = 'PRODUCTION'
}

export enum InboundStatus {
  DRAFT = 'DRAFT',
  CONFIRMED = 'CONFIRMED',
  IN_RECEIVING = 'IN_RECEIVING',
  PARTIALLY_RECEIVED = 'PARTIALLY_RECEIVED',
  RECEIVED = 'RECEIVED',
  QUALITY_CHECK = 'QUALITY_CHECK',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

export enum OutboundType {
  SALES_ORDER = 'SALES_ORDER',
  TRANSFER = 'TRANSFER',
  RETURN = 'RETURN',
  SAMPLE = 'SAMPLE',
  DISPOSAL = 'DISPOSAL'
}

export enum OutboundStatus {
  DRAFT = 'DRAFT',
  CONFIRMED = 'CONFIRMED',
  ALLOCATED = 'ALLOCATED',
  PICKING = 'PICKING',
  PICKED = 'PICKED',
  PACKING = 'PACKING',
  PACKED = 'PACKED',
  SHIPPED = 'SHIPPED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

export enum Priority {
  LOW = 'LOW',
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
  URGENT = 'URGENT'
}

export enum PickingStrategy {
  FIFO = 'FIFO',
  FEFO = 'FEFO',
  LOFO = 'LOFO', // Least On-hand First
  FIXED_LOCATION = 'FIXED_LOCATION',
  ZONE_PICKING = 'ZONE_PICKING',
  BATCH_PICKING = 'BATCH_PICKING'
}

export enum PickingStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

export enum PickingItemStatus {
  PENDING = 'PENDING',
  PICKED = 'PICKED',
  VERIFIED = 'VERIFIED',
  CANCELLED = 'CANCELLED'
}

export enum ExpiryAlertType {
  EXPIRED = 'EXPIRED',
  NEAR_EXPIRY_30 = 'NEAR_EXPIRY_30',
  NEAR_EXPIRY_60 = 'NEAR_EXPIRY_60',
  NEAR_EXPIRY_90 = 'NEAR_EXPIRY_90'
}

export enum AlertStatus {
  ACTIVE = 'ACTIVE',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  IGNORED = 'IGNORED'
}

export enum QualityCheckType {
  INCOMING = 'INCOMING',
  OUTGOING = 'OUTGOING',
  PERIODIC = 'PERIODIC',
  RANDOM = 'RANDOM',
  COMPLAINT = 'COMPLAINT'
}

export enum QualityCheckStatus {
  SCHEDULED = 'SCHEDULED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

export enum DisposalType {
  EXPIRED = 'EXPIRED',
  DAMAGED = 'DAMAGED',
  DEFECTIVE = 'DEFECTIVE',
  RECALL = 'RECALL',
  OBSOLETE = 'OBSOLETE',
  QUALITY_FAILURE = 'QUALITY_FAILURE'
}

export enum DisposalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED'
}

// Supporting Types
export interface StorageRequirements {
  temperature?: {
    min: number;
    max: number;
    unit: 'C' | 'F';
  };
  humidity?: {
    min: number;
    max: number;
  };
  ventilation?: boolean;
  lightSensitive?: boolean;
  hazardous?: boolean;
  stackable?: boolean;
  maxStackHeight?: number;
}

export interface CarrierInfo {
  name: string;
  trackingNumber?: string;
  driverName?: string;
  driverPhone?: string;
  vehicleNumber?: string;
  estimatedDeparture?: Date;
  estimatedArrival?: Date;
}

export interface Document {
  id: string;
  type: DocumentType;
  name: string;
  url: string;
  uploadedAt: Date;
  uploadedById: string;
  size?: number;
  mimeType?: string;
}

export enum DocumentType {
  PURCHASE_ORDER = 'PURCHASE_ORDER',
  PACKING_LIST = 'PACKING_LIST',
  BILL_OF_LADING = 'BILL_OF_LADING',
  INVOICE = 'INVOICE',
  CERTIFICATE_OF_ANALYSIS = 'CERTIFICATE_OF_ANALYSIS',
  QUALITY_REPORT = 'QUALITY_REPORT',
  PHOTO = 'PHOTO',
  OTHER = 'OTHER'
}

// Location Management Types (exported for use in components)
export interface LocationCapacity {
  totalCapacity: number;
  usedCapacity: number;
  availableCapacity: number;
  utilizationPercentage: number;
  weightUtilization: number;
  volumeUtilization: number;
}

export interface LocationRecommendation {
  locationId: string;
  locationPath: string;
  score: number;
  reasons: string[];
  warnings: string[];
  capacityInfo: LocationCapacity;
}

export interface SpaceOptimizationResult {
  totalItems: number;
  optimizedLocations: string[];
  freedCapacity: number;
  recommendations: LocationRecommendation[];
  consolidationOpportunities: ConsolidationOpportunity[];
}

export interface ConsolidationOpportunity {
  sourceLocations: string[];
  targetLocation: string;
  itemsToMove: Array<{
    sku: string;
    quantity: number;
    currentLocation: string;
  }>;
  freedCapacity: number;
  moveComplexity: 'LOW' | 'MEDIUM' | 'HIGH';
}
