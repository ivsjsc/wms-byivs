/**
 * Barcode and QR Code Scanning System
 * Supports various barcode formats and integrates with inventory operations
 */

export interface ScanResult {
  success: boolean;
  data?: ScanData;
  error?: string;
  timestamp: Date;
}

export interface ScanData {
  type: BarcodeType;
  value: string;
  format: string;
  productInfo?: ProductScanInfo;
  inventoryInfo?: InventoryScanInfo;
  locationInfo?: LocationScanInfo;
}

export interface ProductScanInfo {
  sku: string;
  name: string;
  barcode?: string;
  qrCode?: string;
  category: string;
  unit: string;
  isExpiryRequired: boolean;
  isLotRequired: boolean;
  isSerialRequired: boolean;
}

export interface InventoryScanInfo {
  id: string;
  sku: string;
  warehouseId: string;
  locationId: string;
  lot?: string;
  serial?: string;
  expiryDate?: Date;
  quantity: number;
  availableQuantity: number;
  status: string;
}

export interface LocationScanInfo {
  id: string;
  warehouseId: string;
  zoneId: string;
  shelfId: string;
  binId: string;
  code: string;
  name: string;
  type: string;
  capacity: number;
  currentVolume: number;
}

export enum BarcodeType {
  PRODUCT = 'PRODUCT',
  INVENTORY = 'INVENTORY',
  LOCATION = 'LOCATION',
  LOT = 'LOT',
  SERIAL = 'SERIAL',
  ORDER = 'ORDER',
  SHIPMENT = 'SHIPMENT',
  CUSTOM = 'CUSTOM'
}

export enum ScanAction {
  INVENTORY_RECEIVE = 'INVENTORY_RECEIVE',
  INVENTORY_PICK = 'INVENTORY_PICK',
  INVENTORY_COUNT = 'INVENTORY_COUNT',
  LOCATION_VERIFY = 'LOCATION_VERIFY',
  ORDER_PROCESS = 'ORDER_PROCESS',
  QUALITY_CHECK = 'QUALITY_CHECK',
  TRANSFER = 'TRANSFER'
}

/**
 * Parse barcode data and determine type
 */
export function parseBarcodeData(rawValue: string): ScanResult {
  try {
    const timestamp = new Date();
    
    // Remove whitespace and normalize
    const cleanValue = rawValue.trim();
    
    // Try to identify barcode type based on format
    const barcodeType = identifyBarcodeType(cleanValue);
    
    // Parse the data based on type
    const parsedData = parseBarcodeValue(cleanValue, barcodeType);
    
    return {
      success: true,
      data: {
        type: barcodeType,
        value: cleanValue,
        format: detectBarcodeFormat(cleanValue),
        ...parsedData
      },
      timestamp
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown scanning error',
      timestamp: new Date()
    };
  }
}

/**
 * Identify barcode type based on format and prefixes
 */
function identifyBarcodeType(value: string): BarcodeType {
  // Check for common prefixes
  if (value.startsWith('LOC-') || value.startsWith('ZONE-') || value.startsWith('SHELF-') || value.startsWith('BIN-')) {
    return BarcodeType.LOCATION;
  }
  
  if (value.startsWith('LOT-')) {
    return BarcodeType.LOT;
  }
  
  if (value.startsWith('SN-') || value.startsWith('SERIAL-')) {
    return BarcodeType.SERIAL;
  }
  
  if (value.startsWith('ORD-') || value.startsWith('ORDER-')) {
    return BarcodeType.ORDER;
  }
  
  if (value.startsWith('SHIP-') || value.startsWith('SH-')) {
    return BarcodeType.SHIPMENT;
  }
  
  if (value.startsWith('INV-') || value.startsWith('INVENTORY-')) {
    return BarcodeType.INVENTORY;
  }
  
  // Check if it's a standard product SKU format
  if (isValidProductSku(value)) {
    return BarcodeType.PRODUCT;
  }
  
  // Default to custom type
  return BarcodeType.CUSTOM;
}

/**
 * Parse barcode value based on type
 */
function parseBarcodeValue(value: string, type: BarcodeType): Partial<ScanData> {
  switch (type) {
    case BarcodeType.LOCATION:
      return parseLocationBarcode(value);
    
    case BarcodeType.LOT:
      return parseLotBarcode(value);
    
    case BarcodeType.SERIAL:
      return parseSerialBarcode(value);
    
    case BarcodeType.ORDER:
      return parseOrderBarcode(value);
    
    case BarcodeType.SHIPMENT:
      return parseShipmentBarcode(value);
    
    case BarcodeType.INVENTORY:
      return parseInventoryBarcode(value);
    
    case BarcodeType.PRODUCT:
      return parseProductBarcode(value);
    
    default:
      return { locationInfo: undefined };
  }
}

/**
 * Parse location barcode
 */
function parseLocationBarcode(value: string): { locationInfo: LocationScanInfo } {
  // Example formats:
  // LOC-WH01-ZONEA-SHELF01-BIN01
  // BIN-WH01-A1-B2
  // SHELF-WH01-ZONEA-01
  
  const parts = value.split('-');
  let warehouseId = '';
  let zoneId = '';
  let shelfId = '';
  let binId = '';
  let code = value;
  let name = '';
  
  if (parts[0] === 'LOC' && parts.length >= 5) {
    warehouseId = parts[1];
    zoneId = parts[2];
    shelfId = parts[3];
    binId = parts[4];
    name = `Warehouse ${warehouseId}, Zone ${zoneId}, Shelf ${shelfId}, Bin ${binId}`;
  } else if (parts[0] === 'BIN' && parts.length >= 4) {
    warehouseId = parts[1];
    zoneId = parts[2];
    binId = parts[3];
    name = `Warehouse ${warehouseId}, Zone ${zoneId}, Bin ${binId}`;
  } else if (parts[0] === 'SHELF' && parts.length >= 4) {
    warehouseId = parts[1];
    zoneId = parts[2];
    shelfId = parts[3];
    name = `Warehouse ${warehouseId}, Zone ${zoneId}, Shelf ${shelfId}`;
  }
  
  return {
    locationInfo: {
      id: value,
      warehouseId,
      zoneId,
      shelfId,
      binId,
      code,
      name,
      type: 'STORAGE',
      capacity: 0,
      currentVolume: 0
    }
  };
}

/**
 * Parse lot barcode
 */
function parseLotBarcode(value: string): { inventoryInfo?: InventoryScanInfo } {
  // Example: LOT-ABC123-20240115-EXP20240615
  const parts = value.split('-');
  
  if (parts[0] === 'LOT' && parts.length >= 2) {
    const lotNumber = parts[1];
    const manufactureDate = parts.length >= 3 ? parseDateFromBarcode(parts[2]) : undefined;
    const expiryDate = parts.length >= 4 ? parseDateFromBarcode(parts[3]) : undefined;
    
    return {
      inventoryInfo: {
        id: value,
        sku: '', // Will be filled by lookup
        warehouseId: '',
        locationId: '',
        lot: lotNumber,
        expiryDate,
        quantity: 0,
        availableQuantity: 0,
        status: 'ACTIVE'
      }
    };
  }
  
  return {};
}

/**
 * Parse serial barcode
 */
function parseSerialBarcode(value: string): { inventoryInfo?: InventoryScanInfo } {
  // Example: SN-ABC123XYZ789
  const parts = value.split('-');
  
  if (parts[0] === 'SN' && parts.length >= 2) {
    const serialNumber = parts[1];
    
    return {
      inventoryInfo: {
        id: value,
        sku: '', // Will be filled by lookup
        warehouseId: '',
        locationId: '',
        serial: serialNumber,
        quantity: 1,
        availableQuantity: 1,
        status: 'ACTIVE'
      }
    };
  }
  
  return {};
}

/**
 * Parse order barcode
 */
function parseOrderBarcode(value: string): any {
  // Example: ORD-20240115-12345
  const parts = value.split('-');
  
  if (parts[0] === 'ORD' && parts.length >= 3) {
    const orderDate = parseDateFromBarcode(parts[1]);
    const orderNumber = parts[2];
    
    return {
      orderInfo: {
        id: value,
        orderNumber,
        orderDate,
        type: 'SALES_ORDER'
      }
    };
  }
  
  return {};
}

/**
 * Parse shipment barcode
 */
function parseShipmentBarcode(value: string): any {
  // Example: SHIP-20240115-ABC123
  const parts = value.split('-');
  
  if (parts[0] === 'SHIP' && parts.length >= 3) {
    const shipmentDate = parseDateFromBarcode(parts[1]);
    const trackingNumber = parts[2];
    
    return {
      shipmentInfo: {
        id: value,
        trackingNumber,
        shipmentDate,
        status: 'IN_TRANSIT'
      }
    };
  }
  
  return {};
}

/**
 * Parse inventory barcode
 */
function parseInventoryBarcode(value: string): { inventoryInfo?: InventoryScanInfo } {
  // Example: INV-WH01-ABC123-LOT001
  const parts = value.split('-');
  
  if (parts[0] === 'INV' && parts.length >= 4) {
    const warehouseId = parts[1];
    const sku = parts[2];
    const lot = parts[3];
    
    return {
      inventoryInfo: {
        id: value,
        sku,
        warehouseId,
        locationId: '',
        lot,
        quantity: 0,
        availableQuantity: 0,
        status: 'ACTIVE'
      }
    };
  }
  
  return {};
}

/**
 * Parse product barcode
 */
function parseProductBarcode(value: string): { productInfo?: ProductScanInfo } {
  // This would typically look up the product in the database
  // For now, return basic structure
  return {
    productInfo: {
      sku: value,
      name: '', // Will be filled by database lookup
      barcode: value,
      category: '',
      unit: '',
      isExpiryRequired: false,
      isLotRequired: false,
      isSerialRequired: false
    }
  };
}

/**
 * Validate if value is a valid product SKU format
 */
function isValidProductSku(value: string): boolean {
  // Basic validation - adjust based on your SKU format
  const skuPattern = /^[A-Z0-9]{3,20}$/i;
  return skuPattern.test(value) && !value.startsWith('LOC-') && !value.startsWith('LOT-') && !value.startsWith('SN-');
}

/**
 * Detect barcode format (EAN-13, UPC-A, Code128, QR Code, etc.)
 */
function detectBarcodeFormat(value: string): string {
  if (value.length === 12 && /^\d+$/.test(value)) {
    return 'UPC-A';
  }
  
  if (value.length === 13 && /^\d+$/.test(value)) {
    return 'EAN-13';
  }
  
  if (value.length >= 20 && value.includes('-')) {
    return 'Code128';
  }
  
  if (value.length > 50 || value.startsWith('http')) {
    return 'QR Code';
  }
  
  return 'Unknown';
}

/**
 * Parse date from barcode format (YYYYMMDD)
 */
function parseDateFromBarcode(dateString: string): Date {
  if (/^\d{8}$/.test(dateString)) {
    const year = parseInt(dateString.substring(0, 4));
    const month = parseInt(dateString.substring(4, 6)) - 1; // JS months are 0-based
    const day = parseInt(dateString.substring(6, 8));
    
    const date = new Date(year, month, day);
    return date;
  }
  
  // Fallback to current date if invalid format
  return new Date();
}

/**
 * Generate barcode for different types
 */
export function generateBarcode(
  type: BarcodeType,
  data: any,
  format?: string
): string {
  switch (type) {
    case BarcodeType.LOCATION:
      return generateLocationBarcode(data);
    
    case BarcodeType.LOT:
      return generateLotBarcode(data);
    
    case BarcodeType.SERIAL:
      return generateSerialBarcode(data);
    
    case BarcodeType.ORDER:
      return generateOrderBarcode(data);
    
    case BarcodeType.PRODUCT:
      return generateProductBarcode(data);
    
    default:
      return generateCustomBarcode(data);
  }
}

/**
 * Generate location barcode
 */
function generateLocationBarcode(data: {
  warehouseId: string;
  zoneId: string;
  shelfId?: string;
  binId?: string;
}): string {
  if (data.binId) {
    return `LOC-${data.warehouseId}-${data.zoneId}-${data.shelfId}-${data.binId}`;
  } else if (data.shelfId) {
    return `SHELF-${data.warehouseId}-${data.zoneId}-${data.shelfId}`;
  } else {
    return `ZONE-${data.warehouseId}-${data.zoneId}`;
  }
}

/**
 * Generate lot barcode
 */
function generateLotBarcode(data: {
  lotNumber: string;
  manufactureDate?: Date;
  expiryDate?: Date;
}): string {
  let barcode = `LOT-${data.lotNumber}`;
  
  if (data.manufactureDate) {
    const dateStr = formatDateForBarcode(data.manufactureDate);
    barcode += `-${dateStr}`;
  }
  
  if (data.expiryDate) {
    const dateStr = formatDateForBarcode(data.expiryDate);
    barcode += `-${dateStr}`;
  }
  
  return barcode;
}

/**
 * Generate serial barcode
 */
function generateSerialBarcode(data: { serialNumber: string }): string {
  return `SN-${data.serialNumber}`;
}

/**
 * Generate order barcode
 */
function generateOrderBarcode(data: {
  orderNumber: string;
  orderDate?: Date;
}): string {
  if (data.orderDate) {
    const dateStr = formatDateForBarcode(data.orderDate);
    return `ORD-${dateStr}-${data.orderNumber}`;
  }
  
  return `ORD-${data.orderNumber}`;
}

/**
 * Generate product barcode
 */
function generateProductBarcode(data: { sku: string }): string {
  return data.sku; // SKU is typically used as barcode
}

/**
 * Generate custom barcode
 */
function generateCustomBarcode(data: any): string {
  return JSON.stringify(data);
}

/**
 * Format date for barcode (YYYYMMDD)
 */
function formatDateForBarcode(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  
  return `${year}${month}${day}`;
}

/**
 * Validate scan result against expected data
 */
export function validateScanResult(
  scanResult: ScanResult,
  expectedAction: ScanAction,
  expectedData?: any
): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!scanResult.success) {
    errors.push(`Scan failed: ${scanResult.error}`);
    return { isValid: false, errors };
  }
  
  if (!scanResult.data) {
    errors.push('No scan data available');
    return { isValid: false, errors };
  }
  
  // Validate based on expected action
  switch (expectedAction) {
    case ScanAction.INVENTORY_RECEIVE:
      if (scanResult.data.type !== BarcodeType.PRODUCT && scanResult.data.type !== BarcodeType.INVENTORY) {
        errors.push('Expected product or inventory barcode for receiving');
      }
      break;
    
    case ScanAction.INVENTORY_PICK:
      if (scanResult.data.type !== BarcodeType.INVENTORY && scanResult.data.type !== BarcodeType.LOCATION) {
        errors.push('Expected inventory or location barcode for picking');
      }
      break;
    
    case ScanAction.LOCATION_VERIFY:
      if (scanResult.data.type !== BarcodeType.LOCATION) {
        errors.push('Expected location barcode for location verification');
      }
      break;
    
    case ScanAction.ORDER_PROCESS:
      if (scanResult.data.type !== BarcodeType.ORDER) {
        errors.push('Expected order barcode for order processing');
      }
      break;
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Simulate barcode scanning using camera
 */
export async function scanBarcodeFromCamera(
  videoElement: HTMLVideoElement,
  canvasElement: HTMLCanvasElement
): Promise<ScanResult> {
  try {
    // This would integrate with a barcode scanning library
    // For now, return a mock result
    
    const context = canvasElement.getContext('2d');
    if (!context) {
      throw new Error('Could not get canvas context');
    }
    
    // Draw current video frame to canvas
    context.drawImage(videoElement, 0, 0, canvasElement.width, canvasElement.height);
    
    // In a real implementation, you would use a library like:
    // - QuaggaJS for 1D barcodes
    // - ZXing-js for multiple formats
    // - qr-scanner for QR codes
    
    // Mock scan result
    return {
      success: false,
      error: 'Camera scanning not implemented in this demo',
      timestamp: new Date()
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Camera scanning failed',
      timestamp: new Date()
    };
  }
}

/**
 * Generate QR code data for complex information
 */
export function generateQRCodeData(data: {
  type: string;
  id: string;
  metadata?: Record<string, any>;
}): string {
  const qrData = {
    v: '1.0', // Version
    type: data.type,
    id: data.id,
    ts: new Date().toISOString(),
    ...data.metadata
  };
  
  return JSON.stringify(qrData);
}

/**
 * Parse QR code data
 */
export function parseQRCodeData(qrData: string): any {
  try {
    const parsed = JSON.parse(qrData);
    
    // Validate basic structure
    if (!parsed.type || !parsed.id) {
      throw new Error('Invalid QR code format');
    }
    
    return parsed;
  } catch (error) {
    throw new Error('Failed to parse QR code data');
  }
}
